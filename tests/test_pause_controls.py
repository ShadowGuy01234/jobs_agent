"""Tests for Telegram bot pause, timed cooldown, indefinite stop, and resume controls."""

import asyncio
from datetime import datetime, timedelta
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import AsyncMock, MagicMock

import pytest

from bot.telegram_bot import TelegramBotController, parse_duration_seconds
from config import settings
from db.database import (
    count_sends_today,
    format_duration_human,
    get_bot_pause_state,
    get_or_create_company,
    init_db,
    is_bot_paused,
    save_draft,
    save_evaluation,
    save_opportunity,
    save_or_update_contact,
    set_bot_paused,
    update_opportunity_status,
)
from discovery.manager import DiscoveryManager
from pipeline.nodes.send_outreach import execute_outreach_send
from pipeline.state import OpportunityPipelineState
from scheduler import OutreachScheduler


def _make_update(chat_id: int = 998877, args: list[str] | None = None):
    u = MagicMock()
    u.effective_chat.id = chat_id
    u.effective_user.username = "testuser"
    u.message.reply_text = AsyncMock()
    ctx = MagicMock()
    ctx.args = list(args or [])
    return u, ctx


def test_parse_duration_seconds_and_format():
    assert parse_duration_seconds("30m") == 1800
    assert parse_duration_seconds("2h") == 7200
    assert parse_duration_seconds("1.5h") == 5400
    assert parse_duration_seconds("1h 30m") == 5400
    assert parse_duration_seconds("3d") == 3 * 86400
    assert parse_duration_seconds("1w") == 7 * 86400
    assert parse_duration_seconds("45s") == 45

    assert parse_duration_seconds("") is None
    assert parse_duration_seconds("0m") is None
    assert parse_duration_seconds("2") is None
    assert parse_duration_seconds("2h foo") is None

    assert format_duration_human(5400) == "1h 30m"
    assert format_duration_human(86400) == "1d"
    assert format_duration_human(45) == "45s"


def test_pause_state_indefinite_and_timed_expiry(tmp_path: Path):
    db_path = tmp_path / "pause_state.db"
    init_db(db_path)

    # Initially active
    state = get_bot_pause_state(db_path=db_path)
    assert state["paused"] is False
    assert state["mode"] == "active"

    # Indefinite pause
    t0 = datetime(2026, 12, 18, 10, 0, 0)
    state = set_bot_paused(True, db_path=db_path, now=t0)
    assert state["paused"] is True
    assert state["mode"] == "indefinite"
    assert state["pause_until"] is None
    assert is_bot_paused(db_path=db_path, now=t0 + timedelta(days=30)) is True

    # Resume clears pause
    resumed = set_bot_paused(False, db_path=db_path, now=t0)
    assert resumed["paused"] is False
    assert is_bot_paused(db_path=db_path, now=t0) is False

    # Timed cooldown (2 hours)
    timed = set_bot_paused(True, duration_seconds=7200, db_path=db_path, now=t0)
    assert timed["paused"] is True
    assert timed["mode"] == "timed"
    assert timed["remaining_seconds"] == 7200

    # Still paused 1h later
    mid = get_bot_pause_state(db_path=db_path, now=t0 + timedelta(hours=1))
    assert mid["paused"] is True
    assert mid["remaining_seconds"] == 3600

    # Auto-clears once 2h elapses
    expired = get_bot_pause_state(db_path=db_path, now=t0 + timedelta(hours=2, seconds=1))
    assert expired["paused"] is False
    assert expired["auto_resumed"] is True

    # Subsequent check is active without re-firing auto_resumed
    after = get_bot_pause_state(db_path=db_path, now=t0 + timedelta(hours=2, seconds=5))
    assert after["paused"] is False
    assert after["auto_resumed"] is False


@pytest.mark.asyncio
async def test_scheduler_and_discovery_and_send_blocked_while_paused(tmp_path: Path, monkeypatch):
    db_path = tmp_path / "paused_guard.db"
    init_db(db_path)

    monkeypatch.setattr(settings, "DATABASE_PATH", db_path)
    monkeypatch.setattr(settings, "DRY_RUN", True)
    monkeypatch.setattr(settings, "AUTO_SEND_ENABLED", True)
    monkeypatch.setattr(settings, "TELEGRAM_CHAT_ID", "998877")

    # Seed an eligible queued opportunity
    cid = get_or_create_company(domain="pauseco.ai", name="PauseCo", source="yc", db_path=db_path)
    oid = save_opportunity(
        company_id=cid,
        type_="founder_reachout",
        title="Founding Eng",
        url="https://pauseco.ai/jobs/1",
        db_path=db_path,
    )
    save_evaluation(oid, 92, "PROCEED", "Great fit", ["AI"], [], "Hook", db_path=db_path)
    save_or_update_contact(cid, "Alex", email="alex@pauseco.ai", email_confidence="verified", db_path=db_path)
    save_draft(oid, None, subject="Hello", body="Draft", db_path=db_path)
    update_opportunity_status(oid, "pending_approval", db_path=db_path)

    set_bot_paused(True, db_path=db_path)

    # 1. DiscoveryManager refuses to run connectors while paused
    mgr = DiscoveryManager(db_path=db_path)
    mgr.run_connector = AsyncMock(return_value=[])
    new_ids = await mgr.run_discovery_sweep(sources=["yc"])
    assert new_ids == []
    mgr.run_connector.assert_not_called()

    # 2. OutreachScheduler skips discovery (and keeps source index) and skips auto-send
    bot_app = SimpleNamespace(bot=SimpleNamespace(send_message=AsyncMock()))
    sched = OutreachScheduler(bot_app=bot_app)
    sched.orchestrator.db_path = db_path
    sched.discovery_manager.run_discovery_sweep = AsyncMock(return_value=[])

    await sched.run_scheduled_discovery()
    sched.discovery_manager.run_discovery_sweep.assert_not_called()
    assert sched.current_source_index == 0

    send_res = await sched.run_daily_auto_send()
    assert send_res["skipped"] == "paused"
    assert send_res["sent"] == 0
    assert count_sends_today(include_dry_run=True, db_path=db_path) == 0

    # 3. Direct execute_outreach_send refuses to send while paused
    state = OpportunityPipelineState(
        opportunity_id=oid,
        company_id=cid,
        thread_id=f"opp_thread_{oid}",
        db_path=str(db_path),
        opportunity_title="Founding Eng",
        opportunity_type="founder_reachout",
        opportunity_url="https://pauseco.ai/jobs/1",
        company_name="PauseCo",
        contact_email="alex@pauseco.ai",
        draft_subject="Hello",
        draft_body="Draft",
    )
    out = await execute_outreach_send(state)
    assert out.is_sent is False
    assert "paused" in (out.error_message or "").lower()
    assert count_sends_today(include_dry_run=True, db_path=db_path) == 0


