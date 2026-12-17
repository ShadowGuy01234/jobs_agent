"""Interactive Telegram Bot Controller using Long-Polling and Inline Keyboards."""

import asyncio
from datetime import datetime
import html
import logging
import re
from typing import Any, Dict, Optional, Tuple
from telegram import InlineKeyboardButton, InlineKeyboardMarkup, Update
from telegram.constants import ParseMode
from telegram.ext import (
    Application,
    ApplicationBuilder,
    CallbackQueryHandler,
    CommandHandler,
    ContextTypes,
    MessageHandler,
    filters,
)

from bot.card_renderer import render_follow_up_card, render_opportunity_card
from config import settings
from db.database import (
    count_sends_today,
    format_duration_human,
    get_bot_pause_state,
    get_db_connection,
    get_pattern_used_for_contact,
    get_sent_emails_today,
    get_system_stats,
    log_audit,
    record_pattern_success,
    set_app_setting,
    set_bot_paused,
    update_contact_email,
    update_draft_body,
    update_follow_up_status,
    update_opportunity_status,
)
from discovery.manager import DiscoveryManager
from pipeline.orchestrator import PipelineOrchestrator
from profile.parser import load_user_profile

logger = logging.getLogger(__name__)

_DURATION_PART_RE = re.compile(
    r"(\d+(?:\.\d+)?)\s*(w|wk|wks|week|weeks|d|day|days|h|hr|hrs|hour|hours|m|min|mins|minute|minutes|s|sec|secs|second|seconds)\b",
    re.IGNORECASE,
)
_UNIT_SECONDS = {
    "w": 7 * 86400,
    "wk": 7 * 86400,
    "wks": 7 * 86400,
    "week": 7 * 86400,
    "weeks": 7 * 86400,
    "d": 86400,
    "day": 86400,
    "days": 86400,
    "h": 3600,
    "hr": 3600,
    "hrs": 3600,
    "hour": 3600,
    "hours": 3600,
    "m": 60,
    "min": 60,
    "mins": 60,
    "minute": 60,
    "minutes": 60,
    "s": 1,
    "sec": 1,
    "secs": 1,
    "second": 1,
    "seconds": 1,
}
_MAX_COOLDOWN_SECONDS = 365 * 86400
_INDEFINITE_WORDS = {"indefinite", "indefinitely", "forever", "inf", "manual", "until_resume"}


def parse_duration_seconds(raw: str) -> Optional[int]:
    """Parse a human duration like '30m', '2h', '1h30m', '3d' into seconds."""
    text = (raw or "").strip()
    if not text:
        return None
    matches = list(_DURATION_PART_RE.finditer(text))
    if not matches:
        return None
    # Reject strings containing unrecognized trailing/middle tokens (e.g. '2h foo').
    consumed = "".join(m.group(0) for m in matches).replace(" ", "")
    if consumed.lower() != text.replace(" ", "").lower():
        return None

    total = 0.0
    for m in matches:
        val = float(m.group(1))
        unit = m.group(2).lower()
        total += val * _UNIT_SECONDS[unit]

    seconds = int(round(total))
    if seconds < 1:
        return None
    return min(seconds, _MAX_COOLDOWN_SECONDS)


def _format_until_display(until_raw: Optional[str]) -> str:
    """Format an ISO timestamp into a concise local display string."""
    if not until_raw:
        return "manual resume"
    try:
        dt = datetime.fromisoformat(until_raw)
        return dt.strftime("%Y-%m-%d %I:%M %p")
    except ValueError:
        return str(until_raw)


