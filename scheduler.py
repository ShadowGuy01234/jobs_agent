"""Background task scheduler using APScheduler.

Features:
- Hourly 2-source rotating discovery sweep with automated Telegram progress reports.
- Daily 09:30 AM follow-up bump check for sent emails awaiting replies.
- Oracle Cloud / VPS anti-idle heartbeat pulse.
- Automated daily SQLite database backups.
"""

import asyncio
import html
import logging
from datetime import datetime
from typing import Any, List, Optional
from apscheduler.schedulers.asyncio import AsyncIOScheduler
from apscheduler.triggers.cron import CronTrigger
from apscheduler.triggers.interval import IntervalTrigger

from backup import create_database_backup
from bot.card_renderer import render_follow_up_card, render_opportunity_card
from config import settings
from db.database import (
    count_alert_cards_today,
    count_sends_today,
    get_auto_send_candidates,
    get_bot_pause_state,
    get_opportunity_evaluation_summary,
    get_pending_follow_ups,
    get_unscored_opportunity_ids,
    is_bot_paused,
    log_audit,
)
from discovery.board_tokens import expand_board_tokens
from discovery.manager import DiscoveryManager
from heartbeat import run_anti_idle_pulse
from pipeline.nodes.send_outreach import execute_outreach_send
from pipeline.orchestrator import PipelineOrchestrator
from pipeline.state import OpportunityPipelineState

logger = logging.getLogger(__name__)

# Hourly rotation prioritizes active-hiring & verified startup sources. Low-signal or
# unverified launch/news feeds (producthunt, india, vc_stealth, tavily_stealth, sec_edgar)
# remain available manually via /discover <source> so they do not flood cold outreach.
ROTATING_SOURCES: List[str] = [
    "hn_hiring",
    "ashby",
    "yc",
    "greenhouse",
    "lever",
    "remote_boards",
    "telegram_channels",
    "hunter_discover",
    "hackernews",
    "github_trending",
    "watchlist",
]