@pytest.mark.asyncio
async def test_scheduler_notifies_when_timed_cooldown_expires(tmp_path: Path, monkeypatch):
    db_path = tmp_path / "expiry_notify.db"
    init_db(db_path)
    monkeypatch.setattr(settings, "DATABASE_PATH", db_path)
    monkeypatch.setattr(settings, "TELEGRAM_CHAT_ID", "998877")

    # Set a cooldown that already expired 5 seconds ago
    past_until = datetime.now() - timedelta(seconds=5)
    set_bot_paused(True, pause_until=past_until, db_path=db_path)

    bot_app = SimpleNamespace(bot=SimpleNamespace(send_message=AsyncMock()))
    sched = OutreachScheduler(bot_app=bot_app)
    sched.orchestrator.db_path = db_path

    await sched.check_pause_expiry()
    assert is_bot_paused(db_path=db_path) is False
    bot_app.bot.send_message.assert_awaited_once()
    assert "Automatically Resumed" in bot_app.bot.send_message.await_args.kwargs["text"]


@pytest.mark.asyncio
async def test_telegram_commands_stop_pause_cooldown_resume_and_guards(tmp_path: Path, monkeypatch):
    db_path = tmp_path / "tg_pause.db"
    init_db(db_path)
    monkeypatch.setattr(settings, "DATABASE_PATH", db_path)

    bot = TelegramBotController(token="123456:dummy", authorized_chat_id="998877")
    bot.discovery_manager.run_discovery_sweep = AsyncMock(return_value=[])

    # 1. /stop -> indefinite pause
    u, ctx = _make_update()
    await bot.cmd_pause(u, ctx)
    assert is_bot_paused() is True
    assert get_bot_pause_state()["mode"] == "indefinite"
    msg = u.message.reply_text.await_args.args[0]
    assert "Stopped Indefinitely" in msg

    # 2. /discover is blocked while paused
    u, ctx = _make_update(args=["yc"])
    await bot.cmd_discover(u, ctx)
    bot.discovery_manager.run_discovery_sweep.assert_not_called()
    assert "stopped indefinitely" in u.message.reply_text.await_args.args[0].lower()

    # 3. Approve button callback is blocked while paused (without stripping buttons)
    query = MagicMock()
    query.edit_message_reply_markup = AsyncMock()
    query.edit_message_text = AsyncMock()
    query.message.reply_text = AsyncMock()
    resume_mock = AsyncMock()
    monkeypatch.setattr(bot.orchestrator, "resume_opportunity", resume_mock)
    await bot._route_callback_query(query, "approve_42", "998877")
    resume_mock.assert_not_called()
    query.edit_message_reply_markup.assert_not_called()
    assert "disabled until you send" in query.message.reply_text.await_args.args[0].lower()

    # 4. /resume -> unpauses
    u, ctx = _make_update()
    await bot.cmd_resume(u, ctx)
    assert is_bot_paused() is False
    assert "Bot Resumed" in u.message.reply_text.await_args.args[0]

    # 5. /pause 2h -> timed cooldown
    u, ctx = _make_update(args=["2h"])
    await bot.cmd_pause(u, ctx)
    state = get_bot_pause_state()
    assert state["paused"] is True
    assert state["mode"] == "timed"
    assert 7100 <= state["remaining_seconds"] <= 7200
    assert "Cooldown Timer" in u.message.reply_text.await_args.args[0]

    # 6. Inline button bot_resume -> resumes
    await bot._route_callback_query(query, "bot_resume", "998877")
    assert is_bot_paused() is False
    assert "Bot Resumed" in query.edit_message_text.await_args.args[0]

    # 7. Inline button bot_pause_3600 -> 1h cooldown, then bot_pause_indef -> indefinite
    await bot._route_callback_query(query, "bot_pause_3600", "998877")
    assert get_bot_pause_state()["mode"] == "timed"
    await bot._route_callback_query(query, "bot_pause_indef", "998877")
    assert get_bot_pause_state()["mode"] == "indefinite"

    # 8. Invalid duration gives helpful error and keeps state intact
    u, ctx = _make_update(args=["abc"])
    await bot.cmd_pause(u, ctx)
    assert "Invalid cooldown duration" in u.message.reply_text.await_args.args[0]

    # 9. /status shows pause state
    u, ctx = _make_update()
    await bot.cmd_status(u, ctx)
    assert "Stopped indefinitely" in u.message.reply_text.await_args.args[0]

    # 10. /cooldown without args shows current pause panel
    u, ctx = _make_update()
    await bot.cmd_cooldown(u, ctx)
    assert "Stopped Indefinitely" in u.message.reply_text.await_args.args[0]
