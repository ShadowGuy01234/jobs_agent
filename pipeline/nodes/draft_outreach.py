"""Personalized outreach drafting node powered by the Remote Job Message Blueprint.

Implements the 3-Layer Cold Outreach Architecture (by bhipakshi):
- Layer 1: Proof of Attention (Builds trust through specific craft/product recognition)
- Layer 2: Narrative Alignment (Builds fit via a concise converging career thread)
- Layer 3: The Anti-Ask (Builds curiosity with a low-stakes, pressure-free chat)

The Layer 3 scheduling ask is date-aware: the two days offered are computed from the current
date (pipeline/timeslots.py) rather than hardcoded, so drafts never propose a day that has
already passed or repeat the same pair on every send.
"""

import logging
from typing import Optional

from profile.models import UserProfile
from profile.parser import load_user_profile
from pipeline.llm import LLMClient
from pipeline.nodes.site_research import fetch_site_research
from pipeline.timeslots import next_business_days, today_context
from pipeline.schemas import (
    ContactInfoResult,
    EnrichedCompanyData,
    FitEvaluationResult,
    OutreachDraftResult,
)

logger = logging.getLogger(__name__)

COPYWRITER_SYSTEM_PROMPT = (
    "You are an elite cold-outreach copywriter who writes short, specific, peer-to-peer emails "
    "from engineers to startup founders. You write like a curious human, never like a recruiter "
    "or an applicant. Always return strictly valid JSON conforming exactly to the requested JSON "
    "schema. Do not include any conversational preamble or markdown code fence; output raw JSON."
)


def _scheduling_ask(style) -> tuple[str, str]:
    """Build the date-aware scheduling sentence and a matching anti-repetition guard."""
    days = next_business_days(tz=style.timezone)
    day_phrase = " or ".join(days)
    ask = (
        f"{day_phrase}, {style.meeting_window} {style.timezone_label}"
        if style.meeting_window
        else day_phrase
    )
    return ask, day_phrase