class OutreachScheduler:
    """Manages hourly rotating discovery sweeps, follow-up checks, anti-idle pulses, and DB backups."""

    def __init__(self, bot_app: Optional[Any] = None):
        self.scheduler = AsyncIOScheduler()
        self.discovery_manager = DiscoveryManager()
        self.orchestrator = PipelineOrchestrator()
        self.bot_app = bot_app
        self.current_source_index = 0

    async def _send_telegram(self, text: str, reply_markup: Optional[Any] = None) -> None:
        """Send a Telegram message if configured, surfacing actionable guidance on @username errors."""
        if not self.bot_app or not settings.TELEGRAM_CHAT_ID:
            return
        try:
            await self.bot_app.bot.send_message(
                chat_id=settings.TELEGRAM_CHAT_ID,
                text=text,
                reply_markup=reply_markup,
                parse_mode="HTML",
            )
        except Exception as e:
            err = str(e)
            if "chat not found" in err.lower() and str(settings.TELEGRAM_CHAT_ID).startswith("@"):
                logger.warning(
                    f"Telegram send skipped: TELEGRAM_CHAT_ID={settings.TELEGRAM_CHAT_ID!r} cannot be resolved "
                    "by @username. Send /start to the bot in Telegram or set the numeric chat ID in .env."
                )
            else:
                logger.warning(f"Failed to send Telegram message: {e}")

    async def _ensure_not_paused(self, job_name: str) -> bool:
        """Check persistent pause state; auto-notify if a timed cooldown just expired."""
        pause_state = get_bot_pause_state(db_path=self.orchestrator.db_path)
        if pause_state.get("auto_resumed"):
            await self._send_telegram(
                "▶️ <b>Cooldown Expired — Bot Automatically Resumed</b>\n\n"
                "• <b>Scraping / Discovery:</b> Active\n"
                "• <b>Auto-Send &amp; Emails:</b> Active"
            )
            return True
        if pause_state.get("paused"):
            until_str = pause_state.get("pause_until")
            detail = f"until {until_str}" if until_str else "indefinitely"
            logger.info(f"Skipping {job_name}: bot is paused ({detail}).")
            return False
        return True

    async def check_pause_expiry(self) -> None:
        """Periodic check to notify Telegram promptly when a timed cooldown expires."""
        pause_state = get_bot_pause_state(db_path=self.orchestrator.db_path)
        if pause_state.get("auto_resumed"):
            logger.info("Bot cooldown timer expired; automatically resumed.")
            await self._send_telegram(
                "▶️ <b>Cooldown Expired — Bot Automatically Resumed</b>\n\n"
                "• <b>Scraping / Discovery:</b> Active\n"
                "• <b>Auto-Send &amp; Emails:</b> Active"
            )

    async def run_scheduled_discovery(self) -> None:
        """Hourly rotating discovery sweep (2 sources per hour) with Telegram report."""
        if not await self._ensure_not_paused("scheduled discovery"):
            return

        total_sources = len(ROTATING_SOURCES)
        s1 = ROTATING_SOURCES[self.current_source_index % total_sources]
        s2 = ROTATING_SOURCES[(self.current_source_index + 1) % total_sources]
        sources_to_run = [s1, s2]

        # Advance index for the next hour
        self.current_source_index = (self.current_source_index + 2) % total_sources
        next_s1 = ROTATING_SOURCES[self.current_source_index % total_sources]
        next_s2 = ROTATING_SOURCES[(self.current_source_index + 1) % total_sources]

        current_time_str = datetime.now().strftime("%I:%M %p")
        logger.info(f"Executing hourly discovery sweep for sources: {sources_to_run} at {current_time_str}...")

        try:
            # 1. Ingest new opportunities from the 2 scheduled sources
            new_ids = await self.discovery_manager.run_discovery_sweep(
                sources=sources_to_run, limit_per_source=5
            )
            logger.info(
                f"Hourly discovery ({', '.join(sources_to_run)}): {len(new_ids)} new opportunities ingested."
            )

            # 2. Select IDs to evaluate (new IDs topped up from prioritized unscored backlog)
            batch_cap = min(8, max(5, settings.MAX_ALERTS_PER_DAY))
            limit_to_process = list(new_ids[:batch_cap])
            if len(limit_to_process) < batch_cap:
                needed = batch_cap - len(limit_to_process)
                backlog_ids = get_unscored_opportunity_ids(limit=needed + len(limit_to_process))
                seen = set(limit_to_process)
                for bid in backlog_ids:
                    if bid not in seen:
                        limit_to_process.append(bid)
                        seen.add(bid)
                    if len(limit_to_process) >= batch_cap:
                        break

            alerts_sent = 0
            evaluated_count = len(limit_to_process)
            high_fit_companies: List[str] = []
            passing: List[tuple] = []

            # 3. Process opportunities through LangGraph pipeline
            for i, opp_id in enumerate(limit_to_process):
                if is_bot_paused(db_path=self.orchestrator.db_path):
                    logger.info("Bot was paused mid-sweep; halting remaining discovery evaluations.")
                    break
                try:
                    if i > 0:
                        await asyncio.sleep(1.5)  # Built-in pacing

                    interrupt_payload = await self.orchestrator.process_opportunity(opp_id)
                    fit_score = interrupt_payload.get("fit_score", 0) if interrupt_payload else 0

                    if interrupt_payload and fit_score >= settings.MIN_FIT_SCORE:
                        passing.append((fit_score, interrupt_payload))
                except Exception as e:
                    logger.error(f"Error processing opp #{opp_id} during hourly sweep: {e}", exc_info=True)

            # 4. Route passing matches:
            #    - In auto-send mode, queue only leads eligible under current auto-send guards;
            #      everything else (e.g. founder_reachout or unverified email) still gets a
            #      Telegram approval card so human review is required before sending.
            manual_review: List[tuple] = []
            for fit_score, payload in sorted(passing, key=lambda p: p[0], reverse=True):
                opp_type = payload.get("opportunity_type")
                email_conf = payload.get("email_confidence")
                auto_eligible = (
                    settings.AUTO_SEND_ENABLED
                    and (not settings.AUTO_SEND_JOB_POSTINGS_ONLY or opp_type == "job_posting")
                    and (not settings.AUTO_SEND_REQUIRE_VERIFIED_EMAIL or email_conf == "verified")
                    and bool(payload.get("contact_email"))
                )
                if auto_eligible:
                    company_name = payload.get("company_name", "Opportunity")
                    high_fit_companies.append(f"<b>{html.escape(company_name)}</b> ({fit_score}/100)")
                    alerts_sent += 1
                else:
                    manual_review.append((fit_score, payload))

            if manual_review:
                remaining = max(0, settings.MAX_ALERTS_PER_DAY - count_alert_cards_today())
                if not remaining:
                    logger.info(
                        f"Daily alert cap reached ({settings.MAX_ALERTS_PER_DAY}); "
                        f"holding {len(manual_review)} high-fit card(s) until tomorrow."
                    )

                for fit_score, payload in manual_review[:remaining]:
                    company_name = payload.get("company_name", "Opportunity")
                    high_fit_companies.append(f"<b>{html.escape(company_name)}</b> ({fit_score}/100)")
                    alerts_sent += 1

                    if self.bot_app and settings.TELEGRAM_CHAT_ID:
                        text, keyboard = render_opportunity_card(payload)
                        await self._send_telegram(text, reply_markup=keyboard)
                    log_audit(
                        event_type="alert_card_sent",
                        message=f"Opportunity card sent for {company_name} ({fit_score}/100)",
                        payload={"opportunity_id": payload.get("opportunity_id"), "fit_score": fit_score},
                    )

            # 5. Send hourly report back to Telegram
            if self.bot_app and settings.TELEGRAM_CHAT_ID:
                label = "Queued for Auto-Send" if settings.AUTO_SEND_ENABLED else "High-Fit Matches Sent"
                matches_str = (
                    f"• <b>🎯 {label} ({alerts_sent}):</b>\n  " + "\n  ".join(high_fit_companies)
                    if high_fit_companies
                    else f"• <b>🎯 {label}:</b> 0 (Threshold: {settings.MIN_FIT_SCORE}/100)"
                )

                hourly_report_msg = (
                    f"⏰ <b>Hourly Discovery Sweep Report ({current_time_str})</b>\n\n"
                    f"• <b>Scanned Sources:</b> <code>{s1}</code>, <code>{s2}</code>\n"
                    f"• <b>New Ingested:</b> {len(new_ids)}\n"
                    f"• <b>Evaluated Leads:</b> {evaluated_count}\n"
                    f"{matches_str}\n"
                    f"• <b>Filtered / Out of Scope:</b> {max(0, evaluated_count - alerts_sent)}\n"
                    f"──────────────────────────\n"
                    f"<i>⏭ Next Hourly Sweep (in 1 hr): <code>{next_s1}</code>, <code>{next_s2}</code></i>"
                )

                await self._send_telegram(hourly_report_msg)

        except Exception as e:
            logger.error(f"Error during hourly rotating discovery: {e}", exc_info=True)
            await self._send_telegram(
                f"⚠️ <b>Hourly Discovery Notice:</b> Error scanning <code>{s1}</code>, <code>{s2}</code>: {html.escape(str(e))}"
            )

    async def run_daily_auto_send(self) -> dict[str, Any]:
        """Daily autonomous outreach dispatch: sends up to AUTO_SEND_MAX_PER_DAY emails.

        Prioritizes verified emails first, then fills any remaining daily quota from other
        queued opportunities with a valid email, ordered by highest fit_score.
        """
        if not settings.AUTO_SEND_ENABLED:
            logger.info("Auto-send is disabled; skipping daily auto-send.")
            return {"sent": 0, "failed": 0, "skipped": "disabled"}

        if not await self._ensure_not_paused("daily auto-send"):
            return {"sent": 0, "failed": 0, "skipped": "paused"}

        db_path = self.orchestrator.db_path
        sent_today = count_sends_today(include_dry_run=settings.DRY_RUN, db_path=db_path)
        daily_cap = (
            settings.AUTO_SEND_MAX_PER_DAY
            if settings.DRY_RUN
            else min(settings.AUTO_SEND_MAX_PER_DAY, settings.MAX_LIVE_SENDS_PER_DAY)
        )
        remaining = max(0, daily_cap - sent_today)
        if remaining == 0:
            logger.info(f"Daily auto-send quota already reached ({sent_today}/{daily_cap}).")
            return {"sent": 0, "failed": 0, "skipped": "quota_reached"}

        candidates = get_auto_send_candidates(
            limit=remaining,
            min_score=settings.MIN_FIT_SCORE,
            verified_only=settings.AUTO_SEND_REQUIRE_VERIFIED_EMAIL,
            job_postings_only=settings.AUTO_SEND_JOB_POSTINGS_ONLY,
            db_path=db_path,
        )
        if not candidates:
            logger.info("Daily auto-send: no eligible queued opportunities found.")
            await self._send_telegram(
                f"📭 <b>Daily Auto-Send ({datetime.now().strftime('%I:%M %p')})</b>\n"
                f"No eligible queued leads with email addresses ready to send today "
                f"(Quota: {sent_today}/{daily_cap})."
            )
            return {"sent": 0, "failed": 0}

        sent_items: List[dict[str, Any]] = []
        failed_items: List[dict[str, Any]] = []

        for idx, cand in enumerate(candidates):
            if is_bot_paused(db_path=db_path):
                logger.info("Bot was paused mid-batch; halting remaining auto-sends.")
                break
            if idx > 0 and not settings.DRY_RUN and settings.AUTO_SEND_PACING_SECONDS > 0:
                await asyncio.sleep(settings.AUTO_SEND_PACING_SECONDS)
            if is_bot_paused(db_path=db_path):
                logger.info("Bot was paused during send pacing; halting remaining auto-sends.")
                break

            opp_id = cand["opportunity_id"]
            try:
                res = await self.orchestrator.resume_opportunity(opp_id, action="approve")
                if not res.get("is_sent") and "No paused checkpoint found" in (res.get("error_message") or ""):
                    fallback_state = OpportunityPipelineState(
                        opportunity_id=opp_id,
                        company_id=cand["company_id"],
                        thread_id=f"opp_thread_{opp_id}",
                        db_path=str(db_path),
                        opportunity_title=cand["title"],
                        opportunity_type=cand["opportunity_type"],
                        opportunity_url=cand["url"],
                        company_name=cand["company_name"],
                        company_domain=cand.get("company_domain"),
                        enriched_stage=cand.get("enriched_stage") or "seed",
                        fit_score=cand["fit_score"],
                        contact_id=cand["contact_id"],
                        contact_name=cand["contact_name"],
                        contact_title=cand.get("contact_title"),
                        contact_email=cand["contact_email"],
                        email_confidence=cand.get("email_confidence") or "low_confidence",
                        draft_id=cand["draft_id"],
                        draft_subject=cand["draft_subject"],
                        draft_body=cand["draft_body"],
                    )
                    updated = await execute_outreach_send(fallback_state)
                    res = {"is_sent": updated.is_sent, "error_message": updated.error_message}

                if res.get("is_sent"):
                    sent_items.append(cand)
                else:
                    failed_items.append({**cand, "error": res.get("error_message") or "Unknown error"})
            except Exception as e:
                logger.error(f"Auto-send failed for opp #{opp_id}: {e}", exc_info=True)
                failed_items.append({**cand, "error": str(e)})

        log_audit(
            event_type="auto_send_batch",
            message=f"Daily auto-send completed: {len(sent_items)} sent, {len(failed_items)} failed",
            payload={
                "sent_ids": [c["opportunity_id"] for c in sent_items],
                "failed_ids": [c["opportunity_id"] for c in failed_items],
                "dry_run": settings.DRY_RUN,
            },
            db_path=db_path,
        )

        if self.bot_app and settings.TELEGRAM_CHAT_ID:
            mode_tag = "🟡 DRY-RUN" if settings.DRY_RUN else "🟢 LIVE SMTP"
            total_now = sent_today + len(sent_items)
            lines = [
                f"🚀 <b>Daily Auto-Send Report ({mode_tag})</b>",
                f"• <b>Sent Now:</b> {len(sent_items)} | <b>Today's Quota:</b> {total_now}/{daily_cap}",
                "",
            ]
            for i, item in enumerate(sent_items, 1):
                conf_badge = "✅ Verified" if item.get("email_confidence") == "verified" else "⚠️ Queue Fill"
                lines.append(
                    f"{i}. <b>{html.escape(item['company_name'])}</b> ({item['fit_score']}/100) — {conf_badge}\n"
                    f"   📧 <code>{html.escape(item['contact_email'])}</code>\n"
                    f"   📝 <i>{html.escape(item['draft_subject'])}</i>"
                )
            if failed_items:
                lines.append("")
                lines.append(f"⚠️ <b>Failed ({len(failed_items)}):</b>")
                for f_item in failed_items:
                    lines.append(
                        f"• {html.escape(f_item['company_name'])}: {html.escape(str(f_item['error']))}"
                    )
            lines.append("\n<i>Tip: Use /sent_today anytime to view today's sent emails.</i>")
            await self._send_telegram("\n".join(lines))

        return {"sent": len(sent_items), "failed": len(failed_items)}

    async def run_follow_up_check(self) -> None:
        """Daily scan for emails sent 5-7 days ago needing Telegram check-ins."""
        if not await self._ensure_not_paused("follow-up check"):
            return
        logger.info("Executing daily follow-up check...")
        try:
            pending_items = get_pending_follow_ups(min_days=5, max_days=14)
            logger.info(f"Found {len(pending_items)} sent emails awaiting follow-up review.")

            if self.bot_app and settings.TELEGRAM_CHAT_ID and pending_items:
                for item in pending_items[:5]:  # Send max 5 check-ins at a time to avoid spam
                    text, keyboard = render_follow_up_card(item)
                    await self._send_telegram(text, reply_markup=keyboard)
        except Exception as e:
            logger.error(f"Error during follow-up check: {e}", exc_info=True)

    async def run_board_token_expansion(self) -> None:
        """Weekly: grow the Greenhouse/Lever/Ashby slug cache from recent YC companies.

        Low-frequency on purpose - this probes a few hundred URLs, so it must never sit on the
        hourly discovery path.
        """
        if not await self._ensure_not_paused("board token expansion"):
            return
        logger.info("Executing weekly job-board token expansion...")
        try:
            found = await expand_board_tokens()
            added = sum(len(v) for v in found.values())
            logger.info(f"Board token expansion added {added} new live board(s).")

            if added and self.bot_app and settings.TELEGRAM_CHAT_ID:
                detail = ", ".join(f"<code>{p}</code> +{len(t)}" for p, t in found.items() if t)
                await self._send_telegram(
                    f"📡 <b>Discovery expanded:</b> {added} new job board(s) found — {detail}"
                )
        except Exception as e:
            logger.error(f"Error during board token expansion: {e}", exc_info=True)

    def run_anti_idle_heartbeat_sync(self) -> None:
        """Trigger synchronous anti-idle pulse in worker thread."""
        run_anti_idle_pulse(duration_seconds=30)

    def start(self) -> None:
        """Start the scheduler with all configured triggers."""
        # 1. Hourly Rotating Discovery Sweep (Runs every 1 hour, cycling through 2 sources at a time)
        self.scheduler.add_job(
            self.run_scheduled_discovery,
            trigger=IntervalTrigger(hours=1),
            id="discovery_job",
            replace_existing=True,
        )

        # 2. Daily Auto-Send Batch (Runs once daily at configured local time)
        if settings.AUTO_SEND_ENABLED:
            self.scheduler.add_job(
                self.run_daily_auto_send,
                trigger=CronTrigger(hour=settings.AUTO_SEND_HOUR, minute=settings.AUTO_SEND_MINUTE),
                id="auto_send_job",
                replace_existing=True,
            )

        # 3. Daily Follow-Up Check (Runs every morning at 09:30 AM)
        self.scheduler.add_job(
            self.run_follow_up_check,
            trigger=CronTrigger(hour=9, minute=30),
            id="follow_up_job",
            replace_existing=True,
        )

        # 3. Oracle Cloud Anti-Idle Heartbeat (Runs every N hours)
        if settings.ORACLE_HEARTBEAT_ENABLED:
            self.scheduler.add_job(
                self.run_anti_idle_heartbeat_sync,
                trigger=IntervalTrigger(hours=settings.HEARTBEAT_INTERVAL_HOURS),
                id="oracle_heartbeat_job",
                replace_existing=True,
            )

        # 4. Weekly Job-Board Token Expansion (Sunday 04:00 AM)
        self.scheduler.add_job(
            self.run_board_token_expansion,
            trigger=CronTrigger(day_of_week="sun", hour=4, minute=0),
            id="board_token_job",
            replace_existing=True,
        )

        # 5. Daily Database Backup (Runs at 03:00 AM)
        self.scheduler.add_job(
            create_database_backup,
            trigger=CronTrigger(hour=3, minute=0),
            id="backup_job",
            replace_existing=True,
        )

        # 6. Cooldown Timer Expiry Watcher (Every 1 minute)
        self.scheduler.add_job(
            self.check_pause_expiry,
            trigger=IntervalTrigger(minutes=1),
            id="pause_expiry_check_job",
            replace_existing=True,
        )

        self.scheduler.start()
        logger.info("Outreach background scheduler successfully started (1-Hour 2-Source Rotation).")

    def shutdown(self) -> None:
        """Stop scheduler cleanly."""
        if self.scheduler.running:
            self.scheduler.shutdown()
            logger.info("Outreach background scheduler stopped.")
