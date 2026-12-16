import { useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  ArrowUpRight,
  Broadcast,
  CheckCircle,
  PaperPlaneTilt,
  Play,
  ShieldCheck,
  SlidersHorizontal,
  TelegramLogo,
} from '@phosphor-icons/react';
import { animate, createTimeline, stagger } from 'animejs';
import { GITHUB_REPO_URL } from '../data/simulationData';

interface HeroProps {
  onStartSimulation: () => void;
}

const LIVE_PULSE_STEPS = [
  {
    node: '01 · DISCOVERY',
    title: 'CodeMorph AI (YC W25)',
    detail: 'Pulled via yc_directory + Launch HN · deduped in SQLite',
    badge: 'Track B',
    badgeClass: 'border-[#E04F26]/30 bg-[#FFF2EE] text-[#C8411B]',
  },
  {
    node: '02 · FIT SCORING',
    title: '92 / 100 Match Score',
    detail: 'Python + Rust + AST runtime · above 75 threshold',
    badge: 'PROCEED',
    badgeClass: 'border-[#0F766E]/30 bg-[#ECFDF5] text-[#0F766E]',
  },
  {
    node: '03 · VERIFICATION',
    title: 'alex@codemorph.dev',
    detail: 'Alex Rivera (CTO) · Hunter + Google MX verified (95%)',
    badge: '95% Conf',
    badgeClass: 'border-[#0F766E]/30 bg-[#ECFDF5] text-[#0F766E]',
  },
  {
    node: '04 · TELEGRAM CONTROL',
    title: 'Card pushed to your phone',
    detail: 'Review draft, run /status, or tap [Approve & Send] to mail',
    badge: 'Telegram Gate',
    badgeClass: 'border-[#D97706]/30 bg-[#FEF3C7] text-[#92400E]',
  },
];

const HERO_CONNECTORS = [
  'Ashby ATS',
  'Greenhouse',
  'Lever',
  'YC Batches',
  'Launch HN',
  'Product Hunt',
  'SEC Form D',
  'Inc42 / VC RSS',
  'Tavily Stealth',
  'Telegram Feeds',
];

const HERO_TG_COMMANDS = [
  { cmd: '/status', note: 'Metrics & queue' },
  { cmd: '/review', note: 'Approve drafts' },
  { cmd: '/sent_today', note: 'Today’s dispatches' },
  { cmd: '/discover yc', note: 'Run instant scan' },
  { cmd: '/logs', note: 'Tail runtime logs' },
  { cmd: '/dry_run off', note: 'Toggle live SMTP' },
];