async def draft_personalized_outreach(
    company_data: EnrichedCompanyData,
    fit_eval: FitEvaluationResult,
    contact_info: ContactInfoResult,
    opportunity_type: str = "founder_reachout",
    opportunity_title: Optional[str] = None,
    raw_content: Optional[str] = None,
    is_follow_up: bool = False,
    original_subject: Optional[str] = None,
    profile: Optional[UserProfile] = None,
    llm_client: Optional[LLMClient] = None,
) -> OutreachDraftResult:
    """Generate high-converting personalized cold outreach using the 3-Layer Blueprint."""
    user_profile = profile or load_user_profile()
    client = llm_client or LLMClient()
    cand = user_profile.candidate
    style = cand.writing_style

    first_name = contact_info.name.split()[0] if contact_info.name and contact_info.name != "Founding Team" else "there"
    ask, day_phrase = _scheduling_ask(style)
    is_hiring_intent = opportunity_type == "job_posting" or bool(company_data.hiring_signal_verified)

    # Ensure we actually read the target's website/blog/docs before drafting if domain is known
    if company_data.domain and not company_data.site_context:
        site_info = await fetch_site_research(
            domain=company_data.domain,
            opportunity_type=opportunity_type,
            raw_content=raw_content,
        )
        company_data.site_context = site_info.site_context
        company_data.pages_read = site_info.pages_read
        if site_info.hiring_signal_verified:
            company_data.hiring_signal_verified = True
            company_data.hiring_evidence = site_info.hiring_evidence
            is_hiring_intent = True

    # 1. Handle Follow-Up Bump
    if is_follow_up:
        subject = f"Re: {original_subject or f'Quick note on {company_data.name}'}"
        sig_parts = [f"{cand.full_name} | {cand.github or cand.portfolio_url}"]
        if is_hiring_intent and cand.resume_url:
            sig_parts.append(f"Resume: {cand.resume_url}")
        body = (
            f"Hi {first_name},\n\n"
            f"Just bumping this in case it got buried in your inbox. "
            f"Still following your work on {company_data.name} and would love to grab a quick "
            f"{style.meeting_minutes} min chat if you're open to it — happy to work around your timezone ({ask} works on my end).\n\n"
            f"Best,\n"
            + "\n".join(sig_parts)
        )
        return OutreachDraftResult(
            subject=subject,
            body=body,
            personalization_hook="2-sentence follow-up bump",
            word_count=len(body.split()),
        )

    # 2. Build Grounded Blueprint Prompt
    achievements = "\n".join(f"- {a}" for a in cand.key_achievements) or "- Scaling high-performance software systems"
    profile_anti_patterns = "\n".join(f"- {p}" for p in style.anti_patterns)
    role_context = f"Role They Posted: {opportunity_title}" if opportunity_title else ""
    if raw_content:
        role_context += f"\nRole / Post Details (excerpt): {raw_content[:800]}"
    site_context_block = (
        f"\nACTUAL WEBSITE / BLOG / DOCS CONTENT READ ({len(company_data.pages_read)} pages):\n{company_data.site_context[:3000]}"
        if company_data.site_context
        else "\nACTUAL WEBSITE / BLOG / DOCS CONTENT READ: None fetched — stick strictly to verified facts in the post/job description above; NEVER invent questions about undocumented architecture."
    )

    if is_hiring_intent:
        intent_instructions = f"""
3. OUTREACH INTENT (ACTIVE HIRING / OPEN ROLE):
   - They have an open role or active hiring signal ({company_data.hiring_evidence or 'job posting'}).
   - Be direct and respectful: reference the specific role or engineering problem they are hiring for, NOT a fake "openings or not, I'm just curious" line.
   - Include your Resume link in the sign-off.
4. CALL TO ACTION (~25 words):
   - Propose a quick {style.meeting_minutes}-minute intro chat flexible to their timezone (you can offer {ask} or async/another slot that fits their schedule).
5. SIGN-OFF:
   Best,
   {cand.full_name}
   {cand.github or cand.portfolio_url or ''}
   {f'Resume: {cand.resume_url}' if cand.resume_url else ''}"""
    else:
        intent_instructions = f"""
3. OUTREACH INTENT (TECHNICAL PEER NOTE — NO CONFIRMED OPEN ROLE):
   - Do NOT pitch for a job or include any resume link. Keep it strictly a genuine, specific technical note grounded in something concrete from their blog, docs, or repo above.
4. CALL TO ACTION (~25 words):
   - Keep it zero-pressure (e.g. share a brief observation/comparison from your own work on CodeGenome-Edge/SatyaSetu and leave the door open if they'd ever like to compare notes; if proposing a chat, keep it flexible to their timezone).
5. SIGN-OFF:
   Best,
   {cand.full_name}
   {cand.github or cand.portfolio_url or ''}"""

    prompt = f"""
You are an elite cold outreach copywriter writing concise, deeply-researched peer-to-peer emails from an engineer to startup founders or engineering leads.

Draft a hyper-personalized email from the candidate to the target founder/hiring lead.

=========================================
📅 CURRENT DATE CONTEXT
=========================================
Today is {today_context(tz=style.timezone)}.
If you mention specific weekdays, the ONLY days you may offer are: {day_phrase}.
Candidate timezone: {style.timezone_label} (be flexible to the recipient's timezone if they are outside India).

=========================================
👤 CANDIDATE PROFILE
=========================================
Name: {cand.full_name}
Headline: {cand.headline}
Core Skills: {', '.join(cand.core_skills)}
Portfolio / GitHub: {cand.github or cand.portfolio_url or ''}
Resume Link: {cand.resume_url if is_hiring_intent else 'Omitted (non-hiring peer note)'}

Proof-of-Work Achievements (SELECT THE 1-2 MOST RELEVANT to this specific company — do not use all of them, and do not default to the first two):
{achievements}

=========================================
🏢 TARGET RECIPIENT & COMPANY
=========================================
Recipient: {first_name} ({contact_info.title})
Company: {company_data.name}
Domain: {company_data.domain or 'startup'}
Outreach Context: {opportunity_type} (Hiring verified: {is_hiring_intent})
{role_context}
What they build / Product: {company_data.one_liner}
Tech Stack: {', '.join(company_data.tech_stack) if company_data.tech_stack else 'Modern tech'}
Milestone / Context: {company_data.funding_summary or 'Early Stage'}
Personalized Craft Hook: {fit_eval.personalized_hook}
Key Technical Synergy: {fit_eval.key_synergies[0] if fit_eval.key_synergies else 'distributed systems & AI agent workflows'}
{site_context_block}

=========================================
📐 MESSAGE STRUCTURE
=========================================
1. SUBJECT LINE:
   - Format: "Quick note on [specific work/role/article of theirs]"
   - Keep it concrete and grounded in their actual work or role.

2. LAYER 1 — PROOF OF REAL READING (~35 words):
   - Reference ONE specific technical detail, architectural choice, blog/docs takeaway, or role requirement you actually observed in the text above.
   - CRITICAL GROUNDING RULE: NEVER ask "how do you do X?" if X is already explained in their website/blog/docs above. Asking a founder something they already published on their blog immediately reads as automated AI slop.

3. LAYER 2 — NARRATIVE ALIGNMENT (~45 words):
   - Connect what you are building/shipped (1-2 concrete proofs with metrics) directly to their engineering problem or role.
{intent_instructions}

=========================================
🚫 CRITICAL ANTI-PATTERNS (DO NOT DO)
=========================================
- Total body length MUST be at most {style.max_words} words.
- Do NOT name any day of the week other than: {day_phrase}. Never write "Tuesday or Thursday" out of habit.
- Do NOT invent a calendar date, a specific clock time, or force IST-only hours onto non-India recipients.
- Never use generic openers like "I hope this email finds you well" or "I am writing to apply for...".
- Never pretend "openings or not, I'm just curious" while pitching yourself for a job or attaching a resume.
- No bullet points. Use clean, human paragraphs.
- Tone: {style.tone}. Confident, curious peer; respectful of their time.
{profile_anti_patterns}
"""

    result = await client.generate_structured(
        prompt=prompt,
        response_schema=OutreachDraftResult,
        use_smart=True,
        system_prompt=COPYWRITER_SYSTEM_PROMPT,
    )
    if is_hiring_intent and cand.resume_url and cand.resume_url not in result.body:
        result.body = f"{result.body.rstrip()}\nResume: {cand.resume_url}"
        result.word_count = len(result.body.split())
    elif not is_hiring_intent and cand.resume_url and cand.resume_url in result.body:
        cleaned_lines = [
            line for line in result.body.splitlines()
            if cand.resume_url not in line
        ]
        result.body = "\n".join(cleaned_lines).strip()
        result.word_count = len(result.body.split())
    return result
