export type StageId =
  | 'discover'
  | 'enrich'
  | 'score'
  | 'research'
  | 'draft'
  | 'interrupt'
  | 'send'
  | 'filtered';

export interface RubricMetric {
  label: string;
  weight: string;
  score: number;
  max: number;
  note: string;
}

export interface DiscoveryFeedItem {
  source: string;
  company: string;
  title: string;
  status: 'matched' | 'deduped' | 'queued';
}

export interface ContactResearchStep {
  provider: string;
  query: string;
  result: string;
  status: 'hit' | 'miss' | 'verified' | 'low';
}

export interface SimulationScenario {
  id: string;
  tabLabel: string;
  trackLabel: string;
  sourceTag: string;
  company: string;
  domain: string;
  website: string;
  location: string;
  stage: string;
  milestone: string;
  roleOrHook: string;
  techStack: string[];
  discoveryFeed: DiscoveryFeedItem[];
  extractedJson: Record<string, string | string[] | boolean>;
  fitScore: number;
  decision: 'PROCEED' | 'DROP';
  knockoutReason?: string;
  rubric: RubricMetric[];
  synergies: string[];
  contactName: string;
  contactTitle: string;
  linkedinUrl: string;
  email: string;
  emailConfidence: 'verified' | 'low_confidence' | 'missing';
  confidencePct: number;
  researchSteps: ContactResearchStep[];
  modelUsed: string;
  draftSubject: string;
  draftBody: string;
  wordCount: number;
  antiPatternsPassed: string[];
  logsByStage: Record<StageId, string[]>;
}

export const GITHUB_REPO_URL = 'https://github.com/ShadowGuy01234/jobs_agent';