export function Hero({ onStartSimulation }: HeroProps) {
  const heroRef = useRef<HTMLElement | null>(null);
  const stageCardRef = useRef<HTMLDivElement | null>(null);
  const [pulseIdx, setPulseIdx] = useState(0);

  useEffect(() => {
    const root = heroRef.current;
    if (!root) return;

    const counters = { connectors: 0, threshold: 0, words: 0, alerts: 0 };
    const tl = createTimeline({
      defaults: { ease: 'outExpo', duration: 750 },
    });

    tl.add('.hero-stagger', {
      translateY: [18, 0],
      opacity: [0, 1],
      delay: stagger(65),
    })
      .add(
        '.hero-3d-entry',
        {
          translateY: [22, 0],
          scale: [0.97, 1],
          opacity: [0, 1],
          duration: 820,
        },
        '-=600'
      )
      .add(
        counters,
        {
          connectors: 15,
          threshold: 75,
          words: 120,
          alerts: 10,
          duration: 1050,
          ease: 'outCubic',
          onUpdate: () => {
            const cEl = root.querySelector('[data-metric="connectors"]');
            const tEl = root.querySelector('[data-metric="threshold"]');
            const wEl = root.querySelector('[data-metric="words"]');
            const aEl = root.querySelector('[data-metric="alerts"]');
            if (cEl) cEl.textContent = `${Math.round(counters.connectors)}`;
            if (tEl) tEl.textContent = `≥${Math.round(counters.threshold)}`;
            if (wEl) wEl.textContent = `≤${Math.round(counters.words)}w`;
            if (aEl) aEl.textContent = `${Math.round(counters.alerts)}/d`;
          },
        },
        '-=680'
      );

    return () => {
      tl.revert();
    };
  }, []);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setPulseIdx((prev) => (prev + 1) % LIVE_PULSE_STEPS.length);
    }, 2400);
    return () => window.clearInterval(timer);
  }, []);

  const handleStageMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const card = stageCardRef.current;
    if (!card) return;
    const rect = card.getBoundingClientRect();
    const x = (e.clientX - rect.left) / rect.width - 0.5;
    const y = (e.clientY - rect.top) / rect.height - 0.5;
    animate(card, {
      rotateY: x * 9,
      rotateX: -y * 7,
      duration: 380,
      ease: 'outQuad',
    });
  };

  const handleStageMouseLeave = () => {
    const card = stageCardRef.current;
    if (!card) return;
    animate(card, {
      rotateY: -2,
      rotateX: 1.5,
      duration: 600,
      ease: 'outExpo',
    });
  };

  const activePulse = LIVE_PULSE_STEPS[pulseIdx];

  return (
    <section
      ref={heroRef}
      className="relative overflow-hidden border-b border-[#E2E6EC] bg-architectural-grid pt-7 pb-10 sm:pt-9 sm:pb-12"
    >
      <div className="mx-auto max-w-[1540px] px-4 sm:px-8 lg:px-10">
        <div className="grid grid-cols-1 items-stretch gap-6 lg:grid-cols-12 lg:gap-7">
          {/* COL 1: Bot Narrative, 3-Step Flow, Metrics & CTAs */}
          <div className="flex flex-col justify-between lg:col-span-5">
            <div>
              <div className="hero-stagger inline-flex items-center gap-2 rounded-full border border-[#D6DBE3] bg-[#F4F6F9] px-3 py-1">
                <span className="h-2 w-2 rounded-full bg-[#E04F26] animate-soft-ring" />
                <span className="font-mono text-[11px] font-medium uppercase tracking-[0.07em] text-[#111827]">
                  Herald · Autonomous Scout &amp; Telegram Outreach Bot
                </span>
              </div>

              <h1 className="hero-stagger mt-3.5 font-serif text-4xl font-normal leading-[1.05] tracking-[-0.028em] text-[#111827] sm:text-5xl xl:text-[3.4rem]">
                Herald finds startups &amp; roles, drafts the pitch, and{' '}
                <span className="italic text-[#E04F26]">runs from Telegram.</span>
              </h1>

              <p className="hero-stagger mt-3.5 text-sm leading-[1.65] text-[#4B5563] sm:text-[15px]">
                <strong className="font-semibold text-[#111827]">What Herald does:</strong> It
                sweeps 15 job boards and early startup launches, scores each match against your
                resume, verifies founder emails, and pushes everything straight to your{' '}
                <strong className="font-semibold text-[#111827]">Telegram chat</strong>—where you
                get live updates, check stats &amp; logs, edit drafts, and send real emails with
                one tap.
              </p>

              {/* 3-Step Strip (Clean Light-Contrast Cards) */}
              <div className="hero-stagger mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                <div className="rounded-lg border border-[#E2E6EC] bg-[#F8FAFC] px-3 py-2.5">
                  <div className="flex items-center gap-1.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-[#E04F26]">
                    <Broadcast size={13} weight="bold" />
                    <span>01 · Scouts 15 Feeds</span>
                  </div>
                  <p className="mt-1 text-xs font-medium text-[#111827]">
                    Ashby, Greenhouse, YC, HN, Product Hunt &amp; SEC
                  </p>
                </div>

                <div className="rounded-lg border border-[#E2E6EC] bg-[#F8FAFC] px-3 py-2.5">
                  <div className="flex items-center gap-1.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-[#0F766E]">
                    <SlidersHorizontal size={13} weight="bold" />
                    <span>02 · Scores &amp; Drafts</span>
                  </div>
                  <p className="mt-1 text-xs font-medium text-[#111827]">
                    0–100 rubric + verified email + &lt;120w pitch
                  </p>
                </div>

                <div className="rounded-lg border border-[#BAE6FD] bg-[#F0F9FF] px-3 py-2.5">
                  <div className="flex items-center gap-1.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-[#0369A1]">
                    <TelegramLogo size={13} weight="fill" />
                    <span>03 · Telegram Control</span>
                  </div>
                  <p className="mt-1 text-xs font-medium text-[#0C4A6E]">
                    Get alerts, run /status, edit &amp; send via chat
                  </p>
                </div>
              </div>
            </div>

            <div>
              {/* Single-Glance Key Metrics Row (Balanced Light Palette) */}
              <div className="hero-stagger mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                <div className="rounded-lg border border-[#FED7AA] bg-[#FFF7ED] px-3 py-2.5">
                  <div data-metric="connectors" className="font-serif text-2xl leading-none text-[#C2410C]">
                    15
                  </div>
                  <div className="mt-1 font-mono text-[10px] uppercase tracking-wider text-[#7C2D12]">
                    Discovery Feeds
                  </div>
                </div>

                <div className="rounded-lg border border-[#A7F3D0] bg-[#ECFDF5] px-3 py-2.5">
                  <div data-metric="threshold" className="font-serif text-2xl leading-none text-[#0F766E]">
                    ≥75
                  </div>
                  <div className="mt-1 font-mono text-[10px] uppercase tracking-wider text-[#065F46]">
                    Min Fit Gate /100
                  </div>
                </div>

                <div className="rounded-lg border border-[#E2E6EC] bg-[#F8FAFC] px-3 py-2.5">
                  <div data-metric="words" className="font-serif text-2xl leading-none text-[#111827]">
                    ≤120w
                  </div>
                  <div className="mt-1 font-mono text-[10px] uppercase tracking-wider text-[#4B5563]">
                    Zero-Fluff Drafts
                  </div>
                </div>

                <div className="rounded-lg border border-[#E2E6EC] bg-[#F8FAFC] px-3 py-2.5">
                  <div data-metric="alerts" className="font-serif text-2xl leading-none text-[#E04F26]">
                    10/d
                  </div>
                  <div className="mt-1 font-mono text-[10px] uppercase tracking-wider text-[#4B5563]">
                    Alert Cap · $0 VPS
                  </div>
                </div>
              </div>

              {/* CTAs */}
              <div className="hero-stagger mt-5 flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={onStartSimulation}
                  className="inline-flex cursor-pointer items-center gap-2 rounded-md bg-[#E04F26] px-4 py-2.5 text-sm font-medium text-white shadow-[0_6px_18px_rgba(224,79,38,0.22)] transition-all hover:bg-[#C8411B] active:scale-[0.98]"
                >
                  <Play size={14} weight="fill" />
                  <span>Simulate Live Run</span>
                  <ArrowRight size={14} weight="bold" />
                </button>

                <a
                  href="#telegram"
                  className="inline-flex items-center gap-2 rounded-md border border-[#CBD5E1] bg-white px-4 py-2.5 text-sm font-medium text-[#111827] transition-colors hover:border-[#111827]"
                >
                  <TelegramLogo size={15} weight="fill" className="text-[#0284C7]" />
                  <span>Telegram Console</span>
                </a>

                <a
                  href={GITHUB_REPO_URL}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-md border border-[#1E2430] bg-[#1E2430] px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-[#2F3747]"
                >
                  <span>GitHub</span>
                  <ArrowUpRight size={14} weight="bold" />
                </a>
              </div>
            </div>
          </div>

          {/* COL 2: Light-Architectural 3D Perspective Loop Card */}
          <div
            className="hero-3d-entry perspective-stage flex items-center lg:col-span-4"
            onMouseMove={handleStageMouseMove}
            onMouseLeave={handleStageMouseLeave}
          >
            <div
              ref={stageCardRef}
              style={{ transform: 'rotateY(-2deg) rotateX(1.5deg)' }}
              className="preserve-3d relative w-full rounded-2xl border border-[#CBD5E1] bg-light-studio-grid p-4 text-[#111827] shadow-[0_20px_44px_rgba(15,23,42,0.08)]"
            >
              {/* Slim Slate Header */}
              <div className="flex items-center justify-between rounded-lg bg-[#1E2430] px-3.5 py-2.5 text-white">
                <div className="flex items-center gap-2">
                  <span className="h-2 w-2 rounded-full bg-[#E04F26] animate-soft-ring" />
                  <span className="font-mono text-[11px] uppercase tracking-[0.07em]">
                    Herald · Live Pocket Loop
                  </span>
                </div>
                <span className="rounded bg-[#2B3344] px-2 py-0.5 font-mono text-[10px] text-[#5EEAD4]">
                  @herald_bot
                </span>
              </div>

              {/* Layered Light Cards */}
              <div className="depth-layer-sm mt-3 space-y-2">
                {LIVE_PULSE_STEPS.map((step, i) => {
                  const isActive = i === pulseIdx;
                  return (
                    <div
                      key={step.node}
                      onClick={() => setPulseIdx(i)}
                      className={`cursor-pointer rounded-lg border px-3.5 py-2.5 transition-all duration-300 ${
                        isActive
                          ? 'border-[#E04F26] bg-white shadow-[0_8px_20px_rgba(224,79,38,0.1)]'
                          : 'border-[#E2E6EC] bg-white/75 opacity-75 hover:opacity-100'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-[10px] font-medium tracking-wider text-[#6B7280]">
                          {step.node}
                        </span>
                        <span
                          className={`rounded-full border px-2 py-0.5 font-mono text-[10px] font-medium ${step.badgeClass}`}
                        >
                          {step.badge}
                        </span>
                      </div>
                      <div className="mt-1 text-xs font-semibold text-[#111827]">{step.title}</div>
                      <div className="mt-0.5 text-[11px] text-[#4B5563]">{step.detail}</div>
                    </div>
                  );
                })}
              </div>

              {/* Foreground 3D Floating Telegram Gate */}
              <div className="depth-layer-lg mt-3 flex items-center justify-between gap-3 rounded-xl border border-[#CBD5E1] bg-white px-3.5 py-2.5 shadow-[0_12px_26px_rgba(15,23,42,0.08)]">
                <div className="flex min-w-0 items-center gap-2.5">
                  <CheckCircle size={17} weight="fill" className="shrink-0 text-[#0F766E]" />
                  <div className="min-w-0">
                    <div className="truncate font-mono text-[11px] font-semibold text-[#111827]">
                      {activePulse.badge} · Telegram Gate
                    </div>
                    <div className="truncate font-mono text-[10px] text-[#6B7280]">
                      0 rogue emails sent
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={onStartSimulation}
                  className="inline-flex shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-md bg-[#E04F26] px-3 py-1.5 font-mono text-[11px] font-medium text-white transition-colors hover:bg-[#C8411B]"
                >
                  <PaperPlaneTilt size={11} weight="fill" />
                  <span>Try Gate</span>
                </button>
              </div>
            </div>
          </div>

          {/* COL 3: Right Architectural Rail — Coverage, Telegram Commands & Guardrails */}
          <div className="hero-stagger flex flex-col justify-between gap-4 rounded-2xl border border-[#E2E6EC] bg-[#F8FAFC] p-5 lg:col-span-3">
            <div>
              <div className="flex items-center justify-between border-b border-[#E2E6EC] pb-2.5">
                <span className="font-mono text-[11px] font-semibold uppercase tracking-[0.07em] text-[#111827]">
                  Active Sources (15)
                </span>
                <span className="font-mono text-[10px] text-[#0F766E]">6h Cycle</span>
              </div>
              <div className="mt-3 flex flex-wrap gap-1.5">
                {HERO_CONNECTORS.map((src) => (
                  <span
                    key={src}
                    className="rounded border border-[#E2E6EC] bg-white px-2 py-1 font-mono text-[10px] font-medium text-[#374151]"
                  >
                    {src}
                  </span>
                ))}
              </div>
            </div>

            <div>
              <div className="border-b border-[#E2E6EC] pb-2 font-mono text-[11px] font-semibold uppercase tracking-[0.07em] text-[#111827]">
                Telegram Commands
              </div>
              <div className="mt-2.5 space-y-1.5">
                {HERO_TG_COMMANDS.map((item) => (
                  <div
                    key={item.cmd}
                    className="flex items-center justify-between rounded border border-[#E2E6EC] bg-white px-2.5 py-1.5 text-[11px]"
                  >
                    <code className="font-mono font-medium text-[#E04F26]">{item.cmd}</code>
                    <span className="text-[#4B5563]">{item.note}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-lg border border-[#A7F3D0] bg-[#ECFDF5] p-3">
              <div className="flex items-center gap-1.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-[#0F766E]">
                <ShieldCheck size={14} weight="bold" />
                <span>Safety Guardrails</span>
              </div>
              <p className="mt-1 text-[11px] leading-relaxed text-[#065F46]">
                `DRY_RUN=true` default, 90-day company cooldown, SQLite WAL backups, and zero open
                inbound ports.
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
