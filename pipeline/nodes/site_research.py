"""Deep website, blog/research, docs, and careers page reader.

Fetches and summarizes actual pages from the target company's domain (and linked GitHub README /
product pages) before scoring and drafting, so outreach never asks questions already answered on
the target's own blog or docs, and knows whether the company is actually hiring.
"""

import asyncio
from dataclasses import dataclass, field
import logging
import re
from typing import List, Optional, Tuple
from urllib.parse import urljoin, urlparse

from bs4 import BeautifulSoup
import httpx

logger = logging.getLogger(__name__)

_USER_AGENT = (
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) "
    "AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36"
)

_SKIP_DOMAINS = (
    "news.ycombinator.com",
    "ycombinator.com",
    "producthunt.com",
    "linkedin.com",
    "twitter.com",
    "x.com",
    "t.me",
    "telegram.me",
    "techcrunch.com",
    "inc42.com",
    "entrackr.com",
    "yourstory.com",
    "sec.gov",
)

_ATS_HOST_RE = re.compile(
    r"(?:jobs\.ashbyhq\.com|boards\.greenhouse\.io|job-boards\.greenhouse\.io|"
    r"jobs\.lever\.co|apply\.workable\.com|jobs\.smartrecruiters\.com)",
    re.IGNORECASE,
)

_HIRING_COPY_RE = re.compile(
    r"\b(we['’]?re hiring|we are hiring|open roles?|open positions?|join our team|"
    r"view all jobs|work with us|founding engineer|engineering roles?)\b",
    re.IGNORECASE,
)

_CAREERS_HREF_RE = re.compile(r"(?:^|/)(?:careers?|jobs?|hiring|join-us|join)(?:/|$|\?)", re.IGNORECASE)
_RESEARCH_HREF_RE = re.compile(r"(?:^|/)(?:research|blog|engineering|posts|articles|docs|changelog)(?:/|$)", re.IGNORECASE)


@dataclass
class SiteResearchResult:
    site_context: str = ""
    pages_read: List[str] = field(default_factory=list)
    hiring_signal_verified: bool = False
    hiring_evidence: Optional[str] = None
    discovered_links: List[str] = field(default_factory=list)


def _extract_clean_text(html_text: str, max_chars: int = 1800) -> str:
    """Strip nav/script/style boilerplate and return readable page prose."""
    soup = BeautifulSoup(html_text, "html.parser")
    for tag in soup(["script", "style", "noscript", "svg", "footer", "nav"]):
        tag.decompose()
    text = soup.get_text(separator=" ", strip=True)
    text = re.sub(r"\s+", " ", text).strip()
    return text[:max_chars]


def _extract_internal_links(html_text: str, base_url: str, domain: str) -> Tuple[List[str], List[str], List[str]]:
    """Extract (careers_links, research_or_blog_links, ats_links) from an HTML page."""
    soup = BeautifulSoup(html_text, "html.parser")
    careers: List[str] = []
    research: List[str] = []
    ats: List[str] = []

    for a in soup.find_all("a", href=True):
        href = (a.get("href") or "").strip()
        if not href or href.startswith(("#", "mailto:", "javascript:", "tel:")):
            continue
        full_url = urljoin(base_url, href)
        parsed = urlparse(full_url)
        host = (parsed.netloc or "").lower().removeprefix("www.")
        path = parsed.path or "/"

        if _ATS_HOST_RE.search(full_url):
            if full_url not in ats:
                ats.append(full_url)
            continue

        if domain and host != domain and not host.endswith(f".{domain}"):
            continue

        clean_url = f"{parsed.scheme}://{parsed.netloc}{path}".rstrip("/")
        if _CAREERS_HREF_RE.search(path):
            if clean_url not in careers:
                careers.append(clean_url)
        elif _RESEARCH_HREF_RE.search(path):
            if clean_url not in research:
                research.append(clean_url)

    return careers, research, ats


def _normalize_domain(domain: Optional[str], opportunity_url: Optional[str]) -> Optional[str]:
    if domain:
        clean = domain.lower().strip().removeprefix("www.")
        if clean and not any(skip in clean for skip in _SKIP_DOMAINS):
            return clean
    if opportunity_url:
        host = (urlparse(opportunity_url).netloc or "").lower().removeprefix("www.")
        if host and not any(skip in host for skip in _SKIP_DOMAINS) and host != "github.com":
            return host
    return None


def _github_raw_readme_url(opportunity_url: Optional[str]) -> Optional[str]:
    if not opportunity_url:
        return None
    parsed = urlparse(opportunity_url)
    if (parsed.netloc or "").lower().removeprefix("www.") != "github.com":
        return None
    parts = [p for p in parsed.path.strip("/").split("/") if p]
    if len(parts) >= 2:
        owner, repo = parts[0], parts[1]
        return f"https://raw.githubusercontent.com/{owner}/{repo}/HEAD/README.md"
    return None