export const SIMULATION_SCENARIOS: SimulationScenario[] = [
  {
    id: 'track_b_yc',
    tabLabel: 'Track B · Founder Pitch',
    trackLabel: 'Track B — Early & Stealth Startup',
    sourceTag: 'YC W25 + Launch HN',
    company: 'CodeMorph AI',
    domain: 'codemorph.dev',
    website: 'https://codemorph.dev',
    location: 'Remote · San Francisco / Bengaluru',
    stage: 'seed',
    milestone: 'YC W25 · $3.2M Seed · Launch HN #2',
    roleOrHook: 'Founder Cold Pitch (No formal job board yet)',
    techStack: ['Python', 'Rust', 'Tree-sitter AST', 'LangGraph'],
    discoveryFeed: [
      { source: 'yc_directory', company: 'CodeMorph AI', title: 'Autonomous AST refactoring agents (YC W25)', status: 'matched' },
      { source: 'hackernews', company: 'Launch HN: CodeMorph', title: 'Deterministic code transforms for legacy repos', status: 'deduped' },
      { source: 'producthunt', company: 'TraceForge', title: 'Browser session replay tool', status: 'queued' },
      { source: 'sec_edgar', company: 'Veridian Bio', title: 'Form D $4.1M filing (Healthcare)', status: 'queued' },
    ],
    extractedJson: {
      company_name: 'CodeMorph AI',
      domain: 'codemorph.dev',
      enriched_stage: 'seed',
      is_stealth: false,
      is_remote: true,
      tech_stack: ['Python', 'Rust', 'AST', 'LLM Agents'],
      funding_summary: 'YC W25 · $3.2M Seed',
    },
    fitScore: 92,
    decision: 'PROCEED',
    rubric: [
      { label: 'Domain & Mission Alignment', weight: '30%', score: 28, max: 30, note: 'Developer Tools & Code Intelligence' },
      { label: 'Tech Stack Synergy', weight: '30%', score: 28, max: 30, note: 'Python, AST pipelines, agent runtime' },
      { label: 'Growth & Backing Signal', weight: '25%', score: 22, max: 25, note: 'YC W25 + Launch HN traction' },
      { label: 'Stage & Team Fit', weight: '15%', score: 14, max: 15, note: '5-person founding team' },
    ],
    synergies: [
      'Deterministic AST + LLM hybrid pipeline directly matches candidate agent orchestration work.',
      'Pre-job-board seed window: high leverage for a direct technical founder note.',
      'Remote-friendly across US and India timezones.',
    ],
    contactName: 'Alex Rivera',
    contactTitle: 'Co-Founder & CTO',
    linkedinUrl: 'linkedin.com/in/alexrivera-tech',
    email: 'alex@codemorph.dev',
    emailConfidence: 'verified',
    confidencePct: 95,
    researchSteps: [
      { provider: 'Tavily Search', query: '"CodeMorph AI" founder CTO LinkedIn', result: 'Alex Rivera (Co-Founder & CTO)', status: 'hit' },
      { provider: 'Hunter.io', query: 'domain=codemorph.dev name="Alex Rivera"', result: 'alex@codemorph.dev', status: 'hit' },
      { provider: 'MX + SMTP Check', query: 'MX lookup codemorph.dev', result: 'Google Workspace MX · Verified 95%', status: 'verified' },
    ],
    modelUsed: 'z-ai/glm-5.3-free (via TokenRouter)',
    draftSubject: 'CodeMorph AST runtime / Congrats on Launch HN',
    draftBody:
      'Hi Alex,\n\nSaw CodeMorph’s Launch HN yesterday—pairing Tree-sitter AST invariants with LLM transforms solves the exact drift problem most refactoring agents hit on large monorepos.\n\nI’m a backend and AI systems engineer working in Python and Rust. Most recently I built an autonomous regression-test pipeline that cut CI triage latency by 40% across multi-service repos.\n\nAs you scale the sandboxed execution runtime post-YC, I’d love to share two concrete ideas on deterministic tool sandboxing and help ship core infra.\n\nOpen to a 15-min chat Thu or Fri between 7–9pm IST?\n\nBest,\nCandidate | github.com/handle',
    wordCount: 98,
    antiPatternsPassed: ['98 words (75–120 target)', 'Zero buzzwords', 'Proof-of-work metric included', 'Dynamic 2-day IST CTA'],
    logsByStage: {
      discover: [
        'APScheduler triggered Track B sweep (yc_directory, hackernews, producthunt)',
        'Ingested 14 raw items; deduplicated Launch HN + YC W25 entry for codemorph.dev',
      ],
      enrich: [
        'node_enrich: normalized stage=seed, remote=true, stack=[Python, Rust, AST]',
        'Cached company record in SQLite (data/outreach.db)',
      ],
      score: [
        'node_score: evaluated against user_profile.yaml (min_fit_score=75)',
        'Fit Score = 92/100 (PROCEED) -> routing to research_contact',
      ],
      research: [
        'Tavily identified Alex Rivera (Co-Founder & CTO)',
        'Hunter.io + MX check verified alex@codemorph.dev (confidence=95%)',
      ],
      draft: [
        'TokenRouter (z-ai/glm-5.3-free) synthesized 98-word Strategy 1 Founder Pitch',
        'timeslots.py injected Thu / Fri 7–9pm IST window; lint checks passed',
      ],
      interrupt: [
        'LangGraph interrupt(human_review) reached — state frozen in SqliteSaver',
        'Telegram card pushed via outbound getUpdates bot. Waiting for operator tap.',
      ],
      send: [
        'Command(resume={"action": "approve"}) received from Telegram',
        'Gmail SMTP TLS (587) dispatched to alex@codemorph.dev; 5-day follow-up scheduled',
      ],
      filtered: [],
    },
  },
  {
    id: 'track_a_ats',
    tabLabel: 'Track A · ATS + Email Override',
    trackLabel: 'Track A — Active Job Board (Ashby)',
    sourceTag: 'Ashby ATS Board',
    company: 'Vektor Labs',
    domain: 'vektorlabs.io',
    website: 'https://vektorlabs.io',
    location: 'Remote Worldwide',
    stage: 'series_a',
    milestone: 'Ashby ATS · Open Role · Series A ($14M)',
    roleOrHook: 'Senior Backend & Agent Infrastructure Engineer',
    techStack: ['Python', 'FastAPI', 'Kafka', 'PostgreSQL'],
    discoveryFeed: [
      { source: 'ashby', company: 'Vektor Labs', title: 'Senior Backend & Agent Infrastructure Engineer', status: 'matched' },
      { source: 'greenhouse', company: 'Browserbase', title: 'Distributed Systems Engineer', status: 'queued' },
      { source: 'lever', company: 'Deepgram', title: 'Platform Reliability Engineer', status: 'queued' },
      { source: 'ashby', company: 'Vektor Labs', title: 'Enterprise Account Executive', status: 'deduped' },
    ],
    extractedJson: {
      company_name: 'Vektor Labs',
      domain: 'vektorlabs.io',
      enriched_stage: 'series_a',
      is_stealth: false,
      is_remote: true,
      tech_stack: ['Python', 'FastAPI', 'Kafka', 'PostgreSQL'],
      funding_summary: 'Series A · Active Ashby Board',
    },
    fitScore: 86,
    decision: 'PROCEED',
    rubric: [
      { label: 'Hard Skill Overlap', weight: '35%', score: 31, max: 35, note: 'Python, FastAPI, event queues' },
      { label: 'Seniority & Scope', weight: '25%', score: 21, max: 25, note: 'Core backend infra ownership' },
      { label: 'Company Quality & Remote', weight: '25%', score: 22, max: 25, note: 'Remote Worldwide · Series A' },
      { label: 'Differentiating Edge', weight: '15%', score: 12, max: 15, note: 'Multi-agent orchestration experience' },
    ],
    synergies: [
      'Direct overlap with FastAPI + SQLite/Postgres + event-driven agent orchestration.',
      'Pre-filtered non-engineering roles (Account Executive dropped before SQLite write).',
      'Email flagged low-confidence: demonstrates Telegram "Provide Email" override.',
    ],
    contactName: 'Maya Chen',
    contactTitle: 'VP of Engineering',
    linkedinUrl: 'linkedin.com/in/mayachen-eng',
    email: 'maya@vektorlabs.io',
    emailConfidence: 'low_confidence',
    confidencePct: 48,
    researchSteps: [
      { provider: 'Tavily Search', query: '"Vektor Labs" VP Engineering OR Head of Infra', result: 'Maya Chen (VP of Engineering)', status: 'hit' },
      { provider: 'Hunter.io', query: 'domain=vektorlabs.io (free tier quota)', result: 'Pattern fallback: {first}@vektorlabs.io', status: 'low' },
      { provider: 'MX + Confidence', query: 'Pattern guess verification', result: 'Low Confidence (48%) — badge surfaced to user', status: 'low' },
    ],
    modelUsed: 'deepseek/deepseek-chat (OpenRouter failover)',
    draftSubject: 'Senior Backend & Agent Infra — Python / Kafka systems',
    draftBody:
      'Hi Maya,\n\nI saw Vektor Labs is hiring a Senior Backend & Agent Infrastructure Engineer on Ashby to scale your worker queue and tool-execution runtime.\n\nOver the past two years I’ve built FastAPI + LangGraph orchestration services handling multi-step tool execution, checkpointed SQLite/Postgres state, and fault-tolerant background workers that cut end-to-end latency by 45%.\n\nInstead of only submitting through the ATS portal, I wanted to share my GitHub systems work directly.\n\nWould you be open to a quick 15-min call Thu or Fri between 7–9pm IST?\n\nBest,\nCandidate | github.com/handle',
    wordCount: 97,
    antiPatternsPassed: ['97 words (75–120 target)', 'Low-confidence email flagged', 'LinkedIn link surfaced', 'Dynamic 2-day IST CTA'],
    logsByStage: {
      discover: [
        'AshbyConnector pulled 11 postings across board_tokens.json',
        'check_title_relevance() dropped 4 non-engineering titles before SQLite insert',
      ],
      enrich: [
        'node_enrich: role="Senior Backend & Agent Infra", stage=series_a, remote=true',
        'Extracted stack=[Python, FastAPI, Kafka, PostgreSQL]',
      ],
      score: [
        'node_score: Track A rubric applied (Hard Skill 35%, Seniority 25%, Remote 25%, Edge 15%)',
        'Fit Score = 86/100 (PROCEED) -> routing to research_contact',
      ],
      research: [
        'Tavily matched hiring lead: Maya Chen (VP of Engineering)',
        'Pattern guess maya@vektorlabs.io marked low_confidence (48%) — override enabled',
      ],
      draft: [
        'Drafted Strategy 3 Job Application Pitch (97 words) via OpenRouter',
        'LinkedIn URL & confidence warning attached to Telegram preview payload',
      ],
      interrupt: [
        'LangGraph paused at interrupt(human_review) — awaiting verified email or approval',
        'Try tapping "Provide Email" below to upgrade confidence before sending.',
      ],
      send: [
        'Command(resume={"action": "approve"}) resumed checkpointed graph',
        'Email dispatched via Gmail SMTP; recorded in sent_history',
      ],
      filtered: [],
    },
  },
  {
    id: 'knockout_drop',
    tabLabel: 'Knockout · Auto-Filtered',
    trackLabel: 'Knockout Guard — Zero-Waste Filtering',
    sourceTag: 'SEC Form D / RSS',
    company: 'ApexBet Labs',
    domain: 'apexbet.example',
    website: 'https://apexbet.example',
    location: 'On-site Only · Malta',
    stage: 'series_d',
    milestone: 'Funding RSS · Blacklisted Sector',
    roleOrHook: 'On-site Trading & Casino Backend',
    techStack: ['Java', 'Proprietary Betting Engine'],
    discoveryFeed: [
      { source: 'vc_rss', company: 'ApexBet Labs', title: 'Raises $48M Series D for automated wagering platform', status: 'matched' },
      { source: 'sec_edgar', company: 'ApexBet Labs', title: 'Form D filing matched RSS entry', status: 'deduped' },
    ],
    extractedJson: {
      company_name: 'ApexBet Labs',
      domain: 'apexbet.example',
      enriched_stage: 'series_d',
      is_stealth: false,
      is_remote: false,
      tech_stack: ['Java', 'Wagering Engine'],
      funding_summary: 'Series D · On-site Malta',
    },
    fitScore: 0,
    decision: 'DROP',
    knockoutReason: 'Triggered Hard Knockout: excluded_sectors ("Gambling / Online Casinos"), non-target stage (series_d), and mandatory on-site outside prioritized regions.',
    rubric: [
      { label: 'Sector Exclusion Check', weight: 'Gate', score: 0, max: 30, note: 'Matched excluded_sectors: Gambling' },
      { label: 'Target Stage Check', weight: 'Gate', score: 0, max: 25, note: 'series_d outside Pre-Seed..Series C' },
      { label: 'Remote / Region Policy', weight: 'Gate', score: 0, max: 25, note: 'Mandatory on-site (remote_only=true)' },
      { label: 'Alert Cap Protection', weight: 'Rule', score: 20, max: 20, note: 'Preserves 10/day Telegram alert quota' },
    ],
    synergies: [
      'Filtered cleanly before Hunter/Tavily enrichment — zero wasted API credits.',
      'Never reaches Telegram inbox; status updated to "filtered" in SQLite.',
    ],
    contactName: 'Skipped',
    contactTitle: 'Enrichment bypassed',
    linkedinUrl: '',
    email: '',
    emailConfidence: 'missing',
    confidencePct: 0,
    researchSteps: [],
    modelUsed: 'z-ai/glm-5.3-free (fast knockout gate)',
    draftSubject: '',
    draftBody: '',
    wordCount: 0,
    antiPatternsPassed: [],
    logsByStage: {
      discover: [
        'vc_rss ingested "ApexBet Labs raises $48M Series D"',
        'Queued for node_enrich -> node_score evaluation',
      ],
      enrich: [
        'node_enrich: normalized stage=series_d, is_remote=false, sector=online_wagering',
      ],
      score: [
        'node_score: HARD KNOCKOUT triggered (excluded_sectors + stage + on-site)',
        'should_proceed_after_score() returned "filter_out" (Fit Score: 0/100)',
      ],
      research: [],
      draft: [],
      interrupt: [],
      send: [],
      filtered: [
        'node_filter_out: updated opportunity status="filtered" in data/outreach.db',
        'Skipped contact enrichment & LLM drafting — 0 enrichment credits spent',
      ],
    },
  },
];

