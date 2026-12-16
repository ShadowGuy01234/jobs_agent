import { useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  ArrowUpRight,
  CheckCircle,
  PaperPlaneTilt,
  Play,
  TelegramLogo,
} from '@phosphor-icons/react';
import { animate, createTimeline, stagger } from 'animejs';
import { GITHUB_REPO_URL } from '../data/simulationData';

interface HeroProps {
  onStartSimulation: () => void;
}

const HERO_STAGES = [
  {
    step: '01 · DISCOVER',
    title: 'CodeMorph AI (YC W25 · Launch HN)',
    detail: 'Sweeps Ashby, Greenhouse, YC, HN, Product Hunt & SEC EDGAR',
    tag: 'Track B',
  },
  {
    step: '02 · SCORE & VERIFY',
    title: '92 / 100 Fit · alex@codemorph.dev',
    detail: 'Scored against resume · Hunter + MX verified (95% conf)',
    tag: 'PROCEED',
  },
  {
    step: '03 · TELEGRAM CONTROL',
    title: 'Draft & controls pushed to chat',
    detail: 'Check /status, edit body, or tap [Approve & Send] via Gmail SMTP',
    tag: 'interrupt()',
  },
];

export function Hero({ onStartSimulation }: HeroProps) {
  const heroRef = useRef<HTMLElement | null>(null);
  const stageCardRef = useRef<HTMLDivElement | null>(null);
  const [activeIdx, setActiveIdx] = useState(0);

  useEffect(() => {
    const root = heroRef.current;
    if (!root) return;

    const counters = { connectors: 0, threshold: 0, words: 0, alerts: 0 };
    const tl = createTimeline({
      defaults: { ease: 'outExpo', duration: 760 },
    });

    tl.add('.hero-stagger', {
      translateY: [18, 0],
      opacity: [0, 1],
      delay: stagger(75),
    })
      .add(
        '.hero-3d-entry',
        {
          translateY: [22, 0],
          scale: [0.97, 1],
          opacity: [0, 1],
          duration: 840,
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
      setActiveIdx((prev) => (prev + 1) % HERO_STAGES.length);
    }, 2600);
    return () => window.clearInterval(timer);
  }, []);

  const handleStageMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const card = stageCardRef.current;
    if (!card) return;
    const rect = card.getBoundingClientRect();
    const x = (e.clientX - rect.left) / rect.width - 0.5;
    const y = (e.clientY - rect.top) / rect.height - 0.5;
    animate(card, {
      rotateY: x * 8,
      rotateX: -y * 6,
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

  return (
    <section
      ref={heroRef}
      className="relative overflow-hidden border-b border-white/10 bg-navy-grid pt-10 pb-12 sm:pt-12 sm:pb-14 lg:pt-14 lg:pb-16"
    >
      <div className="mx-auto max-w-[1480px] px-5 sm:px-8 lg:px-12">
        <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12 lg:gap-14">
          {/* LEFT: Calm, High-Contrast Navy -> White -> Hot Pink Hierarchy */}
          <div className="lg:col-span-6">
            <div className="hero-stagger inline-flex items-center gap-2 rounded-full border border-white/15 bg-[#172754] px-3.5 py-1">
              <span className="h-2 w-2 rounded-full bg-[#FF3D8B] animate-soft-ring" />
              <span className="font-mono text-[11px] font-medium uppercase tracking-[0.08em] text-white/90">
                Herald · Autonomous Scout &amp; Telegram Bot
              </span>
            </div>

            <h1 className="hero-stagger mt-5 font-serif text-4xl font-normal leading-[1.05] tracking-[-0.028em] text-white sm:text-5xl xl:text-[3.55rem]">
              Herald scouts startups &amp; roles, drafts the pitch, and{' '}
              <span className="italic text-[#FF3D8B]">runs from Telegram.</span>
            </h1>

            <p className="hero-stagger mt-5 max-w-xl text-base leading-[1.7] text-white/80">
              Sweeps 15 job boards and early launch feeds, scores every match against your resume,
              verifies founder emails, and pushes everything straight to your{' '}
              <strong className="font-semibold text-white">Telegram chat</strong>—where you track
              metrics, edit drafts, and dispatch real Gmail SMTP outreach with one tap.
            </p>

            {/* Clean Single-Glance Metric Strip (Low Visual Noise) */}
            <div className="hero-stagger mt-7 grid grid-cols-2 divide-y divide-white/10 overflow-hidden rounded-xl border border-white/15 bg-[#15234B]/90 sm:grid-cols-4 sm:divide-x sm:divide-y-0">
              <div className="px-4 py-3.5">
                <div data-metric="connectors" className="font-serif text-2xl leading-none text-white">
                  15
                </div>
                <div className="mt-1.5 font-mono text-[10px] uppercase tracking-wider text-white/65">
                  Discovery Feeds
                </div>
              </div>

              <div className="px-4 py-3.5">
                <div data-metric="threshold" className="font-serif text-2xl leading-none text-white">
                  ≥75
                </div>
                <div className="mt-1.5 font-mono text-[10px] uppercase tracking-wider text-white/65">
                  Min Fit Gate
                </div>
              </div>

              <div className="px-4 py-3.5">
                <div data-metric="words" className="font-serif text-2xl leading-none text-white">
                  ≤120w
                </div>
                <div className="mt-1.5 font-mono text-[10px] uppercase tracking-wider text-white/65">
                  Draft Length
                </div>
              </div>

              <div className="px-4 py-3.5">
                <div data-metric="alerts" className="font-serif text-2xl leading-none text-[#FF3D8B]">
                  10/d
                </div>
                <div className="mt-1.5 font-mono text-[10px] uppercase tracking-wider text-white/65">
                  Alert Cap · $0 VPS
                </div>
              </div>
            </div>

            {/* Clean Action Row */}
            <div className="hero-stagger mt-7 flex flex-wrap items-center gap-3.5">
              <button
                type="button"
                onClick={onStartSimulation}
                className="inline-flex cursor-pointer items-center gap-2 rounded-md bg-[#FF3D8B] px-5 py-3 text-sm font-semibold text-white shadow-[0_10px_24px_rgba(255,61,139,0.3)] transition-all hover:bg-[#E02E78] active:scale-[0.98]"
              >
                <Play size={14} weight="fill" />
                <span>Simulate Live Run</span>
                <ArrowRight size={14} weight="bold" />
              </button>

              <a
                href={GITHUB_REPO_URL}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 rounded-md bg-white px-5 py-3 text-sm font-semibold text-[#0F1B3D] transition-colors hover:bg-white/90"
              >
                <span>View on GitHub</span>
                <ArrowUpRight size={14} weight="bold" />
              </a>

              <a
                href="#telegram"
                className="inline-flex items-center gap-1.5 px-2 py-2 text-sm font-medium text-white/85 transition-colors hover:text-[#FF3D8B]"
              >
                <TelegramLogo size={16} weight="fill" />
                <span>Telegram Console</span>
              </a>
            </div>
          </div>

          {/* RIGHT: Single Clean White 3D Stage Floating Over Navy */}
          <div
            className="hero-3d-entry perspective-stage lg:col-span-6"
            onMouseMove={handleStageMouseMove}
            onMouseLeave={handleStageMouseLeave}
          >
            <div
              ref={stageCardRef}
              style={{ transform: 'rotateY(-2deg) rotateX(1.5deg)' }}
              className="preserve-3d relative rounded-2xl border border-white/20 bg-white p-5 text-[#0F1B3D] shadow-[0_28px_60px_rgba(6,11,28,0.45)] sm:p-6"
            >
              {/* Clean Navy Card Header */}
              <div className="flex items-center justify-between rounded-xl bg-[#0F1B3D] px-4 py-3 text-white">
                <div className="flex items-center gap-2.5">
                  <span className="h-2 w-2 rounded-full bg-[#FF3D8B] animate-soft-ring" />
                  <span className="font-mono text-xs font-medium tracking-wide">
                    Herald · Pocket Pipeline
                  </span>
                </div>
                <span className="rounded-full bg-white/10 px-2.5 py-0.5 font-mono text-[10px] text-white/85">
                  @herald_bot
                </span>
              </div>

              {/* 3 Spacious Pipeline Beats */}
              <div className="depth-layer-sm mt-4 space-y-2.5">
                {HERO_STAGES.map((item, idx) => {
                  const active = idx === activeIdx;
                  return (
                    <div
                      key={item.step}
                      onClick={() => setActiveIdx(idx)}
                      className={`cursor-pointer rounded-xl border px-4 py-3.5 transition-all duration-300 ${
                        active
                          ? 'border-[#FF3D8B] bg-[#FFF5F9] shadow-[0_6px_18px_rgba(255,61,139,0.1)]'
                          : 'border-[#E2E8F0] bg-[#F8FAFC] hover:border-[#0F1B3D]/30'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-3">
                        <span className="font-mono text-[10px] font-semibold tracking-wider text-[#0F1B3D]/60">
                          {item.step}
                        </span>
                        <span
                          className={`rounded-full px-2.5 py-0.5 font-mono text-[10px] font-semibold ${
                            active
                              ? 'bg-[#FF3D8B] text-white'
                              : 'bg-[#0F1B3D]/8 text-[#0F1B3D]'
                          }`}
                        >
                          {item.tag}
                        </span>
                      </div>
                      <div className="mt-1 text-sm font-semibold text-[#0F1B3D]">{item.title}</div>
                      <div className="mt-0.5 text-xs text-[#475569]">{item.detail}</div>
                    </div>
                  );
                })}
              </div>

              {/* Foreground 3D Gate Footer */}
              <div className="depth-layer-lg mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-4 py-3">
                <div className="flex items-center gap-2.5">
                  <CheckCircle size={18} weight="fill" className="shrink-0 text-[#0F1B3D]" />
                  <div>
                    <div className="font-mono text-xs font-semibold text-[#0F1B3D]">
                      Zero autonomous sends · DRY_RUN ready
                    </div>
                    <div className="font-mono text-[11px] text-[#64748B]">
                      /status · /sent_today · /discover · [Approve &amp; Send]
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={onStartSimulation}
                  className="inline-flex shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-md bg-[#0F1B3D] px-3.5 py-2 font-mono text-xs font-medium text-white transition-colors hover:bg-[#FF3D8B]"
                >
                  <PaperPlaneTilt size={12} weight="fill" />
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