async def fetch_site_research(
    domain: Optional[str],
    opportunity_url: Optional[str] = None,
    opportunity_type: str = "founder_reachout",
    raw_content: Optional[str] = None,
    timeout: float = 6.0,
) -> SiteResearchResult:
    """Fetch homepage, blog/research articles, docs, and careers pages for grounded outreach."""
    result = SiteResearchResult()

    if opportunity_type == "job_posting":
        result.hiring_signal_verified = True
        result.hiring_evidence = "Active job posting"
    elif raw_content and (_HIRING_COPY_RE.search(raw_content) or _ATS_HOST_RE.search(raw_content)):
        result.hiring_signal_verified = True
        result.hiring_evidence = "Explicit hiring mention in post"

    clean_domain = _normalize_domain(domain, opportunity_url)
    readme_url = _github_raw_readme_url(opportunity_url)

    if not clean_domain and not readme_url:
        return result

    sections: List[str] = []
    sem = asyncio.Semaphore(4)

    async def _get(client: httpx.AsyncClient, url: str) -> Optional[Tuple[str, str]]:
        async with sem:
            try:
                resp = await client.get(url)
                if resp.status_code == 200 and isinstance(resp.text, str) and resp.text.strip():
                    return url, resp.text
            except Exception:
                return None
        return None

    try:
        async with httpx.AsyncClient(
            timeout=timeout,
            follow_redirects=True,
            headers={"User-Agent": _USER_AGENT},
        ) as client:
            careers_urls: List[str] = []
            research_urls: List[str] = []
            ats_urls: List[str] = []

            if clean_domain:
                root_url = f"https://{clean_domain}"
                probe_urls = [
                    root_url,
                    f"{root_url}/research",
                    f"{root_url}/blog",
                    f"{root_url}/docs",
                    f"{root_url}/about",
                    f"{root_url}/careers",
                    f"{root_url}/jobs",
                ]
                if opportunity_url and clean_domain in opportunity_url and opportunity_url not in probe_urls:
                    probe_urls.insert(1, opportunity_url)

                first_pass = await asyncio.gather(*(_get(client, u) for u in probe_urls))
                seen_urls: set[str] = set()

                for hit in first_pass:
                    if not hit:
                        continue
                    url, html_text = hit
                    if url in seen_urls:
                        continue
                    seen_urls.add(url)
                    result.pages_read.append(url)

                    c_links, r_links, a_links = _extract_internal_links(html_text, url, clean_domain)
                    careers_urls.extend(u for u in c_links if u not in seen_urls)
                    research_urls.extend(u for u in r_links if u not in seen_urls)
                    ats_urls.extend(u for u in a_links if u not in ats_urls)

                    clean_txt = _extract_clean_text(html_text, max_chars=1200)
                    if clean_txt:
                        sections.append(f"[{url}]\n{clean_txt}")

                    if _CAREERS_HREF_RE.search(urlparse(url).path) and len(clean_txt) > 80:
                        if _HIRING_COPY_RE.search(clean_txt) or a_links or "apply" in clean_txt.lower():
                            result.hiring_signal_verified = True
                            result.hiring_evidence = result.hiring_evidence or f"Active careers page ({url})"
                    elif _HIRING_COPY_RE.search(clean_txt):
                        result.hiring_signal_verified = True
                        result.hiring_evidence = result.hiring_evidence or f"Hiring copy on {url}"

                if ats_urls:
                    result.hiring_signal_verified = True
                    result.hiring_evidence = f"ATS board linked ({ats_urls[0]})"

                # Follow up to 3 specific blog/research article or careers links discovered on the index pages
                deep_targets: List[str] = []
                for u in research_urls:
                    path_depth = len([p for p in urlparse(u).path.strip("/").split("/") if p])
                    if path_depth >= 2 and u not in seen_urls and u not in deep_targets:
                        deep_targets.append(u)
                    if len(deep_targets) >= 2:
                        break
                for u in careers_urls:
                    if u not in seen_urls and u not in deep_targets:
                        deep_targets.append(u)
                        break

                if deep_targets:
                    second_pass = await asyncio.gather(*(_get(client, u) for u in deep_targets))
                    for hit in second_pass:
                        if not hit:
                            continue
                        url, html_text = hit
                        result.pages_read.append(url)
                        clean_txt = _extract_clean_text(html_text, max_chars=1400)
                        if clean_txt:
                            sections.append(f"[{url}]\n{clean_txt}")
                        if _HIRING_COPY_RE.search(clean_txt) or _ATS_HOST_RE.search(html_text):
                            result.hiring_signal_verified = True
                            result.hiring_evidence = result.hiring_evidence or f"Hiring signal on {url}"

                result.discovered_links = list(dict.fromkeys([*ats_urls, *careers_urls, *research_urls]))[:12]

            if readme_url:
                readme_hit = await _get(client, readme_url)
                if readme_hit:
                    url, md_text = readme_hit
                    result.pages_read.append(url)
                    sections.append(f"[{url}]\n{md_text[:1500].strip()}")
                    if _HIRING_COPY_RE.search(md_text):
                        result.hiring_signal_verified = True
                        result.hiring_evidence = result.hiring_evidence or "Hiring mention in GitHub README"

    except Exception as e:
        logger.debug(f"Site research failed cleanly for {clean_domain or opportunity_url}: {e}")

    combined = "\n\n".join(sections)
    result.site_context = combined[:4500]
    return result
