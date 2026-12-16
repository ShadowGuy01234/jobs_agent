# Herald

[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)
[![Python 3.11+](https://img.shields.io/badge/python-3.11%2B-blue.svg)](pyproject.toml)
[![Tests](https://img.shields.io/badge/tests-pytest-0A9EDC.svg)](tests)

**Herald** is an autonomous, AI-powered job and startup scout with **Telegram as its pocket control center**. It discovers **active engineering openings, early-stage launches, and stealth ventures** (Pre-Seed to Series C across Remote, India, and global hubs), scores each one against your resume, finds founder contacts and verified emails, drafts hyper-personalized outreach, and lets you monitor everything, edit drafts, and send real Gmail SMTP emails right from Telegram.

> **Interactive Showcase:** A zero-backend static frontend and animated pipeline simulation lives in [`frontend/`](frontend/README.md) so portfolio visitors can see Herald run end-to-end without deploying the Python backend.

This started as a personal job-search tool and is shared here as a working reference / portfolio project. Fork it, point it at your own profile, and run your own search. It's not a maintained product — issues and PRs are welcome, but there's no support guarantee.

---

## Contents

- [Features](#features)
- [Architecture](#architecture)
- [Getting Started](#getting-started)
- [Deployment](#deployment)
- [Telegram Bot Commands](#telegram-bot-commands)
- [Testing](#testing)
- [Documentation](#documentation)
- [License](#license)

---

## Features

- **Telegram as your full control center** — receive real-time opportunity cards, review queued matches (`/review`), inspect daily sends (`/sent_today`), check pipeline stats & logs (`/status`, `/logs`), trigger scans (`/discover`), add target companies/channels on the fly (`/add`, `/add_channel`), edit drafts, and dispatch real Gmail SMTP emails with a single tap (**Approve & Send**).
- **Dual-track discovery** — Track A pulls active job openings from Ashby, Greenhouse, and Lever. Track B surfaces early-stage and stealth companies with no job posting yet, via YC batches, Product Hunt launches, Hacker News (`Launch HN` / `Show HN`), Indian startup media (Inc42, Entrackr, YourStory), SEC Form D filings, VC feeds, public Telegram job channels, and Tavily search sweeps.
- **Multi-provider AI gateway** — TokenRouter as the primary gateway (`TOKENROUTER_API_KEY`), with drop-in support for OpenRouter (`OPENROUTER_API_KEY`) and Groq (`GROQ_API_KEY`) for scoring and drafting.
- **Human-in-the-loop send gate** — email delivery is isolated outside the autonomous agent graph. Nothing goes out until you tap **Approve & Send** in Telegram.
- **Automated follow-ups** — tracks sent emails and prompts a 5–7 day check-in on Telegram, generating a short follow-up draft on demand.
- **Contact enrichment with confidence badging** — surfaces founder LinkedIn profiles and flags pattern-guessed emails as low-confidence, with a manual override button.
- **Zero inbound ports** — the Telegram bot runs on long-polling, so deployment needs no public IP, domain, or SSL certificate.
- **Free-tier deployment ready** — Docker Compose setup with a built-in anti-idle heartbeat for Oracle Cloud's Always Free tier.

---

## Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                    Single Python Process                    │
│                                                               │
│   ┌──────────────────┐               ┌──────────────────┐   │
│   │   APScheduler    │               │   Telegram Bot   │   │
│   │ (Daily / 6-hour  │               │  (Long Polling)  │   │
│   │  discovery jobs) │               │                  │   │
│   └────────┬─────────┘               └────────┬─────────┘   │
│            │                                  │              │
│            ▼                                  │              │
│   ┌─────────────────────────────────────┐     │              │
│   │      LangGraph Orchestrator         │     │              │
│   │  1. Ingest & Deduplicate            │     │              │
│   │  2. AI Fit Scoring (0-100)          │     │              │
│   │  3. Tavily & Hunter Research        │     │              │
│   │  4. AI Draft Outreach               │     │              │
│   │  5. interrupt() [PAUSED]            │◄────┘              │
│   │     - Saves state to SQLite         │  (Tap "Approve")   │
│   │     - Pushes preview to Telegram    │                    │
│   │  6. Send Outreach (Only on resume)  │                    │
│   └──────────────────┬──────────────────┘                    │
│                       │                                      │
│                       ▼                                      │
│             ┌──────────────────┐                             │
│             │ SQLite Database  │                             │
│             │ (data/outreach.db)│                             │
│             └──────────────────┘                             │
└─────────────────────────────────────────────────────────────┘
```

See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for the full component breakdown.

---

## Getting Started

### Prerequisites

- Python 3.11+
- A Telegram bot token ([@BotFather](https://t.me/BotFather)) and your chat ID ([@userinfobot](https://t.me/userinfobot))
- An API key for at least one LLM gateway: [TokenRouter](https://tokenrouter.com), [OpenRouter](https://openrouter.ai), or [Groq](https://groq.com)
- A Gmail account with an [App Password](https://myaccount.google.com/apppasswords) for SMTP sending

### 1. Clone & install

```bash
git clone https://github.com/ShadowGuy01234/jobs_agent.git
cd jobs_agent

python -m venv venv
source venv/bin/activate      # Windows: venv\Scripts\activate

pip install -r requirements.txt
```

### 2. Configure credentials

```bash
cp .env.example .env
```

Fill in `.env`:

| Variable | Purpose |
| :--- | :--- |
| `TOKENROUTER_API_KEY` | Primary LLM gateway key. |
| `OPENROUTER_API_KEY` / `GROQ_API_KEY` | Optional alternate gateways. |
| `TELEGRAM_BOT_TOKEN` / `TELEGRAM_CHAT_ID` | Bot auth and your chat for approvals. |
| `GMAIL_USER` / `GMAIL_APP_PASSWORD` | SMTP sending identity. |
| `TAVILY_API_KEY` | Optional — improves contact research. |
| `DRY_RUN` | Set `true` to simulate sends before going live. |

### 3. Set up your profile

```bash
cp user_profile.example.yaml user_profile.yaml
cp profile/resume.example.md profile/resume.md
```

Edit `user_profile.yaml` with your skills, quantified achievements, target funding stages, and target domains. Fill in `profile/resume.md` (or drop a `profile/resume.pdf` alongside it). Both files are gitignored, so your details never get committed.

### 4. Run locally

```bash
python -m cli init-db          # Initialize the database
python -m cli profile          # Sanity-check your profile
python -m cli discover --source yc --limit 5   # Test a discovery sweep

python app.py                  # Start the full server (FastAPI + Telegram + schedulers)
```

---

## Deployment

The recommended path is Docker Compose against any always-on Linux host; a native `systemd` alternative is also included. Full walkthrough with cost breakdown and Oracle Cloud specifics: [docs/DEPLOYMENT_AND_ORACLE.md](docs/DEPLOYMENT_AND_ORACLE.md).

### Docker Compose

```bash
git clone https://github.com/ShadowGuy01234/jobs_agent.git
cd jobs_agent
cp .env.example .env && nano .env
cp user_profile.example.yaml user_profile.yaml && nano user_profile.yaml

docker compose up -d --build
docker compose logs -f
```

`docker-compose.yml` mounts `data/` for the SQLite database and backups, and mounts `user_profile.yaml` / `profile/` read-only so profile edits apply without a rebuild.

### Free-tier hosting (Oracle Cloud Always Free)

Because the bot uses Telegram long-polling and outbound-only SMTP, it needs no ingress rules, public IP, or TLS setup — it runs happily on Oracle Cloud's Always Free Ampere A1 or AMD micro instances at $0/month. A built-in heartbeat job (`heartbeat.py`, every 4 hours) keeps the instance's utilization metric above Oracle's idle-reclamation threshold. Setup steps and CI/CD auto-deploy config are in [docs/DEPLOYMENT_AND_ORACLE.md](docs/DEPLOYMENT_AND_ORACLE.md); the GitHub Actions workflow lives at [.github/workflows/deploy.yml](.github/workflows/deploy.yml).

### Native systemd (no Docker)

```bash
sudo cp systemd/job_outreach.service /etc/systemd/system/
sudo systemctl daemon-reload
sudo systemctl enable --now job_outreach
sudo journalctl -u job_outreach -f
```

### Backups

The scheduler writes timestamped SQLite snapshots to `data/backups/`. Point any off-box sync tool (`rclone`, `rsync`, a private repo) at that directory to keep copies outside the host.

---

## Telegram Bot Commands

| Command / Action | Description |
| :--- | :--- |
| `/status` | View pipeline metrics (Discovered, Evaluated, Sent, Replies). |
| `/review` | Pull up pending opportunities waiting for review. |
| `/sent_today` | Inspect all outreach emails sent today. |
| `/discover [source]` | Trigger an on-demand discovery scan (`yc`, `producthunt`, `india`, `sec_edgar`, `ashby`). |
| `/sources` | List all configured discovery sources and status. |
| `/channels` / `/add_channel` | View or add public Telegram job channels to monitor. |
| `/add` | Manually queue a company or job URL directly from Telegram. |
| `/logs` | Tail recent system logs right in chat. |
| `/profile` | View candidate profile summary, target stages, and active filters. |
| `/set min_score [N]` | Update minimum fit score threshold (e.g. `/set min_score 80`). |
| `/dry_run [on\|off]` | Toggle simulated vs live Gmail SMTP sending. |
| **Approve & Send** | Dispatches email via Gmail SMTP and records in sent history. |
| **Edit Draft** | Reply with updated email text in Telegram chat. |
| **Provide Email** | Reply with verified email address for contact. |
| **Reject** | Rejects opportunity and archives. |

---

## Testing

```bash
pytest
```

---

## Documentation

- [System Architecture](docs/ARCHITECTURE.md)
- [Discovery Sources](docs/DISCOVERY_SOURCES.md)
- [Scoring Rubric & Drafting Engine](docs/SCORING_AND_OUTREACH.md)
- [Telegram Human-in-the-Loop Workflow](docs/TELEGRAM_WORKFLOW.md)
- [Deployment & Oracle Cloud Setup](docs/DEPLOYMENT_AND_ORACLE.md)
- [Phased Execution Roadmap](docs/PHASED_ROADMAP.md)

---

## License

MIT — see [LICENSE](LICENSE).
