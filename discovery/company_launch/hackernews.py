"""Hacker News Launch HN & verified-hiring Show HN connector."""

from datetime import datetime, timedelta, timezone
import html as html_lib
import logging
import re
from typing import List, Optional
import httpx

from discovery.base import BaseDiscoveryConnector
from discovery.models import CompanyInfo, DiscoverySource, OpportunityType, RawOpportunity

logger = logging.getLogger(__name__)

_HIRING_SIGNAL_RE = re.compile(
    r"\b(we['’]?re hiring|we are hiring|hiring|join our team|join us|founding engineer|"
    r"looking for (?:an? )?(?:engineer|developer|builders?)|open roles?|careers?|jobs?)\b|"
    r"(?:jobs\.ashbyhq\.com|boards\.greenhouse\.io|jobs\.lever\.co|/careers\b|/jobs\b)",
    re.IGNORECASE,
)
_TAG_RE = re.compile(r"<[^>]+>")


def _clean_story_text(raw: str) -> str:
    if not raw:
        return ""
    return re.sub(r"\s+", " ", html_lib.unescape(_TAG_RE.sub(" ", raw))).strip()


def has_hn_hiring_signal(text: str) -> bool:
    """Return True when an HN post explicitly signals active hiring or links a careers/ATS page."""
    return bool(text and _HIRING_SIGNAL_RE.search(text))


class HackerNewsConnector(BaseDiscoveryConnector):
    source_name = DiscoverySource.HACKER_NEWS

    def __init__(
        self,
        queries: Optional[List[str]] = None,
        *,
        min_launch_points: int = 10,
        min_show_hn_points: int = 25,
        min_show_hn_comments: int = 5,
        show_hn_cooldown_days: int = 5,
        require_show_hn_hiring_signal: bool = True,
    ):
        # Default to Launch HN (YC-backed companies) rather than blasting every Show HN maker.
        self.queries = queries or ["Launch HN"]
        self.min_launch_points = min_launch_points
        self.min_show_hn_points = min_show_hn_points
        self.min_show_hn_comments = min_show_hn_comments
        self.show_hn_cooldown_days = show_hn_cooldown_days
        self.require_show_hn_hiring_signal = require_show_hn_hiring_signal

    def _passes_quality_gates(self, hit: dict, title: str, story_text: str, now_ts: float) -> bool:
        points = hit.get("points")
        num_comments = hit.get("num_comments")
        is_show_hn = title.startswith("Show HN:")

        if is_show_hn:
            # Avoid the launch-day automated-spam wave right after a Show HN goes up.
            created_ts = hit.get("created_at_i")
            if self.show_hn_cooldown_days > 0 and isinstance(created_ts, (int, float)):
                age_seconds = now_ts - float(created_ts)
                if age_seconds < self.show_hn_cooldown_days * 86400:
                    return False

            # Require meaningful community traction (skip 3-upvote / 0-comment side projects).
            pts = int(points or 0)
            cmts = int(num_comments or 0)
            if pts < self.min_show_hn_points and cmts < self.min_show_hn_comments:
                return False

            if self.require_show_hn_hiring_signal and not has_hn_hiring_signal(story_text):
                return False
            return True

        # Launch HN: require minimal traction when points metadata is present.
        if points is not None and int(points) < self.min_launch_points:
            return False
        return True

    async def fetch_opportunities(self, limit: int = 25) -> List[RawOpportunity]:
        opportunities: List[RawOpportunity] = []
        base_url = "https://hn.algolia.com/api/v1/search_by_date"
        now_ts = datetime.now(timezone.utc).timestamp()

        try:
            async with httpx.AsyncClient(timeout=15.0) as client:
                for q in self.queries:
                    params = {
                        "query": q,
                        "tags": "story",
                        "hitsPerPage": 30,
                    }
                    resp = await client.get(base_url, params=params)
                    if resp.status_code != 200:
                        continue

                    data = resp.json()
                    hits = data.get("hits", [])

                    for hit in hits:
                        title = hit.get("title", "")
                        if not (title.startswith("Launch HN:") or title.startswith("Show HN:")):
                            continue

                        story_text = _clean_story_text(hit.get("story_text") or "")
                        if not self._passes_quality_gates(hit, title, story_text, now_ts):
                            continue

                        hn_id = str(hit.get("objectID", ""))
                        hn_url = f"https://news.ycombinator.com/item?id={hn_id}"
                        external_url = hit.get("url") or hn_url
                        author = hit.get("author", "Founder")

                        # Parse company name from "Launch HN: CompanyName (YC W25) - One Liner"
                        raw_name = title.replace("Launch HN:", "").replace("Show HN:", "").strip()
                        company_name = raw_name.split("(")[0].split("–")[0].split("-")[0].split(":")[0].strip()

                        domain = None
                        if external_url and "news.ycombinator.com" not in external_url:
                            domain = external_url.replace("https://", "").replace("http://", "").split("/")[0].replace("www.", "")

                        hiring_signal = has_hn_hiring_signal(story_text)
                        company_info = CompanyInfo(
                            name=company_name,
                            domain=domain,
                            website=external_url,
                            stage="seed" if "Launch HN" in title else "pre_seed",
                            source="Hacker News",
                            description=title,
                            founders=[author],
                        )

                        opp = RawOpportunity(
                            source=self.source_name,
                            type=OpportunityType.FOUNDER_REACHOUT,
                            title=title,
                            url=hn_url,
                            company=company_info,
                            external_id=hn_id,
                            location="Remote",
                            is_remote=True,
                            raw_content=story_text or title,
                            metadata={
                                "author": author,
                                "points": hit.get("points"),
                                "num_comments": hit.get("num_comments"),
                                "hiring_signal": hiring_signal,
                            },
                        )
                        opportunities.append(opp)
                        if len(opportunities) >= limit:
                            return opportunities

        except Exception as e:
            logger.warning(f"Error fetching Hacker News launches: {e}")

        return opportunities[:limit]
