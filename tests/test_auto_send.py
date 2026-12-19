"""Tests for autonomous daily outreach sending, ranking, quota, and /sent_today command."""

import asyncio
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import AsyncMock, MagicMock

import pytest

from bot.telegram_bot import TelegramBotController
from config import settings
from db.database import (
    count_sends_today,
    get_auto_send_candidates,
    get_or_create_company,
    get_sent_emails_today,
    init_db,
    record_sent_email,
    save_draft,
    save_evaluation,
    save_opportunity,
    save_or_update_contact,
    update_opportunity_status,
)
from scheduler import OutreachScheduler


def _seed_queued_opportunity(
    db_path: Path,
    *,
    domain: str,
    company_name: str,
    fit_score: int,
    email: str | None,
    email_confidence: str,
    contact_name: str = "Jane Founder",
    decision: str = "PROCEED",
    opp_status: str = "pending_approval",
    opp_type: str = "founder_reachout",
) -> tuple[int, int]:
    """Insert a company, opportunity, evaluation, contact, and draft for testing."""
    cid = get_or_create_company(domain=domain, name=company_name, source="yc", db_path=db_path)
    opp_id = save_opportunity(
        company_id=cid,
        type_=opp_type,
        title=f"Founding Engineer at {company_name}",
        url=f"https://{domain}/jobs/{fit_score}-{company_name}",
        db_path=db_path,
    )
    save_evaluation(
        opportunity_id=opp_id,
        fit_score=fit_score,
        decision=decision,
        summary_reasoning="Strong fit",
        key_synergies=["AI"],
        potential_risks=[],
        personalized_hook="Cool product",
        db_path=db_path,
    )
    save_or_update_contact(
        company_id=cid,
        name=contact_name,
        title="CEO",
        email=email,
        email_confidence=email_confidence,
        db_path=db_path,
    )
    save_draft(
        opportunity_id=opp_id,
        contact_id=None,
        subject=f"Quick note on {company_name}",
        body="Hi, love what you are building.",
        db_path=db_path,
    )
    update_opportunity_status(opp_id, opp_status, db_path=db_path)
    return cid, opp_id


def test_auto_send_candidates_prioritize_verified_then_fill_quota(tmp_path: Path):
    """Verified emails always rank before unverified guesses; remaining slots fill by highest score."""
    db_path = tmp_path / "test.db"
    init_db(db_path)

    # 2 verified leads (scores 82 and 90)
    _seed_queued_opportunity(
        db_path, domain="ver1.io", company_name="VerOne", fit_score=82,
        email="ceo@ver1.io", email_confidence="verified",
    )
    _seed_queued_opportunity(
        db_path, domain="ver2.io", company_name="VerTwo", fit_score=90,
        email="ceo@ver2.io", email_confidence="verified",
    )
    # 4 low_confidence leads (one with score 99, higher than verified, should still rank after verified)
    _seed_queued_opportunity(
        db_path, domain="guess1.io", company_name="GuessTop", fit_score=99,
        email="founder@guess1.io", email_confidence="low_confidence",
    )
    _seed_queued_opportunity(
        db_path, domain="guess2.io", company_name="GuessMid", fit_score=88,
        email="founder@guess2.io", email_confidence="low_confidence",
    )
    _seed_queued_opportunity(
        db_path, domain="guess3.io", company_name="GuessLow", fit_score=78,
        email="founder@guess3.io", email_confidence="low_confidence",
    )
    _seed_queued_opportunity(
        db_path, domain="guess4.io", company_name="GuessExtra", fit_score=76,
        email="founder@guess4.io", email_confidence="low_confidence",
    )
    # Missing email -> must be excluded
    _seed_queued_opportunity(
        db_path, domain="noemail.io", company_name="NoEmail", fit_score=95,
        email=None, email_confidence="missing",
    )

    candidates = get_auto_send_candidates(limit=5, min_score=75, db_path=db_path)
    names = [c["company_name"] for c in candidates]
    assert len(candidates) == 5
    # Verified first (90, 82), then low_confidence highest-scored (99, 88, 78)
    assert names == ["VerTwo", "VerOne", "GuessTop", "GuessMid", "GuessLow"]


def test_auto_send_respects_company_cooldown_and_dedup(tmp_path: Path):
    """Companies contacted recently or duplicated in queue are not selected twice."""
    db_path = tmp_path / "test.db"
    init_db(db_path)

    cid1, opp1 = _seed_queued_opportunity(
        db_path, domain="co1.io", company_name="CoOne", fit_score=91,
        email="a@co1.io", email_confidence="verified",
    )
    # Mark CoOne as already sent today
    record_sent_email(
        opportunity_id=opp1, draft_id=None, contact_id=None,
        recipient_email="a@co1.io", subject="Hi", body="Body", db_path=db_path,
    )
    # Second role at same company CoOne
    opp1_b = save_opportunity(
        company_id=cid1, type_="job_posting", title="ML Eng", url="https://co1.io/ml", db_path=db_path
    )
    save_evaluation(opp1_b, 95, "PROCEED", "Great", [], [], "Hook", db_path=db_path)
    save_draft(opp1_b, None, "Subj", "Body", db_path=db_path)
    update_opportunity_status(opp1_b, "pending_approval", db_path=db_path)

    # Fresh company CoTwo with two roles
    cid2, _ = _seed_queued_opportunity(
        db_path, domain="co2.io", company_name="CoTwo", fit_score=85,
        email="b@co2.io", email_confidence="verified",
    )
    opp2_b = save_opportunity(
        company_id=cid2, type_="job_posting", title="Backend Eng", url="https://co2.io/be", db_path=db_path
    )
    save_evaluation(opp2_b, 89, "PROCEED", "Great", [], [], "Hook", db_path=db_path)
    save_draft(opp2_b, None, "Subj 2", "Body 2", db_path=db_path)
    update_opportunity_status(opp2_b, "pending_approval", db_path=db_path)

    candidates = get_auto_send_candidates(limit=5, min_score=75, db_path=db_path)
    assert len(candidates) == 1
    assert candidates[0]["company_name"] == "CoTwo"
    assert candidates[0]["fit_score"] == 89


