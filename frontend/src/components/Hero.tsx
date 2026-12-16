import { useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  ArrowUpRight,
  Broadcast,
  CheckCircle,
  PaperPlaneTilt,
  Play,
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
    badgeClass: 'border-[#D94E28]/40 bg-[#D94E28]/15 text-[#F68E6E]',
  },
  {
    node: '02 · FIT SCORING',
    title: '92 / 100 Match Score',
    detail: 'Python + Rust + AST runtime · above 75 threshold',
    badge: 'PROCEED',
    badgeClass: 'border-[#3D8B6E]/40 bg-[#1B5E4A]/30 text-[#7AD9B3]',
  },
  {
    node: '03 · VERIFICATION',
    title: 'alex@codemorph.dev',
    detail: 'Alex Rivera (CTO) · Hunter + Google MX verified (95%)',
    badge: '95% Conf',
    badgeClass: 'border-[#3D8B6E]/40 bg-[#1B5E4A]/30 text-[#7AD9B3]',
  },
  {
    node: '04 · TELEGRAM CONTROL',
    title: 'Card pushed to your phone',
    detail: 'Review draft, run /status, or tap [Approve & Send] to mail',
    badge: 'Telegram Gate',
    badgeClass: 'border-[#D9821E]/50 bg-[#D9821E]/20 text-[#F3B96B]',
  },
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
      delay: stagger(70),
    })
      .add(
        '.hero-3d-entry',
        {
          translateY: [24, 0],
          scale: [0.96, 1],
          opacity: [0, 1],
          duration: 850,
        },
        '-=620'
      )
      .add(
        counters,
        {
          connectors: 15,
          threshold: 75,
          words: 120,
          alerts: 10,
          duration: 1100,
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
        '-=700'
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
      rotateY: x * 10,
      rotateX: -y * 8,
      duration: 380,
      ease: 'outQuad',
    });
  };

  const handleStageMouseLeave = () => {
    const card = stageCardRef.current;
    if (!card) return;
    animate(card, {
      rotateY: -3,
      rotateX: 2,
      duration: 600,
      ease: 'outExpo',
    });
  };

  const activePulse = LIVE_PULSE_STEPS[pulseIdx];

  return (
    <section
      ref={heroRef}
      className="relative overflow-hidden border-b border-[#DFDAD0] bg-architectural-grid pt-8 pb-12 sm:pt-10 sm:pb-14"
    >
      <div className="mx-auto max-w-6xl px-5 sm:px-8">
        <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12 lg:gap-10">
          {/* LEFT: Clear Bot Purpose + Telegram Command Center + Single-Glance Metrics */}
          <div className="lg:col-span-7">
            <div className="hero-stagger inline-flex items-center gap-2 rounded-full border border-[#D4CFC4] bg-white px-3 py-1">
              <span className="h-2 w-2 rounded-full bg-[#D94E28] animate-soft-ring" />
              <span className="font-mono text-[11px] font-medium uppercase tracking-[0.07em] text-[#141311]">
                Herald · Autonomous Scout &amp; Telegram Outreach Bot
              </span>
            </div>

            <h1 className="hero-stagger mt-4 font-serif text-4xl font-normal leading-[1.05] tracking-[-0.028em] text-[#141311] sm:text-5xl lg:text-[3.3rem]">
              Herald finds startups &amp; roles, drafts the pitch, and{' '}
              <span className="italic text-[#D94E28]">runs from Telegram.</span>
            </h1>

            <p className="hero-stagger mt-4 max-w-xl text-sm leading-[1.65] text-[#58544D] sm:text-base">
              <strong className="font-semibold text-[#141311]">What Herald does:</strong> It sweeps
              15 job boards and early startup launches, scores each match against your resume,
              verifies founder emails, and pushes everything straight to your{' '}
              <strong className="font-semibold text-[#141311]">Telegram chat</strong>—where you
              get live updates, check stats &amp; logs, edit drafts, and send real emails with one tap.
            </p>

            {/* 3-Step Visual Strip */}
            <div className="hero-stagger mt-5 grid grid-cols-1 gap-2.5 sm:grid-cols-3">
              <div className="rounded-lg border border-[#DFDAD0] bg-white px-3.5 py-2.5">
                <div className="flex items-center gap-1.5 font-mono text-[10px] font-medium uppercase tracking-wider text-[#D94E28]">
                  <Broadcast size={13} weight="bold" />
                  <span>01 · Scouts 15 Feeds</span>
                </div>
                <p className="mt-1 text-xs font-medium text-[#141311]">
                  Ashby, Greenhouse, YC, HN, Product Hunt &amp; SEC Form D
                </p>
              </div>
              <div className="rounded-lg border border-[#DFDAD0] bg-white px-3.5 py-2.5">
                <div className="flex items-center gap-1.5 font-mono text-[10px] font-medium uppercase tracking-wider text-[#1B5E4A]">
                  <SlidersHorizontal size={13} weight="bold" />
                  <span>02 · Scores &amp; Drafts</span>
                </div>
                <p className="mt-1 text-xs font-medium text-[#141311]">
                  0–100 fit rubric + verified email + &lt;120w pitch
                </p>
              </div>
              <div className="rounded-lg border border-[#141311] bg-[#141311] px-3.5 py-2.5 text-white">
                <div className="flex items-center gap-1.5 font-mono text-[10px] font-medium uppercase tracking-wider text-[#F3B96B]">
                  <TelegramLogo size={13} weight="fill" />
                  <span>03 · Telegram Control</span>
                </div>
                <p className="mt-1 text-xs font-medium text-[#F4F0E8]">
                  Get alerts, run /status, edit &amp; send mail via chat
                </p>
              </div>
            </div>

            {/* Single-Glance Key Metrics Row */}
            <div className="hero-stagger mt-5 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
              <div className="rounded-lg border border-[#2B2925] bg-[#141311] px-3.5 py-3 text-[#F4F0E8]">
                <div data-metric="connectors" className="font-serif text-2xl leading-none text-white">
                  15
                </div>
                <div className="mt-1.5 font-mono text-[10px] uppercase tracking-wider text-[#A8A298]">
                  Discovery Feeds
                </div>
              </div>

              <div className="rounded-lg border border-[#DFDAD0] bg-white px-3.5 py-3">
                <div data-metric="threshold" className="font-serif text-2xl leading-none text-[#1B5E4A]">
                  ≥75
                </div>
                <div className="mt-1.5 font-mono text-[10px] uppercase tracking-wider text-[#58544D]">
                  Min Fit Gate /100
                </div>
              </div>

              <div className="rounded-lg border border-[#DFDAD0] bg-white px-3.5 py-3">
                <div data-metric="words" className="font-serif text-2xl leading-none text-[#141311]">
                  ≤120w
                </div>
                <div className="mt-1.5 font-mono text-[10px] uppercase tracking-wider text-[#58544D]">
                  Zero-Fluff Drafts
                </div>
              </div>

              <div className="rounded-lg border border-[#DFDAD0] bg-white px-3.5 py-3">
                <div data-metric="alerts" className="font-serif text-2xl leading-none text-[#D94E28]">
                  10/d
                </div>
                <div className="mt-1.5 font-mono text-[10px] uppercase tracking-wider text-[#58544D]">
                  Alert Cap · $0 VPS
                </div>
              </div>
            </div>

            {/* CTAs */}
            <div className="hero-stagger mt-6 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={onStartSimulation}
                className="inline-flex cursor-pointer items-center gap-2 rounded-md bg-[#D94E28] px-5 py-2.5 text-sm font-medium text-white shadow-[0_6px_18px_rgba(217,78,40,0.24)] transition-all hover:bg-[#C2421F] active:scale-[0.98]"
              >
                <Play size={14} weight="fill" />
                <span>Simulate Live Run</span>
                <ArrowRight size={14} weight="bold" />
              </button>

              <a
                href="#telegram"
                className="inline-flex items-center gap-2 rounded-md border border-[#D4CFC4] bg-white px-4 py-2.5 text-sm font-medium text-[#141311] transition-colors hover:border-[#141311]"
              >
                <TelegramLogo size={15} weight="fill" className="text-[#141311]" />
                <span>Telegram Console</span>
              </a>

              <a
                href={GITHUB_REPO_URL}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 rounded-md border border-[#141311] bg-[#141311] px-4 py-2.5 text-sm font-medium text-[#F4F0E8] transition-colors hover:bg-[#2C2C28]"
              >
                <span>GitHub</span>
                <ArrowUpRight size={14} weight="bold" />
              </a>
            </div>
          </div>

          {/* RIGHT: 3D Perspective Herald + Telegram Telemetry Stage */}
          <div
            className="hero-3d-entry perspective-stage lg:col-span-5"
            onMouseMove={handleStageMouseMove}
            onMouseLeave={handleStageMouseLeave}
          >
            <div
              ref={stageCardRef}
              style={{ transform: 'rotateY(-3deg) rotateX(2deg)' }}
              className="preserve-3d relative rounded-2xl border border-[#2B2925] bg-dark-studio-grid p-5 text-[#F4F0E8] shadow-[0_24px_50px_rgba(20,19,17,0.18)]"
            >
              <div className="flex items-center justify-between border-b border-[#2B2925] pb-3.5">
                <div className="flex items-center gap-2">
                  <span className="h-2 w-2 rounded-full bg-[#D94E28] animate-soft-ring" />
                  <span className="font-mono text-[11px] uppercase tracking-[0.07em] text-[#D7D2C8]">
                    Herald · Live Pocket Loop
                  </span>
                </div>
                <span className="rounded border border-[#32302B] bg-[#1F1D1A] px-2 py-0.5 font-mono text-[10px] text-[#7AD9B3]">
                  @herald_bot
                </span>
              </div>

              <div className="depth-layer-sm mt-4 space-y-2">
                {LIVE_PULSE_STEPS.map((step, i) => {
                  const isActive = i === pulseIdx;
                  return (
                    <div
                      key={step.node}
                      onClick={() => setPulseIdx(i)}
                      className={`cursor-pointer rounded-lg border px-3.5 py-2.5 transition-all duration-300 ${
                        isActive
                          ? 'border-[#D94E28] bg-[#211E1B] shadow-[0_8px_20px_rgba(0,0,0,0.35)]'
                          : 'border-[#292723] bg-[#191815]/85 opacity-70 hover:opacity-100'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-[10px] tracking-wider text-[#A8A298]">
                          {step.node}
                        </span>
                        <span
                          className={`rounded-full border px-2 py-0.5 font-mono text-[10px] ${step.badgeClass}`}
                        >
                          {step.badge}
                        </span>
                      </div>
                      <div className="mt-1 text-xs font-semibold text-white">{step.title}</div>
                      <div className="mt-0.5 text-[11px] text-[#A8A298]">{step.detail}</div>
                    </div>
                  );
                })}
              </div>

              {/* Foreground 3D Floating Telegram Gate */}
              <div className="depth-layer-lg mt-4 flex items-center justify-between rounded-xl border border-[#3B3730] bg-[#1D1B18] px-4 py-3 shadow-[0_14px_30px_rgba(0,0,0,0.45)]">
                <div className="flex items-center gap-2.5">
                  <CheckCircle size={17} weight="fill" className="text-[#4DC294]" />
                  <div>
                    <div className="font-mono text-[11px] font-medium text-white">
                      {activePulse.badge} · Controlled via Telegram
                    </div>
                    <div className="font-mono text-[10px] text-[#A8A298]">
                      /status · /discover · /sent_today · [Approve &amp; Send]
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={onStartSimulation}
                  className="inline-flex cursor-pointer items-center gap-1 rounded bg-[#D94E28] px-2.5 py-1.5 font-mono text-[10px] font-medium text-white transition-colors hover:bg-[#C2421F]"
                >
                  <PaperPlaneTilt size={11} weight="fill" />
                  <span>Try Gate</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