class TelegramBotController:
    """Telegram Bot Controller running in long-polling mode (zero inbound ports required)."""

    def __init__(self, token: Optional[str] = None, authorized_chat_id: Optional[str] = None):
        self.token = token or settings.TELEGRAM_BOT_TOKEN
        self.authorized_chat_id = str(authorized_chat_id or settings.TELEGRAM_CHAT_ID).strip()
        self.orchestrator = PipelineOrchestrator()
        self.discovery_manager = DiscoveryManager()
        self.user_sessions: Dict[str, Dict[str, Any]] = {}
        self.app: Optional[Application] = None

    def is_authorized(self, update: Update) -> bool:
        """Verify that incoming message/callback is from the authorized user chat or username."""
        if not update.effective_chat:
            return False
        chat_id = str(update.effective_chat.id).strip()
        username = (update.effective_user.username or "").strip().lstrip("@").lower() if update.effective_user else ""
        auth_target = self.authorized_chat_id.lstrip("@").lower()

        if not auth_target:
            # If not configured, auto-authorize and capture chat_id
            settings.TELEGRAM_CHAT_ID = chat_id
            return True

        # Check numeric ID match or username handle match
        if chat_id == self.authorized_chat_id or (username and username == auth_target):
            # Auto-save numeric chat ID for proactive scheduler broadcasts
            if settings.TELEGRAM_CHAT_ID != chat_id:
                settings.TELEGRAM_CHAT_ID = chat_id
                logger.info(f"Authorized user confirmed: username=@{username}, numeric chat_id={chat_id}")
            return True

        logger.warning(f"Unauthorized message received from chat_id={chat_id}, username=@{username}")
        return False

    # ==========================================================================
    # 📱 COMMAND HANDLERS
    # ==========================================================================

    async def _send_opportunity_card(
        self, chat_id: int, payload: Dict[str, Any], context: ContextTypes.DEFAULT_TYPE
    ) -> None:
        """Safely send an opportunity card to Telegram with HTML fallback."""
        text, keyboard = render_opportunity_card(payload)
        try:
            await context.bot.send_message(
                chat_id=chat_id,
                text=text,
                reply_markup=keyboard,
                parse_mode=ParseMode.HTML,
                disable_web_page_preview=True,
            )
        except Exception as e:
            logger.warning(f"HTML render failed: {e}. Falling back to plain text format.")
            clean_text = re.sub(r"<[^>]+>", "", text)
            await context.bot.send_message(
                chat_id=chat_id,
                text=clean_text,
                reply_markup=keyboard,
                disable_web_page_preview=True,
            )

    async def _draft_follow_up_bump(self, sent_id: int, query: Any) -> None:
        """Draft a follow-up bump for an already-sent email and offer it for approval.

        The "No Reply - Draft Bump" button was previously a no-op stub, so the whole follow-up
        path dead-ended. Drafting (not auto-sending) matches the button's label and keeps every
        outbound email behind an explicit human tap, like the initial-outreach flow.
        """
        from db.database import save_draft
        from pipeline.nodes.draft_outreach import draft_personalized_outreach
        from pipeline.schemas import ContactInfoResult, EnrichedCompanyData, FitEvaluationResult

        with get_db_connection() as conn:
            cursor = conn.cursor()
            cursor.execute(
                """
                SELECT s.*, c.name AS company_name, c.domain AS company_domain,
                       ct.name AS contact_name, ct.title AS contact_title
                FROM sent_history s
                JOIN opportunities o ON s.opportunity_id = o.id
                JOIN companies c ON o.company_id = c.id
                LEFT JOIN contacts ct ON s.contact_id = ct.id
                WHERE s.id = ?
                """,
                (sent_id,),
            )
            row = cursor.fetchone()

        if not row:
            await query.message.reply_text(f"⚠️ Could not find sent email #{sent_id}.")
            return

        item = dict(row)
        try:
            draft = await draft_personalized_outreach(
                company_data=EnrichedCompanyData(
                    name=item.get("company_name") or "your team",
                    domain=item.get("company_domain"),
                    one_liner="",
                ),
                fit_eval=FitEvaluationResult(
                    fit_score=0, decision="PROCEED", summary_reasoning="", personalized_hook=""
                ),
                contact_info=ContactInfoResult(
                    name=item.get("contact_name") or "Founding Team",
                    title=item.get("contact_title") or "Leadership",
                    email=item.get("recipient_email"),
                ),
                is_follow_up=True,
                original_subject=item.get("subject"),
            )
        except Exception as e:
            logger.error(f"Failed to draft follow-up bump for sent #{sent_id}: {e}", exc_info=True)
            await query.message.reply_text(f"⚠️ Could not draft the bump: {html.escape(str(e))}")
            return

        draft_id = save_draft(
            opportunity_id=item["opportunity_id"],
            contact_id=item.get("contact_id"),
            subject=draft.subject,
            body=draft.body,
            draft_type="follow_up",
            status="pending",
        )

        await query.message.reply_text(
            f"📬 <b>Follow-Up Bump Draft</b>\n"
            f"To: <code>{html.escape(str(item.get('recipient_email')))}</code>\n"
            f"────────────────────────────────\n"
            f"<b>Subject:</b> {html.escape(draft.subject)}\n\n"
            f"{html.escape(draft.body)}\n"
            f"────────────────────────────────",
            parse_mode=ParseMode.HTML,
            reply_markup=InlineKeyboardMarkup(
                [[InlineKeyboardButton("✅ Send Bump", callback_data=f"fu_send_{draft_id}")]]
            ),
        )

    async def _send_follow_up_bump(self, draft_id: int, query: Any) -> None:
        """Dispatch an approved follow-up bump, honouring DRY_RUN and the daily send cap."""
        from db.database import count_live_sends_today, record_sent_email
        from pipeline.nodes.send_outreach import send_email_via_smtp

        with get_db_connection() as conn:
            cursor = conn.cursor()
            cursor.execute(
                """
                SELECT d.*, ct.email AS contact_email
                FROM outreach_drafts d
                LEFT JOIN contacts ct ON d.contact_id = ct.id
                WHERE d.id = ?
                """,
                (draft_id,),
            )
            row = cursor.fetchone()

        if not row:
            await query.message.reply_text(f"⚠️ Draft #{draft_id} not found.")
            return

        draft = dict(row)
        recipient = draft.get("contact_email")
        if not recipient:
            await query.message.reply_text("⚠️ No recipient address on file for this thread.")
            return

        if await self._reply_if_paused(query.message, "sending follow-up emails"):
            return

        if settings.DRY_RUN:
            logger.info(f"[DRY_RUN] Simulated follow-up bump to {recipient}: {draft['subject']}")
        else:
            sent_today = count_live_sends_today()
            if sent_today >= settings.MAX_LIVE_SENDS_PER_DAY:
                await query.message.reply_text(
                    f"🛑 Daily live-send cap reached "
                    f"({sent_today}/{settings.MAX_LIVE_SENDS_PER_DAY}). Try again tomorrow."
                )
                return
            try:
                send_email_via_smtp(
                    to_email=recipient, subject=draft["subject"], body=draft["body"]
                )
            except Exception as e:
                logger.error(f"Follow-up bump send failed: {e}", exc_info=True)
                await query.message.reply_text(f"⚠️ Send failed: {html.escape(str(e))}")
                return

        record_sent_email(
            opportunity_id=draft["opportunity_id"],
            draft_id=draft_id,
            contact_id=draft.get("contact_id"),
            recipient_email=recipient,
            subject=draft["subject"],
            body=draft["body"],
            notes="Follow-up bump (Dry Run)" if settings.DRY_RUN else "Follow-up bump",
        )

        tag = "🟡 Simulated (DRY_RUN)" if settings.DRY_RUN else "🟢 Sent"
        await query.message.reply_text(f"{tag} follow-up bump to <code>{html.escape(recipient)}</code>.",
                                       parse_mode=ParseMode.HTML)

    def _format_pause_panel(self, pause_state: Dict[str, Any]) -> Tuple[str, InlineKeyboardMarkup]:
        """Build HTML status text and inline controls for pause/cooldown/resume."""
        if pause_state.get("paused"):
            if pause_state.get("mode") == "timed":
                rem = format_duration_human(pause_state.get("remaining_seconds") or 0)
                until_disp = html.escape(_format_until_display(pause_state.get("pause_until")))
                text = (
                    "⏸️ <b>Bot Paused (Cooldown Timer)</b>\n\n"
                    "• <b>Scraping / Discovery:</b> Stopped\n"
                    "• <b>Auto-Send &amp; Emails:</b> Stopped\n"
                    f"• <b>Time Remaining:</b> {html.escape(rem)}\n"
                    f"• <b>Auto-Resumes At:</b> <code>{until_disp}</code>\n\n"
                    "Tap <b>Resume Now</b> or send <code>/resume</code> anytime to start again early."
                )
                row1 = [
                    InlineKeyboardButton("▶️ Resume Now", callback_data="bot_resume"),
                    InlineKeyboardButton("🛑 Stop Indefinitely", callback_data="bot_pause_indef"),
                ]
            else:
                text = (
                    "🛑 <b>Bot Stopped Indefinitely</b>\n\n"
                    "• <b>Scraping / Discovery:</b> Stopped\n"
                    "• <b>Auto-Send &amp; Emails:</b> Stopped\n\n"
                    "The bot will not scrape or send emails until you send <code>/resume</code> or tap <b>Resume Now</b>."
                )
                row1 = [
                    InlineKeyboardButton("▶️ Resume Now", callback_data="bot_resume"),
                ]

            keyboard = InlineKeyboardMarkup(
                [
                    row1,
                    [
                        InlineKeyboardButton("⏱️ 1h", callback_data="bot_pause_3600"),
                        InlineKeyboardButton("⏱️ 6h", callback_data="bot_pause_21600"),
                        InlineKeyboardButton("⏱️ 24h", callback_data="bot_pause_86400"),
                        InlineKeyboardButton("⏱️ 3d", callback_data="bot_pause_259200"),
                    ],
                ]
            )
            return text, keyboard

        text = (
            "🟢 <b>Bot is Currently Active</b>\n\n"
            "Choose a timed cooldown or stop the bot indefinitely:\n"
            "• <code>/stop</code> or <code>/pause</code> — Stop indefinitely until <code>/resume</code>\n"
            "• <code>/pause 2h</code> / <code>/stop 30m</code> / <code>/pause 3d</code> — Timed cooldown"
        )
        keyboard = InlineKeyboardMarkup(
            [
                [
                    InlineKeyboardButton("⏱️ 30m", callback_data="bot_pause_1800"),
                    InlineKeyboardButton("⏱️ 1h", callback_data="bot_pause_3600"),
                    InlineKeyboardButton("⏱️ 2h", callback_data="bot_pause_7200"),
                ],
                [
                    InlineKeyboardButton("⏱️ 6h", callback_data="bot_pause_21600"),
                    InlineKeyboardButton("⏱️ 12h", callback_data="bot_pause_43200"),
                    InlineKeyboardButton("⏱️ 24h", callback_data="bot_pause_86400"),
                ],
                [
                    InlineKeyboardButton("⏱️ 3d", callback_data="bot_pause_259200"),
                    InlineKeyboardButton("🛑 Stop Indefinitely", callback_data="bot_pause_indef"),
                ],
            ]
        )
        return text, keyboard

    async def _reply_if_paused(self, message: Any, action_label: str) -> bool:
        """If the bot is paused, inform the user with a Resume button and return True."""
        pause_state = get_bot_pause_state()
        if not pause_state.get("paused"):
            return False

        if pause_state.get("mode") == "timed":
            rem = format_duration_human(pause_state.get("remaining_seconds") or 0)
            until_disp = html.escape(_format_until_display(pause_state.get("pause_until")))
            text = (
                f"⏸️ <b>Bot is paused</b> ({html.escape(rem)} left, until <code>{until_disp}</code>).\n"
                f"{html.escape(action_label.capitalize())} is disabled until you resume."
            )
        else:
            text = (
                "🛑 <b>Bot is stopped indefinitely.</b>\n"
                f"{html.escape(action_label.capitalize())} is disabled until you send <code>/resume</code>."
            )

        await message.reply_text(
            text,
            parse_mode=ParseMode.HTML,
            reply_markup=InlineKeyboardMarkup(
                [[InlineKeyboardButton("▶️ Resume Now", callback_data="bot_resume")]]
            ),
        )
        return True

    async def cmd_pause(self, update: Update, context: ContextTypes.DEFAULT_TYPE) -> None:
        """Handle /stop [duration] and /pause [duration] commands."""
        if not self.is_authorized(update):
            return

        args = context.args or []
        raw_arg = " ".join(args).strip()

        if not raw_arg or raw_arg.lower() in _INDEFINITE_WORDS:
            state = set_bot_paused(True, reason="Stopped indefinitely via Telegram")
            text, keyboard = self._format_pause_panel(state)
            await update.message.reply_text(text, reply_markup=keyboard, parse_mode=ParseMode.HTML)
            return

        seconds = parse_duration_seconds(raw_arg)
        if seconds is None:
            await update.message.reply_text(
                f"⚠️ <b>Invalid cooldown duration:</b> <code>{html.escape(raw_arg)}</code>\n\n"
                "Include a unit like <code>30m</code>, <code>2h</code>, <code>1h30m</code>, or <code>3d</code>:\n"
                "• <code>/pause 2h</code> — Pause for 2 hours\n"
                "• <code>/stop</code> — Stop indefinitely until <code>/resume</code>\n"
                "• <code>/cooldown</code> — Open quick timer buttons",
                parse_mode=ParseMode.HTML,
            )
            return

        state = set_bot_paused(True, duration_seconds=seconds)
        text, keyboard = self._format_pause_panel(state)
        await update.message.reply_text(text, reply_markup=keyboard, parse_mode=ParseMode.HTML)

    async def cmd_cooldown(self, update: Update, context: ContextTypes.DEFAULT_TYPE) -> None:
        """Handle /cooldown [duration] — set a timed cooldown or open quick-select buttons."""
        if not self.is_authorized(update):
            return

        if context.args:
            await self.cmd_pause(update, context)
            return

        state = get_bot_pause_state()
        text, keyboard = self._format_pause_panel(state)
        await update.message.reply_text(text, reply_markup=keyboard, parse_mode=ParseMode.HTML)

    async def cmd_resume(self, update: Update, context: ContextTypes.DEFAULT_TYPE) -> None:
        """Handle /resume (and /unpause, /start_bot) to restart scraping & outreach."""
        if not self.is_authorized(update):
            return

        current = get_bot_pause_state()
        if current.get("paused"):
            set_bot_paused(False, reason="Resumed via Telegram command")
            await update.message.reply_text(
                "▶️ <b>Bot Resumed!</b>\n\n"
                "• <b>Scraping / Discovery:</b> Active\n"
                "• <b>Auto-Send &amp; Emails:</b> Active\n\n"
                "Scheduled sweeps and outreach will proceed normally.",
                parse_mode=ParseMode.HTML,
            )
        else:
            await update.message.reply_text(
                "🟢 <b>Bot is already active</b> (not paused).",
                parse_mode=ParseMode.HTML,
                reply_markup=InlineKeyboardMarkup(
                    [[InlineKeyboardButton("⏸️ Pause / Cooldown", callback_data="bot_cooldown_menu")]]
                ),
            )

    async def cmd_start(self, update: Update, context: ContextTypes.DEFAULT_TYPE) -> None:
        """Handle /start and /help commands."""
        if not self.is_authorized(update):
            return

        user_chat_id = update.effective_chat.id
        pause_state = get_bot_pause_state()
        pause_banner = ""
        reply_markup = None
        if pause_state.get("paused"):
            if pause_state.get("mode") == "timed":
                rem = format_duration_human(pause_state.get("remaining_seconds") or 0)
                until_disp = html.escape(_format_until_display(pause_state.get("pause_until")))
                pause_banner = f"⏸️ <b>Status: PAUSED</b> ({html.escape(rem)} left, until <code>{until_disp}</code>)\n\n"
            else:
                pause_banner = "🛑 <b>Status: STOPPED INDEFINITELY</b> (send <code>/resume</code> to restart)\n\n"
            reply_markup = InlineKeyboardMarkup(
                [[InlineKeyboardButton("▶️ Resume Now", callback_data="bot_resume")]]
            )

        msg = (
            "🤖 <b>Personal AI Startup & Job Outreach Bot</b>\n\n"
            f"{pause_banner}"
            f"Your Chat ID: <code>{user_chat_id}</code>\n\n"
            "<b>Available Commands:</b>\n"
            "• <code>/stop</code> or <code>/pause [duration]</code> — Stop scraping &amp; sending (e.g. <code>/pause 2h</code>, <code>/stop</code>)\n"
            "• <code>/cooldown</code> — Open timer-based cooldown buttons (30m, 1h, 6h, 24h, 3d)\n"
            "• <code>/resume</code> — Restart scraping &amp; sending immediately\n"
            "• <code>/review</code> — Review all opportunities pending approval\n"
            "• <code>/sent_today</code> — View all emails sent today\n"
            "• <code>/clear</code> — Clear pending reviews and backlog queue (e.g. <code>/clear reviews</code>)\n"
            "• <code>/status</code> — View discovery & outreach metrics\n"
            "• <code>/profile</code> — View your profile & targeting criteria\n"
            "• <code>/add [post]</code> — Paste/forward any WhatsApp or LinkedIn hiring post (or send a flyer photo)\n"
            "• <code>/add_channel [handle]</code> — Add a public Telegram hiring channel (e.g. <code>/add_channel @gocareers</code>)\n"
            "• <code>/channels</code> / <code>/remove_channel</code> — List or remove tracked Telegram channels\n"
            "• <code>/discover [source]</code> — Trigger on-demand discovery (e.g. <code>/discover hunter_discover</code>)\n"
            "• <code>/sources</code> — List all 16 discovery connectors\n"
            "• <code>/set min_score [number]</code> — Update minimum fit score (e.g. <code>/set min_score 80</code>)\n"
            "• <code>/dry_run [on|off]</code> — Toggle dry-run email sending mode\n"
            "• <code>/logs</code> — View recent diagnostic logs for debugging\n"
            "• <code>/help</code> — Show this menu\n"
        )
        await update.message.reply_text(msg, parse_mode=ParseMode.HTML, reply_markup=reply_markup)

    async def cmd_review(self, update: Update, context: ContextTypes.DEFAULT_TYPE) -> None:
        """Handle /review command — send cards for all opportunities pending approval."""
        if not self.is_authorized(update):
            return

        from db.database import get_pending_approval_opportunities

        pending = get_pending_approval_opportunities(limit=10)
        if not pending:
            await update.message.reply_text(
                "✅ <b>No pending approvals!</b> All caught up.\nUse <code>/discover yc</code> to sweep for new startups.",
                parse_mode=ParseMode.HTML,
            )
            return

        await update.message.reply_text(
            f"📋 Found <b>{len(pending)} opportunity</b> waiting for your review:",
            parse_mode=ParseMode.HTML,
        )
        for item in pending:
            await self._send_opportunity_card(update.effective_chat.id, item, context)

    async def cmd_status(self, update: Update, context: ContextTypes.DEFAULT_TYPE) -> None:
        """Handle /status command."""
        if not self.is_authorized(update):
            return

        stats = get_system_stats()
        dry_run_tag = "🟡 DRY-RUN (Simulated)" if settings.DRY_RUN else "🟢 LIVE SMTP"
        pause_state = get_bot_pause_state()
        reply_markup = None
        if pause_state.get("paused"):
            if pause_state.get("mode") == "timed":
                rem = format_duration_human(pause_state.get("remaining_seconds") or 0)
                until_disp = html.escape(_format_until_display(pause_state.get("pause_until")))
                bot_state_line = f"⏸️ Paused ({html.escape(rem)} left, until <code>{until_disp}</code>)"
            else:
                bot_state_line = "🛑 Stopped indefinitely (send <code>/resume</code>)"
            reply_markup = InlineKeyboardMarkup(
                [[InlineKeyboardButton("▶️ Resume Now", callback_data="bot_resume")]]
            )
        else:
            bot_state_line = "🟢 Active"

        msg = (
            f"📊 <b>Pipeline Statistics ({dry_run_tag})</b>\n\n"
            f"• <b>Bot State:</b> {bot_state_line}\n"
            f"• <b>Total Companies Tracked:</b> {stats.get('total_companies', 0)}\n"
            f"• <b>Discovered Opportunities:</b> {stats.get('opportunities_discovered', 0)}\n"
            f"• <b>Pending Your Approval:</b> {stats.get('opportunities_pending_approval', 0)}\n"
            f"• <b>Total Outreach Sent:</b> {stats.get('total_sent', 0)}\n"
            f"• <b>Confirmed Replies:</b> {stats.get('total_replies', 0)}\n"
            f"• <b>Filtered Out:</b> {stats.get('opportunities_filtered', 0)}\n"
            f"• <b>Rejected:</b> {stats.get('opportunities_rejected', 0)}\n\n"
            "<i>Tip: Send <code>/review</code> to see pending cards.</i>"
        )
        await update.message.reply_text(msg, parse_mode=ParseMode.HTML, reply_markup=reply_markup)

    async def cmd_sent_today(self, update: Update, context: ContextTypes.DEFAULT_TYPE) -> None:
        """Handle /sent_today command — list all emails dispatched today."""
        if not self.is_authorized(update):
            return

        sent_rows = get_sent_emails_today()
        sent_count = count_sends_today(include_dry_run=settings.DRY_RUN)
        daily_cap = (
            settings.AUTO_SEND_MAX_PER_DAY
            if settings.DRY_RUN
            else min(settings.AUTO_SEND_MAX_PER_DAY, settings.MAX_LIVE_SENDS_PER_DAY)
        )
        mode_tag = "🟡 DRY-RUN" if settings.DRY_RUN else "🟢 LIVE SMTP"

        if not sent_rows:
            stats = get_system_stats()
            queued = stats.get("opportunities_pending_approval", 0)
            await update.message.reply_text(
                f"📭 <b>No emails sent today yet ({mode_tag})</b>\n"
                f"• <b>Quota:</b> 0/{daily_cap}\n"
                f"• <b>Queued in pipeline:</b> {queued}\n"
                f"• <b>Next Auto-Send:</b> {settings.AUTO_SEND_HOUR:02d}:{settings.AUTO_SEND_MINUTE:02d}",
                parse_mode=ParseMode.HTML,
            )
            return

        lines = [
            f"📬 <b>Emails Sent Today ({mode_tag}) — {sent_count}/{daily_cap}</b>",
            "",
        ]
        for i, row in enumerate(sent_rows, 1):
            conf = row.get("email_confidence") or "unknown"
            conf_badge = "✅ Verified" if conf == "verified" else "⚠️ Unverified"
            score_str = f"{row['fit_score']}/100" if row.get("fit_score") is not None else "N/A"
            is_dry = row.get("notes") and "Dry Run" in row["notes"]
            dry_tag = " [Simulated]" if is_dry else ""
            lines.append(
                f"{i}. <b>{html.escape(row['company_name'])}</b> ({score_str}) — {conf_badge}{dry_tag}\n"
                f"   📧 <code>{html.escape(row['recipient_email'])}</code>\n"
                f"   📝 <i>{html.escape(row['subject'])}</i>\n"
                f"   🕒 {html.escape(str(row['sent_at']))}"
            )

        await update.message.reply_text("\n".join(lines), parse_mode=ParseMode.HTML)

    async def cmd_profile(self, update: Update, context: ContextTypes.DEFAULT_TYPE) -> None:
        """Handle /profile command."""
        if not self.is_authorized(update):
            return

        try:
            profile = load_user_profile()
            cand = profile.candidate
            targ = profile.targeting

            msg = (
                f"👤 <b>Candidate Profile: {cand.full_name}</b>\n\n"
                f"<b>Headline:</b> {cand.headline}\n"
                f"<b>Target Stages:</b> {', '.join(targ.target_stages)}\n"
                f"<b>Target Domains:</b> {', '.join(targ.target_domains[:4])}\n"
                f"<b>Target Roles:</b> {', '.join(targ.target_roles[:3])}\n"
                f"<b>Min Fit Score:</b> {targ.min_fit_score}/100\n"
                f"<b>Max Alerts/Day:</b> {targ.max_alerts_per_day}\n"
                f"<b>Location:</b> Remote Only ({', '.join(targ.location.prioritized_regions)})\n"
            )
            await update.message.reply_text(msg, parse_mode=ParseMode.HTML)
        except Exception as e:
            await update.message.reply_text(f"⚠️ Error loading profile: {e}")

    async def cmd_sources(self, update: Update, context: ContextTypes.DEFAULT_TYPE) -> None:
        """Display all available Track A and Track B discovery sources."""
        if not self.is_authorized(update):
            return

        msg = (
            "📡 <b>Available Discovery Sources</b>\n\n"
            "<b>Primary (Hunter.io):</b>\n"
            "• <code>hunter_discover</code> — Hunter.io company &amp; startup discovery (main source)\n\n"
            "<b>Track A (Active Job Openings):</b>\n"
            "• <code>ashby</code> — Ashby public startup job boards\n"
            "• <code>greenhouse</code> — Greenhouse public startup boards\n"
            "• <code>lever</code> — Lever public startup boards\n"
            "• <code>remote_boards</code> — Remotive, Arbeitnow &amp; Himalayas remote feeds\n\n"
            "<b>Track B (Early Startups, Launches & Stealth):</b>\n"
            "• <code>yc</code> — Y Combinator (4 most recent batches)\n"
            "• <code>hn_hiring</code> — Hacker News monthly Who Is Hiring thread\n"
            "• <code>telegram_channels</code> — Public Telegram hiring channels (use <code>/channels</code> to list)\n"
            "• <code>github_trending</code> — Fast-growing AI &amp; DevTools GitHub orgs\n"
            "• <code>producthunt</code> — Product Hunt trending maker launches\n"
            "• <code>hackernews</code> — Hacker News Launch HN & Show HN\n"
            "• <code>india</code> — Indian startup funding news (Inc42, Entrackr, YourStory)\n"
            "• <code>sec_edgar</code> — SEC Form D stealth venture fundings\n"
            "• <code>vc_stealth</code> — VC portfolio & stealth announcements\n"
            "• <code>tavily_stealth</code> — Live web search sweeps for stealth founders\n"
            "• <code>watchlist</code> — Hand-curated target startups\n"
            "• <code>all</code> — Run every discovery connector concurrently\n\n"
            "<b>Usage Examples:</b>\n"
            "• <code>/discover hunter_discover</code>\n"
            "• <code>/discover yc</code>\n"
            "• <code>/discover remote_boards</code>\n"
            "• <code>/discover all</code>"
        )
        await update.message.reply_text(msg, parse_mode=ParseMode.HTML)

    async def cmd_discover(self, update: Update, context: ContextTypes.DEFAULT_TYPE) -> None:
        """Handle /discover [source] command."""
        if not self.is_authorized(update):
            return

        args = context.args or []
        source = args[0].lower() if args else None

        # If user asked for list / help
        if source in ["list", "sources", "help"]:
            await self.cmd_sources(update, context)
            return

        if await self._reply_if_paused(update.message, "discovery scraping"):
            return

        from db.database import get_unscored_opportunity_ids

        await update.message.reply_text(
            f"🔍 <b>Triggering discovery sweep ({source or 'all sources'})...</b>\n"
            "<i>Evaluating matches against your profile and sending preview cards...</i>",
            parse_mode=ParseMode.HTML,
        )

        sources_to_run = [source] if source else None
        new_ids = await self.discovery_manager.run_discovery_sweep(sources=sources_to_run, limit_per_source=10)

        # If no new IDs discovered in this sweep, pick up unscored leads from backlog
        limit_to_process = new_ids[: settings.MAX_ALERTS_PER_DAY]
        if not limit_to_process:
            backlog_ids = get_unscored_opportunity_ids(limit=settings.MAX_ALERTS_PER_DAY)
            if backlog_ids:
                await update.message.reply_text(
                    f"📦 Found <b>{len(backlog_ids)} unscored opportunities</b> in backlog. Evaluating now...",
                    parse_mode=ParseMode.HTML,
                )
                limit_to_process = backlog_ids
            else:
                await update.message.reply_text("✅ All discovered opportunities have already been scored!")
                return

        matched_count = 0
        evaluated_summaries = []

        # Process opportunities through LangGraph pipeline with slight rate-limit throttling
        for i, opp_id in enumerate(limit_to_process):
            try:
                if i > 0:
                    await asyncio.sleep(1.5)  # 1.5s delay to prevent provider rate limits
                interrupt_payload = await self.orchestrator.process_opportunity(opp_id)
                fit_score = interrupt_payload.get("fit_score", 0) if interrupt_payload else 0
                if interrupt_payload and fit_score >= settings.MIN_FIT_SCORE:
                    matched_count += 1
                    await self._send_opportunity_card(update.effective_chat.id, interrupt_payload, context)
                    # Counted so the hourly sweep's daily ceiling stays accurate. Manual
                    # /discover is user-initiated, so it isn't blocked by the cap itself.
                    log_audit(
                        event_type="alert_card_sent",
                        message=f"Opportunity card sent via /discover ({fit_score}/100)",
                        payload={"opportunity_id": opp_id, "fit_score": fit_score},
                    )
            except Exception as e:
                logger.error(f"Error processing opp #{opp_id}: {e}", exc_info=True)

            # Retrieve evaluation outcome for summary breakdown
            from db.database import get_opportunity_evaluation_summary
            summ = get_opportunity_evaluation_summary(opp_id)
            if summ:
                evaluated_summaries.append(summ)

        # Build comprehensive summary list of every opportunity evaluated
        lines = []
        for s in evaluated_summaries:
            opp_id = s.get("id")
            comp = html.escape(s.get("company_name") or "Unknown Company")
            title = html.escape(s.get("title") or "Opportunity")
            score = s.get("fit_score", 0)
            reason = s.get("summary_reasoning") or "Evaluated against candidate profile."
            if len(reason) > 120:
                reason = reason[:117] + "..."
            reason = html.escape(reason)

            if score >= settings.MIN_FIT_SCORE:
                badge = "🎯"
                status_label = f"<b>{score}/100</b> [Card Sent 📬]"
            elif score > 0:
                badge = "⚠️"
                status_label = f"<b>{score}/100</b> [Filtered Out]"
            else:
                badge = "🚫"
                status_label = f"<b>{score}/100</b> [Knockout]"

            lines.append(
                f"{badge} <b>#{opp_id} {comp}</b> — {title}\n"
                f"   • Score: {status_label}\n"
                f"   • Reason: <i>{reason}</i>\n"
            )

        # Send header & breakdown in chunks of 5
        chunk_size = 5
        total_eval = len(evaluated_summaries)
        
        header_text = (
            f"📊 <b>Discovery & Evaluation Breakdown</b>\n"
            f"• Total Evaluated: <b>{total_eval}</b>\n"
            f"• High-Fit Cards Sent: <b>{matched_count}</b> (Threshold: {settings.MIN_FIT_SCORE}/100)\n"
            f"• Filtered / Dropped: <b>{total_eval - matched_count}</b>\n"
            f"──────────────────────────\n"
        )

        if not lines:
            await update.message.reply_text(
                header_text + "ℹ️ No opportunities were evaluated in this run.",
                parse_mode=ParseMode.HTML,
            )
        else:
            for idx in range(0, len(lines), chunk_size):
                chunk = lines[idx : idx + chunk_size]
                chunk_msg = header_text if idx == 0 else ""
                chunk_msg += "\n".join(chunk)
                if idx + chunk_size >= len(lines):
                    chunk_msg += (
                        f"\n──────────────────────────\n"
                        f"Use <code>/review</code> to approve or customize pending drafts."
                    )
                try:
                    await update.message.reply_text(chunk_msg, parse_mode=ParseMode.HTML, disable_web_page_preview=True)
                except Exception as e:
                    logger.warning(f"HTML error sending summary chunk: {e}. Sending plain text.")
                    clean_chunk = re.sub(r"<[^>]+>", "", chunk_msg)
                    await update.message.reply_text(clean_chunk, disable_web_page_preview=True)

    async def cmd_logs(self, update: Update, context: ContextTypes.DEFAULT_TYPE) -> None:
        """Handle /logs command to view recent diagnostic log output."""
        if not self.is_authorized(update):
            return

        log_path = settings.LOG_FILE_PATH
        if not log_path.exists():
            await update.message.reply_text("ℹ️ No log file found yet.")
            return

        try:
            with open(log_path, "r", encoding="utf-8", errors="ignore") as f:
                lines = f.readlines()
                recent_lines = lines[-20:] if len(lines) >= 20 else lines
                log_snippet = "".join(recent_lines)

            if len(log_snippet) > 3500:
                log_snippet = log_snippet[-3500:]

            escaped = html.escape(log_snippet)
            await update.message.reply_text(
                f"📋 <b>Recent Diagnostic Logs:</b>\n<pre>{escaped}</pre>",
                parse_mode=ParseMode.HTML,
            )
        except Exception as e:
            await update.message.reply_text(f"⚠️ Error reading log file: {e}")

    async def cmd_set(self, update: Update, context: ContextTypes.DEFAULT_TYPE) -> None:
        """Handle /set [key] [value] command."""
        if not self.is_authorized(update):
            return

        args = context.args or []
        if len(args) < 2:
            await update.message.reply_text("Usage: <code>/set min_score 80</code>", parse_mode=ParseMode.HTML)
            return

        key, val = args[0].lower(), args[1]
        if key == "min_score":
            try:
                parsed = int(val)
                if not 0 <= parsed <= 100:
                    await update.message.reply_text("⚠️ Score must be between 0 and 100.")
                    return
                settings.MIN_FIT_SCORE = parsed
                set_app_setting("min_fit_score", str(parsed))
                await update.message.reply_text(f"✅ Minimum fit score updated to {settings.MIN_FIT_SCORE} (saved)")
            except ValueError:
                await update.message.reply_text("⚠️ Score must be an integer (0-100).")
        else:
            await update.message.reply_text(f"⚠️ Unknown setting key: {key}")

    async def cmd_dry_run(self, update: Update, context: ContextTypes.DEFAULT_TYPE) -> None:
        """Handle /dry_run [on|off]."""
        if not self.is_authorized(update):
            return

        args = context.args or []
        if args and args[0].lower() in ["off", "false", "live"]:
            settings.DRY_RUN = False
            set_app_setting("dry_run", "false")
            await update.message.reply_text("🟢 DRY-RUN mode disabled (saved). Live emails will be dispatched via Gmail SMTP.")
        else:
            settings.DRY_RUN = True
            set_app_setting("dry_run", "true")
            await update.message.reply_text("🟡 DRY-RUN mode enabled (saved). Emails will be simulated without real dispatch.")

    # ==========================================================================
    # 🔘 INLINE BUTTON CALLBACK HANDLERS
    # ==========================================================================

    async def handle_callback_query(self, update: Update, context: ContextTypes.DEFAULT_TYPE) -> None:
        """Route inline button clicks."""
        query = update.callback_query
        if not query or not self.is_authorized(update):
            return

        await query.answer()
        data = query.data or ""
        chat_id = str(update.effective_chat.id)

        try:
            await self._route_callback_query(query, data, chat_id)
        except Exception as e:
            # Never let a resume/DB/network error die silently - the old behavior here was to
            # let exceptions propagate into python-telegram-bot's internal error logging, which
            # meant an approval could fail with zero visible feedback in the chat.
            logger.error(f"Callback query handling failed for data={data!r}: {e}", exc_info=True)
            try:
                await query.message.reply_text(
                    f"⚠️ <b>Action failed:</b> {e}", parse_mode=ParseMode.HTML
                )
            except Exception:
                logger.error("Additionally failed to notify user of the callback error.", exc_info=True)

    async def _edit_or_reply(
        self, query: Any, text: str, reply_markup: Optional[InlineKeyboardMarkup] = None
    ) -> None:
        """Update the inline control message in place, falling back to a fresh reply."""
        try:
            await query.edit_message_text(text, reply_markup=reply_markup, parse_mode=ParseMode.HTML)
        except Exception:
            await query.message.reply_text(text, reply_markup=reply_markup, parse_mode=ParseMode.HTML)

    async def _route_callback_query(self, query, data: str, chat_id: str) -> None:
        """Dispatch a single callback query action. Raised exceptions are caught by the caller."""
        # 0. Bot Pause / Cooldown / Resume Controls
        if data == "bot_resume":
            set_bot_paused(False, reason="Resumed via Telegram button")
            await self._edit_or_reply(
                query,
                "▶️ <b>Bot Resumed!</b>\n\n"
                "• <b>Scraping / Discovery:</b> Active\n"
                "• <b>Auto-Send &amp; Emails:</b> Active\n\n"
                "Scheduled sweeps and outreach will proceed normally.",
            )
            return

        if data == "bot_pause_indef":
            state = set_bot_paused(True, reason="Stopped indefinitely via Telegram button")
            text, keyboard = self._format_pause_panel(state)
            await self._edit_or_reply(query, text, reply_markup=keyboard)
            return

        if data == "bot_cooldown_menu":
            state = get_bot_pause_state()
            text, keyboard = self._format_pause_panel(state)
            await self._edit_or_reply(query, text, reply_markup=keyboard)
            return

        if data.startswith("bot_pause_"):
            seconds = int(data.replace("bot_pause_", ""))
            state = set_bot_paused(True, duration_seconds=seconds)
            text, keyboard = self._format_pause_panel(state)
            await self._edit_or_reply(query, text, reply_markup=keyboard)
            return

        # 1. Opportunity Actions
        if data.startswith("approve_"):
            if await self._reply_if_paused(query.message, "sending emails"):
                return
            opp_id = int(data.replace("approve_", ""))
            await query.edit_message_reply_markup(reply_markup=None)
            await query.message.reply_text("⏳ Resuming thread & dispatching email...")

            # Pass the current (possibly user-edited) draft text explicitly. The paused graph's
            # checkpointed state only holds the original AI-drafted subject/body - without this,
            # editing a draft via "Edit Draft" then tapping Approve would silently send the
            # original AI draft instead of the edited text, since node_human_gate only applies
            # edited_subject/edited_body from THIS resume payload, not from the drafts table.
            edited_subject, edited_body, provided_email = None, None, None
            with get_db_connection() as conn:
                cursor = conn.cursor()
                cursor.execute(
                    "SELECT subject, body FROM outreach_drafts WHERE opportunity_id = ? ORDER BY id DESC LIMIT 1",
                    (opp_id,),
                )
                draft_row = cursor.fetchone()
                if draft_row:
                    edited_subject, edited_body = draft_row["subject"], draft_row["body"]
                cursor.execute(
                    """
                    SELECT ct.email FROM contacts ct
                    JOIN opportunities o ON ct.company_id = o.company_id
                    WHERE o.id = ? AND ct.email IS NOT NULL
                    ORDER BY ct.id DESC LIMIT 1
                    """,
                    (opp_id,),
                )
                email_row = cursor.fetchone()
                if email_row:
                    provided_email = email_row["email"]

            result = await self.orchestrator.resume_opportunity(
                opp_id,
                action="approve",
                edited_subject=edited_subject,
                edited_body=edited_body,
                provided_email=provided_email,
            )
            if result.get("is_sent"):
                target = html.escape(str(provided_email or result.get("contact_email") or "recipient"))
                if settings.DRY_RUN:
                    await query.message.reply_text(
                        f"🟡 <b>[DRY-RUN Simulated]</b> Approved (Opp #{opp_id}) for <code>{target}</code> — "
                        "<b>no real email was sent</b>. Send <code>/dry_run off</code> to dispatch live emails.",
                        parse_mode=ParseMode.HTML,
                    )
                else:
                    await query.message.reply_text(
                        f"✅ <b>Approved &amp; Live Email Sent!</b> (Opp #{opp_id}) to <code>{target}</code>",
                        parse_mode=ParseMode.HTML,
                    )
            else:
                err = result.get("error_message", "Unknown error")
                await query.message.reply_text(f"⚠️ <b>Sending Failed:</b> {err}", parse_mode=ParseMode.HTML)

        elif data.startswith("edit_"):
            opp_id = int(data.replace("edit_", ""))
            self.user_sessions[chat_id] = {
                "mode": "awaiting_draft_edit",
                "opp_id": opp_id,
                "msg_id": query.message.message_id,
            }
            await query.message.reply_text(
                f"✏️ <b>Editing Draft for Opp #{opp_id}</b>\n\n"
                "Please reply directly to this message with your updated email body:",
                parse_mode=ParseMode.HTML,
            )

        elif data.startswith("email_"):
            opp_id = int(data.replace("email_", ""))
            self.user_sessions[chat_id] = {
                "mode": "awaiting_email_input",
                "opp_id": opp_id,
                "msg_id": query.message.message_id,
            }
            await query.message.reply_text(
                f"✍️ <b>Provide Email for Opp #{opp_id}</b>\n\n"
                "Please reply with the verified email address:",
                parse_mode=ParseMode.HTML,
            )

        elif data.startswith("reject_"):
            opp_id = int(data.replace("reject_", ""))
            await query.edit_message_reply_markup(reply_markup=None)
            await self.orchestrator.resume_opportunity(opp_id, action="reject")
            await query.message.reply_text(f"❌ Opp #{opp_id} marked as rejected.")

        elif data.startswith("skip_"):
            opp_id = int(data.replace("skip_", ""))
            await query.edit_message_reply_markup(reply_markup=None)
            await query.message.reply_text(f"⏭️ Opp #{opp_id} skipped.")

        # 2. Follow-Up Check-in Actions
        elif data.startswith("fu_replied_"):
            sent_id = int(data.replace("fu_replied_", ""))
            update_follow_up_status(sent_id, status="replied", notes="Confirmed via Telegram")

            # Feed this positive outcome back into pattern learning: if the email that got a
            # reply was a guessed pattern (e.g. 'first.last'), that pattern gets ranked higher
            # for future guesses at other companies.
            with get_db_connection() as conn:
                cursor = conn.cursor()
                cursor.execute("SELECT contact_id FROM sent_history WHERE id = ?", (sent_id,))
                row = cursor.fetchone()
            if row and row["contact_id"]:
                pattern = get_pattern_used_for_contact(row["contact_id"])
                if pattern:
                    record_pattern_success(pattern)

            await query.edit_message_reply_markup(reply_markup=None)
            await query.message.reply_text("🎉 Fantastic! Thread marked as <b>Replied / In Conversation</b>.", parse_mode=ParseMode.HTML)

        elif data.startswith("fu_bump_"):
            sent_id = int(data.replace("fu_bump_", ""))
            await query.edit_message_reply_markup(reply_markup=None)
            await query.message.reply_text("📝 Generating 2-sentence follow-up bump...")
            await self._draft_follow_up_bump(sent_id, query)

        elif data.startswith("fu_send_"):
            if await self._reply_if_paused(query.message, "sending follow-up emails"):
                return
            draft_id = int(data.replace("fu_send_", ""))
            await query.edit_message_reply_markup(reply_markup=None)
            await self._send_follow_up_bump(draft_id, query)

        elif data.startswith("fu_snooze_"):
            sent_id = int(data.replace("fu_snooze_", ""))
            update_follow_up_status(sent_id, status="pending_check", notes="Snoozed 3 days")
            await query.edit_message_reply_markup(reply_markup=None)
            await query.message.reply_text("⏰ Snoozed follow-up check-in for 3 days.")

        elif data.startswith("fu_close_"):
            sent_id = int(data.replace("fu_close_", ""))
            update_follow_up_status(sent_id, status="closed", notes="Closed via Telegram")
            await query.edit_message_reply_markup(reply_markup=None)
            await query.message.reply_text("🔒 Follow-up thread closed.")

    async def cmd_clear(self, update: Update, context: ContextTypes.DEFAULT_TYPE) -> None:
        """Handle /clear [all|reviews|backlog] command."""
        if not self.is_authorized(update):
            return

        from db.database import (
            clear_all_pending_and_unexplored,
            clear_pending_reviews,
            clear_unexplored_backlog,
        )

        args = context.args or []
        target = args[0].lower() if args else "all"

        if target in ["reviews", "pending", "cards"]:
            count = clear_pending_reviews()
            msg = (
                f"🧹 <b>Pending Reviews Cleared!</b>\n\n"
                f"• Dismissed <b>{count}</b> pending approval cards.\n"
                "• Your review queue is now clean."
            )
        elif target in ["backlog", "unexplored", "unscored"]:
            count = clear_unexplored_backlog()
            msg = (
                f"🧹 <b>Unexplored Backlog Cleared!</b>\n\n"
                f"• Filtered <b>{count}</b> unscored backlog opportunities.\n"
                "• Ready for fresh discovery sweeps."
            )
        else:  # "all" or default
            pending_count, backlog_count = clear_all_pending_and_unexplored()
            msg = (
                f"🧹 <b>Full Cleanup Completed!</b>\n\n"
                f"• <b>Pending Reviews Cleared:</b> {pending_count}\n"
                f"• <b>Unexplored Backlog Cleared:</b> {backlog_count}\n\n"
                "✅ All pending cards and backlog queues are cleared."
            )

        await update.message.reply_text(msg, parse_mode=ParseMode.HTML)

    # ==========================================================================
    # 📥 SHARED POST / FLYER INGESTION (WHATSAPP, LINKEDIN, PHOTOS)
    # ==========================================================================

    async def _ingest_shared_post(
        self, update: Update, context: ContextTypes.DEFAULT_TYPE, raw_text: str
    ) -> None:
        """Parse a forwarded/pasted hiring post, evaluate fit, and push an Approve card."""
        if await self._reply_if_paused(update.message, "processing shared posts"):
            return
        from pipeline.ingest import ingest_and_process_shared_post

        await update.message.reply_text(
            "🔍 <b>Parsing shared post &amp; evaluating fit...</b>",
            parse_mode=ParseMode.HTML,
        )
        try:
            res = await ingest_and_process_shared_post(
                text=raw_text,
                orchestrator=self.orchestrator,
            )
        except Exception as e:
            logger.error(f"Shared post ingestion failed: {e}", exc_info=True)
            await update.message.reply_text(f"⚠️ Could not process post: {html.escape(str(e))}")
            return

        if res.get("duplicate"):
            parsed = res.get("parsed") or {}
            await update.message.reply_text(
                f"ℹ️ Already ingested <b>{html.escape(str(parsed.get('company_name', 'this post')))}</b> previously.",
                parse_mode=ParseMode.HTML,
            )
            return

        payload = res.get("interrupt_payload")
        if payload:
            await self._send_opportunity_card(update.effective_chat.id, payload, context)
            return

        ev = res.get("evaluation") or {}
        score = ev.get("fit_score", 0)
        reason = html.escape(str(ev.get("summary_reasoning") or "Did not meet fit threshold."))
        comp = html.escape(str(ev.get("company_name") or res.get("parsed", {}).get("company_name", "Opportunity")))
        await update.message.reply_text(
            f"⚠️ <b>{comp}</b> scored <b>{score}/100</b> (below threshold {settings.MIN_FIT_SCORE}/100) and was filtered out.\n"
            f"<i>Reason: {reason}</i>\n\n"
            f"<i>Tip: lower threshold temporarily with</i> <code>/set min_score {max(40, score)}</code> <i>if you want to outreach anyway.</i>",
            parse_mode=ParseMode.HTML,
        )

    async def cmd_channels(self, update: Update, context: ContextTypes.DEFAULT_TYPE) -> None:
        """List currently tracked public Telegram discovery channels."""
        if not self.is_authorized(update):
            return

        from discovery.company_launch.telegram_channels import get_active_telegram_channels

        connector = self.discovery_manager.connectors.get("telegram_channels")
        fallback = getattr(connector, "_fallback_channels", None)
        channels = get_active_telegram_channels(fallback)
        if not channels:
            await update.message.reply_text(
                "📡 No Telegram channels configured yet.\nAdd one with <code>/add_channel @handle</code>",
                parse_mode=ParseMode.HTML,
            )
            return

        lines = "\n".join(f"• <code>@{html.escape(c)}</code> (https://t.me/s/{html.escape(c)})" for c in channels)
        await update.message.reply_text(
            f"📡 <b>Tracked Telegram Discovery Channels ({len(channels)}):</b>\n\n{lines}\n\n"
            "<b>Manage:</b>\n"
            "• <code>/add_channel https://t.me/handle</code>\n"
            "• <code>/remove_channel handle</code>\n"
            "• <code>/discover telegram_channels</code>",
            parse_mode=ParseMode.HTML,
            disable_web_page_preview=True,
        )

    async def cmd_add_channel(self, update: Update, context: ContextTypes.DEFAULT_TYPE) -> None:
        """Validate and add a public Telegram channel to discovery (persisted in SQLite)."""
        if not self.is_authorized(update):
            return

        args = context.args or []
        if not args:
            await update.message.reply_text(
                "Usage: <code>/add_channel @handle</code> or <code>/add_channel https://t.me/handle</code>",
                parse_mode=ParseMode.HTML,
            )
            return

        import json
        from discovery.company_launch.telegram_channels import (
            get_active_telegram_channels,
            normalize_channel_handle,
            validate_public_channel,
        )

        handle = normalize_channel_handle(args[0])
        if not handle:
            await update.message.reply_text(
                "⚠️ Invalid or private channel link. Private invite links (<code>t.me/+...</code>) cannot be scraped; "
                "for private channels, forward or paste posts directly to this chat.",
                parse_mode=ParseMode.HTML,
            )
            return

        connector = self.discovery_manager.connectors.get("telegram_channels")
        fallback = getattr(connector, "_fallback_channels", None)
        channels = get_active_telegram_channels(fallback)
        if any(c.lower() == handle.lower() for c in channels):
            await update.message.reply_text(
                f"ℹ️ <code>@{html.escape(handle)}</code> is already in your Telegram discovery list.",
                parse_mode=ParseMode.HTML,
            )
            return

        ok, post_count, reason = await validate_public_channel(handle)
        if not ok:
            await update.message.reply_text(
                f"⚠️ Could not verify public channel <code>@{html.escape(handle)}</code>: {html.escape(reason)}",
                parse_mode=ParseMode.HTML,
            )
            return

        channels.append(handle)
        set_app_setting("telegram_channels", json.dumps(channels))
        await update.message.reply_text(
            f"✅ Added <code>@{html.escape(handle)}</code> ({post_count} recent posts visible).\n"
            f"Run <code>/discover telegram_channels</code> to scan now!",
            parse_mode=ParseMode.HTML,
        )

    async def cmd_remove_channel(self, update: Update, context: ContextTypes.DEFAULT_TYPE) -> None:
        """Remove a Telegram channel from discovery."""
        if not self.is_authorized(update):
            return

        args = context.args or []
        if not args:
            await update.message.reply_text("Usage: <code>/remove_channel handle</code>", parse_mode=ParseMode.HTML)
            return

        import json
        from discovery.company_launch.telegram_channels import (
            get_active_telegram_channels,
            normalize_channel_handle,
        )

        handle = normalize_channel_handle(args[0]) or args[0].strip().lstrip("@")
        connector = self.discovery_manager.connectors.get("telegram_channels")
        fallback = getattr(connector, "_fallback_channels", None)
        channels = get_active_telegram_channels(fallback)
        remaining = [c for c in channels if c.lower() != handle.lower()]
        if len(remaining) == len(channels):
            await update.message.reply_text(
                f"ℹ️ <code>@{html.escape(handle)}</code> was not in your channel list.",
                parse_mode=ParseMode.HTML,
            )
            return

        set_app_setting("telegram_channels", json.dumps(remaining))
        await update.message.reply_text(
            f"🗑️ Removed <code>@{html.escape(handle)}</code>. Active channels: <b>{len(remaining)}</b>.",
            parse_mode=ParseMode.HTML,
        )

    async def cmd_channel(self, update: Update, context: ContextTypes.DEFAULT_TYPE) -> None:
        """Unified /channel <list|add|remove> [handle] helper."""
        if not self.is_authorized(update):
            return
        args = context.args or []
        if not args or args[0].lower() == "list":
            await self.cmd_channels(update, context)
            return
        sub = args[0].lower()
        context.args = args[1:]
        if sub == "add":
            await self.cmd_add_channel(update, context)
        elif sub in ("remove", "rm", "del", "delete"):
            await self.cmd_remove_channel(update, context)
        else:
            # Allow shorthand: /channel @handle
            context.args = args
            await self.cmd_add_channel(update, context)

    async def cmd_add(self, update: Update, context: ContextTypes.DEFAULT_TYPE) -> None:
        """Handle /add <pasted hiring post> command."""
        if not self.is_authorized(update):
            return

        raw_text = (update.message.text or "").partition(" ")[2].strip()
        if not raw_text and update.message.reply_to_message:
            raw_text = (update.message.reply_to_message.text or update.message.reply_to_message.caption or "").strip()
        if not raw_text:
            await update.message.reply_text(
                "Paste or forward any WhatsApp/LinkedIn hiring post directly here, or run:\n"
                "<code>/add Saraswati AI is hiring Engineering Interns - mail tech@mysaraswati.in</code>",
                parse_mode=ParseMode.HTML,
            )
            return
        await self._ingest_shared_post(update, context, raw_text)

    async def handle_photo_message(self, update: Update, context: ContextTypes.DEFAULT_TYPE) -> None:
        """Handle forwarded hiring flyers/screenshots (with or without captions)."""
        if not update.message or not update.message.photo or not self.is_authorized(update):
            return

        from pipeline.ingest import extract_text_from_image_bytes

        caption = (update.message.caption or "").strip()
        raw_text = caption
        if len(caption) < 40:
            try:
                tg_file = await update.message.photo[-1].get_file()
                img_bytes = bytes(await tg_file.download_as_bytearray())
                raw_text = await extract_text_from_image_bytes(img_bytes, caption=caption)
            except Exception as e:
                logger.warning(f"Photo download/OCR failed: {e}")

        if not raw_text or len(raw_text.strip()) < 15:
            await update.message.reply_text("⚠️ Could not read text from that image. Please paste the post text or caption.")
            return
        await self._ingest_shared_post(update, context, raw_text)

    # ==========================================================================
    # 💬 TEXT MESSAGE LISTENER (DRAFT EDITS, EMAIL INPUT, & SHARED POSTS)
    # ==========================================================================

    async def handle_text_message(self, update: Update, context: ContextTypes.DEFAULT_TYPE) -> None:
        """Handle draft edits, manual email input, and directly pasted/forwarded hiring posts."""
        if not update.message or not update.message.text or not self.is_authorized(update):
            return

        chat_id = str(update.effective_chat.id)
        session = self.user_sessions.get(chat_id)
        if not session:
            from pipeline.ingest import looks_like_job_post

            if looks_like_job_post(update.message.text):
                await self._ingest_shared_post(update, context, update.message.text.strip())
            else:
                await update.message.reply_text(
                    "💡 Paste/forward a hiring post (or flyer screenshot) to draft outreach, or send /help for commands."
                )
            return

        text = update.message.text.strip()
        opp_id = session.get("opp_id")
        mode = session.get("mode")

        if mode == "awaiting_draft_edit":
            del self.user_sessions[chat_id]
            # Fetch draft ID for this opportunity and update
            with get_db_connection() as conn:
                cursor = conn.cursor()
                cursor.execute(
                    "SELECT id FROM outreach_drafts WHERE opportunity_id = ? ORDER BY id DESC LIMIT 1",
                    (opp_id,),
                )
                row = cursor.fetchone()
                if row:
                    update_draft_body(row["id"], body=text, status="edited", notes="Edited via Telegram")

            from db.database import get_opportunity_card_payload
            card_payload = get_opportunity_card_payload(opp_id)

            if card_payload:
                card_payload["draft_body"] = text
                await self._send_opportunity_card(update.effective_chat.id, card_payload, context)
            else:
                from telegram import InlineKeyboardButton, InlineKeyboardMarkup
                buttons = [
                    [
                        InlineKeyboardButton("✅ Approve & Send", callback_data=f"approve_{opp_id}"),
                        InlineKeyboardButton("✏️ Edit Draft", callback_data=f"edit_{opp_id}"),
                    ],
                    [
                        InlineKeyboardButton("❌ Reject", callback_data=f"reject_{opp_id}"),
                    ],
                ]
                await update.message.reply_text(
                    f"✅ <b>Draft updated for Opp #{opp_id}!</b>\n\n"
                    f"<b>Updated Email Text:</b>\n────────────────\n{html.escape(text)}\n────────────────\n\n"
                    f"Tap <b>Approve & Send</b> to dispatch.",
                    reply_markup=InlineKeyboardMarkup(buttons),
                    parse_mode=ParseMode.HTML,
                )

        elif mode == "awaiting_email_input":
            del self.user_sessions[chat_id]
            # Validate basic email syntax
            if not re.match(r"[^@]+@[^@]+\.[^@]+", text):
                await update.message.reply_text("⚠️ Invalid email format. Please try again.")
                return

            with get_db_connection() as conn:
                cursor = conn.cursor()
                cursor.execute(
                    """
                    SELECT c.id FROM contacts c
                    JOIN opportunities o ON c.company_id = o.company_id
                    WHERE o.id = ? LIMIT 1
                    """,
                    (opp_id,),
                )
                row = cursor.fetchone()
                if row:
                    update_contact_email(row["id"], email=text, confidence="verified")

            from db.database import get_opportunity_card_payload
            card_payload = get_opportunity_card_payload(opp_id)

            if card_payload:
                card_payload["contact_email"] = text
                card_payload["email_confidence"] = "verified"
                await self._send_opportunity_card(update.effective_chat.id, card_payload, context)
            else:
                from telegram import InlineKeyboardButton, InlineKeyboardMarkup
                buttons = [
                    [
                        InlineKeyboardButton("✅ Approve & Send", callback_data=f"approve_{opp_id}"),
                        InlineKeyboardButton("✏️ Edit Draft", callback_data=f"edit_{opp_id}"),
                    ],
                    [
                        InlineKeyboardButton("❌ Reject", callback_data=f"reject_{opp_id}"),
                    ],
                ]
                await update.message.reply_text(
                    f"✅ <b>Email saved for Opp #{opp_id}:</b> <code>{html.escape(text)}</code>\n\n"
                    f"Tap <b>Approve & Send</b> to dispatch.",
                    reply_markup=InlineKeyboardMarkup(buttons),
                    parse_mode=ParseMode.HTML,
                )

    # ==========================================================================
    # 🚀 BOT INITIALIZATION & POLLING
    # ==========================================================================

    def build_application(self) -> Application:
        """Construct and configure the python-telegram-bot application."""
        if not self.token:
            raise ValueError("TELEGRAM_BOT_TOKEN is not configured in .env")

        app = ApplicationBuilder().token(self.token).build()

        # Add Command Handlers
        app.add_handler(CommandHandler("start", self.cmd_start))
        app.add_handler(CommandHandler("help", self.cmd_start))
        app.add_handler(CommandHandler("stop", self.cmd_pause))
        app.add_handler(CommandHandler("pause", self.cmd_pause))
        app.add_handler(CommandHandler("cooldown", self.cmd_cooldown))
        app.add_handler(CommandHandler("resume", self.cmd_resume))
        app.add_handler(CommandHandler("unpause", self.cmd_resume))
        app.add_handler(CommandHandler("start_bot", self.cmd_resume))
        app.add_handler(CommandHandler("resume_bot", self.cmd_resume))
        app.add_handler(CommandHandler("review", self.cmd_review))
        app.add_handler(CommandHandler("sent_today", self.cmd_sent_today))
        app.add_handler(CommandHandler("senttoday", self.cmd_sent_today))
        app.add_handler(CommandHandler("clear", self.cmd_clear))
        app.add_handler(CommandHandler("purge", self.cmd_clear))
        app.add_handler(CommandHandler("sources", self.cmd_sources))
        app.add_handler(CommandHandler("status", self.cmd_status))
        app.add_handler(CommandHandler("profile", self.cmd_profile))
        app.add_handler(CommandHandler("add", self.cmd_add))
        app.add_handler(CommandHandler("channels", self.cmd_channels))
        app.add_handler(CommandHandler("list_channels", self.cmd_channels))
        app.add_handler(CommandHandler("add_channel", self.cmd_add_channel))
        app.add_handler(CommandHandler("remove_channel", self.cmd_remove_channel))
        app.add_handler(CommandHandler("channel", self.cmd_channel))
        app.add_handler(CommandHandler("discover", self.cmd_discover))
        app.add_handler(CommandHandler("logs", self.cmd_logs))
        app.add_handler(CommandHandler("set", self.cmd_set))
        app.add_handler(CommandHandler("dry_run", self.cmd_dry_run))

        # Add Callback Query & Message Handlers
        app.add_handler(CallbackQueryHandler(self.handle_callback_query))
        app.add_handler(MessageHandler(filters.PHOTO, self.handle_photo_message))
        app.add_handler(MessageHandler(filters.TEXT & ~filters.COMMAND, self.handle_text_message))

        self.app = app
        return app