export const DISCOVERY_TRACKS = [
  {
    track: 'Track A · Active Job Boards',
    badge: '4 Connectors + Token Expander',
    description:
      'Pulls active engineering roles directly from public ATS endpoints and automatically discovers new company board slugs via board_tokens.py.',
    sources: [
      { name: 'Ashby ATS', detail: 'Linear, Cursor, Perplexity, Tavily, Modal, Langfuse' },
      { name: 'Greenhouse', detail: 'Anthropic, Stripe, Scale AI, Browserbase, Supabase' },
      { name: 'Lever', detail: 'Vercel, Pinecone, Deepgram, Sourcegraph, dbt Labs' },
      { name: 'Remote Boards', detail: 'Curated remote-first engineering boards' },
    ],
  },
  {
    track: 'Track B · Early & Stealth Startups',
    badge: '11 Signal Sources',
    description:
      'Surfaces seed and stealth ventures before a careers page exists — catching founders right at launch, funding announcement, or Form D filing.',
    sources: [
      { name: 'YC Directory', detail: 'Auto-derives the 4 latest YC batches from date' },
      { name: 'Hacker News', detail: 'Launch HN, Show HN, and Who is Hiring threads' },
      { name: 'Product Hunt & GitHub', detail: 'Daily launches and trending developer repositories' },
      { name: 'SEC EDGAR Form D', detail: 'Early institutional filings before press coverage' },
      { name: 'India & Global VC RSS', detail: 'Inc42, Entrackr, YourStory, TechCrunch, StrictlyVC' },
      { name: 'Tavily & Telegram Feeds', detail: 'Stealth sweeps, watchlist, and public job channels' },
    ],
  },
];

export const TELEGRAM_COMMANDS = [
  { cmd: '/status', desc: 'Pipeline metrics: Discovered, Evaluated, Sent, Replies, Pending' },
  { cmd: '/review', desc: 'Pull up queued opportunities paused at the human gate' },
  { cmd: '/sent_today', desc: 'Inspect every outreach email dispatched today + timestamps' },
  { cmd: '/discover [source]', desc: 'Trigger an immediate sweep (yc, producthunt, ashby, sec_edgar, india)' },
  { cmd: '/add · /add_channel', desc: 'Queue a company/URL or subscribe to a public Telegram job channel' },
  { cmd: '/logs · /sources', desc: 'Tail recent runtime logs and inspect active discovery connectors' },
  { cmd: '/set min_score [N]', desc: 'Adjust the minimum 0–100 fit threshold live (default: 75)' },
  { cmd: '/dry_run [on|off]', desc: 'Toggle simulated SMTP delivery vs. live Gmail App Password sends' },
];