def test_scheduler_run_daily_auto_send_sends_max_5_and_notifies(tmp_path: Path, monkeypatch):
    """run_daily_auto_send defaults to verified job_posting leads only; legacy mode fills quota."""
    db_path = tmp_path / "test.db"
    init_db(db_path)

    monkeypatch.setattr(settings, "DRY_RUN", True)
    monkeypatch.setattr(settings, "AUTO_SEND_ENABLED", True)
    monkeypatch.setattr(settings, "AUTO_SEND_MAX_PER_DAY", 5)
    monkeypatch.setattr(settings, "AUTO_SEND_REQUIRE_VERIFIED_EMAIL", True)
    monkeypatch.setattr(settings, "AUTO_SEND_JOB_POSTINGS_ONLY", True)
    monkeypatch.setattr(settings, "MIN_FIT_SCORE", 75)
    monkeypatch.setattr(settings, "TELEGRAM_CHAT_ID", "12345")

    for i in range(3):
        _seed_queued_opportunity(
            db_path, domain=f"v{i}.io", company_name=f"VerifiedCo{i}", fit_score=80 + i,
            email=f"ceo@v{i}.io", email_confidence="verified", opp_type="job_posting",
        )
    # Cold founder_reachout and low_confidence guesses must be excluded under safe defaults
    _seed_queued_opportunity(
        db_path, domain="cold.io", company_name="ColdFounder", fit_score=98,
        email="ceo@cold.io", email_confidence="verified", opp_type="founder_reachout",
    )
    _seed_queued_opportunity(
        db_path, domain="guess.io", company_name="GuessedJob", fit_score=95,
        email="jobs@guess.io", email_confidence="low_confidence", opp_type="job_posting",
    )

    bot_app = SimpleNamespace(bot=SimpleNamespace(send_message=AsyncMock()))
    sched = OutreachScheduler(bot_app=bot_app)
    sched.orchestrator.db_path = db_path
    sched.orchestrator.checkpoint_db_path = tmp_path / "test_checkpoints.db"

    result = asyncio.run(sched.run_daily_auto_send())
    assert result["sent"] == 3
    assert result["failed"] == 0
    assert count_sends_today(include_dry_run=True, db_path=db_path) == 3

    sent_today = get_sent_emails_today(db_path=db_path)
    sent_companies = {row["company_name"] for row in sent_today}
    assert {"VerifiedCo0", "VerifiedCo1", "VerifiedCo2"} == sent_companies

    # Opting into non-job-postings and unverified queue-fill can still fill remaining 2 slots up to 5
    monkeypatch.setattr(settings, "AUTO_SEND_REQUIRE_VERIFIED_EMAIL", False)
    monkeypatch.setattr(settings, "AUTO_SEND_JOB_POSTINGS_ONLY", False)
    second = asyncio.run(sched.run_daily_auto_send())
    assert second["sent"] == 2
    assert count_sends_today(include_dry_run=True, db_path=db_path) == 5

    # Third run on same day must not exceed daily quota of 5
    third = asyncio.run(sched.run_daily_auto_send())
    assert third["sent"] == 0
    assert third.get("skipped") == "quota_reached"


def test_cmd_sent_today_lists_sent_emails(tmp_path: Path, monkeypatch):
    """/sent_today command renders today's sent emails from sent_history."""
    db_path = tmp_path / "test.db"
    init_db(db_path)

    _, opp_id = _seed_queued_opportunity(
        db_path, domain="acme.ai", company_name="AcmeAI", fit_score=92,
        email="founder@acme.ai", email_confidence="verified",
    )
    record_sent_email(
        opportunity_id=opp_id, draft_id=None, contact_id=None,
        recipient_email="founder@acme.ai", subject="Quick note on AcmeAI",
        body="Hello!", notes="Sent via Gmail SMTP", db_path=db_path,
    )

    monkeypatch.setattr(settings, "DATABASE_PATH", db_path)
    monkeypatch.setattr(settings, "DRY_RUN", False)
    monkeypatch.setattr(settings, "AUTO_SEND_MAX_PER_DAY", 5)

    controller = TelegramBotController(token="fake-token", authorized_chat_id="12345")
    reply_mock = AsyncMock()
    update = MagicMock()
    update.effective_chat.id = 12345
    update.message.reply_text = reply_mock

    asyncio.run(controller.cmd_sent_today(update, MagicMock()))
    reply_mock.assert_awaited_once()
    text = reply_mock.await_args.args[0]
    assert "Emails Sent Today" in text
    assert "AcmeAI" in text
    assert "founder@acme.ai" in text
    assert "Verified" in text
