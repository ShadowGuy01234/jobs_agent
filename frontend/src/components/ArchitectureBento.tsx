import { useRef } from 'react';
import { Cpu, Database, LockKey, Pulse, ShieldCheck } from '@phosphor-icons/react';
import { DISCOVERY_TRACKS } from '../data/simulationData';
import { useScrollReveal } from '../hooks/useScrollReveal';

export function ArchitectureBento() {
  const archRef = useRef<HTMLElement | null>(null);
  const sourcesRef = useRef<HTMLElement | null>(null);

  useScrollReveal(archRef, {
    selector: '.arch-bento-card',
    translateY: 26,
    scaleFrom: 0.98,
    staggerMs: 85,
    duration: 640,
    threshold: 0.14,
  });

  useScrollReveal(sourcesRef, {
    selector: '.source-track-card',
    translateY: 26,
    scaleFrom: 0.985,
    staggerMs: 110,
    duration: 660,
    threshold: 0.14,
  });

  return (
    <>
      {/* Architecture Bento Section */}
      <section ref={archRef} id="architecture" className="border-b border-[#DDE3EE] bg-[#F4F6FA] py-12 sm:py-14">
        <div className="mx-auto max-w-[1480px] px-5 sm:px-8 lg:px-12">
          <div className="arch-bento-card mb-7 flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
            <div className="max-w-xl">
              <p className="font-mono text-xs font-semibold uppercase tracking-[0.08em] text-[#FF3D8B]">
                System Architecture
              </p>
              <h2 className="mt-1 font-serif text-3xl font-normal tracking-[-0.02em] text-[#0F1B3D] sm:text-4xl">
                Engineered for precision, not cold-email volume.
              </h2>
            </div>
            <p className="max-w-md text-sm leading-relaxed text-[#475569]">
              Autonomous research is strictly decoupled from email delivery—capping output at 10
              curated matches a day.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
            {/* Card 1: Navy Anchor — Isolated Send Boundary */}
            <div className="arch-bento-card rounded-xl bg-[#0F1B3D] p-6 text-white transition-transform duration-300 hover:-translate-y-0.5 sm:p-7 lg:col-span-7">
              <div className="flex items-center justify-between">
                <span className="inline-flex h-8 w-8 items-center justify-center rounded-md bg-[#FF3D8B] text-white">
                  <LockKey size={16} weight="bold" />
                </span>
                <span className="rounded-full bg-white/10 px-2.5 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-white">
                  Human-in-the-Loop Gate
                </span>
              </div>

              <h3 className="mt-4 font-serif text-2xl font-normal text-white">
                Isolated Email Execution Boundary
              </h3>
              <p className="mt-2 text-sm leading-[1.65] text-white/80">
                The LLM evaluates fit and drafts text, but holds zero autonomous send permission.
                Execution halts at LangGraph&apos;s <code className="font-mono text-xs text-white">interrupt()</code>,
                checkpoints state via <code className="font-mono text-xs text-white">SqliteSaver</code>, and resumes SMTP
                only when you tap <strong>Approve &amp; Send</strong> in Telegram.
              </p>

              <div className="mt-5 flex flex-wrap items-center gap-2 border-t border-white/15 pt-4 font-mono text-[11px]">
                <span className="rounded border border-white/15 bg-[#172754] px-2.5 py-1 font-medium text-white">
                  draft_outreach
                </span>
                <span className="text-white/50">→</span>
                <span className="rounded border border-[#FF3D8B]/50 bg-[#FF3D8B]/20 px-2.5 py-1 font-medium text-white">
                  interrupt() [SQLite]
                </span>
                <span className="text-white/50">→</span>
                <span className="rounded bg-white px-2.5 py-1 font-semibold text-[#0F1B3D]">
                  Command(resume) → SMTP
                </span>
              </div>
            </div>

            {/* Card 2: Multi-Provider LLM Gateway */}
            <div className="arch-bento-card rounded-xl border border-[#DDE3EE] bg-white p-6 transition-transform duration-300 hover:-translate-y-0.5 sm:p-7 lg:col-span-5">
              <div className="flex items-center justify-between">
                <span className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-[#DDE3EE] bg-[#F4F6FA] text-[#0F1B3D]">
                  <Cpu size={16} weight="bold" />
                </span>
                <span className="rounded-full bg-[#FFF5F9] px-2.5 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-[#FF3D8B]">
                  3 Gateways
                </span>
              </div>

              <h3 className="mt-4 font-serif text-2xl font-normal text-[#0F1B3D]">
                Provider-Agnostic AI Gateway
              </h3>
              <p className="mt-2 text-sm leading-[1.65] text-[#475569]">
                Routes scoring and drafting through TokenRouter (<code className="font-mono text-xs text-[#0F1B3D]">z-ai/glm-5.3-flash</code>)
                with drop-in failover to OpenRouter (<code className="font-mono text-xs text-[#0F1B3D]">deepseek-chat</code>)
                and Groq (<code className="font-mono text-xs text-[#0F1B3D]">gpt-oss-120b</code>).
              </p>

              <div className="mt-5 space-y-1.5 border-t border-[#E2E8F0] pt-4 font-mono text-xs">
                <div className="flex items-center justify-between">
                  <span className="text-[#475569]">Primary</span>
                  <span className="font-medium text-[#0F1B3D]">TOKENROUTER_API_KEY</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-[#475569]">Failover</span>
                  <span className="font-medium text-[#0F1B3D]">OPENROUTER / GROQ</span>
                </div>
              </div>
            </div>

            {/* Card 3: Zero Inbound Ports */}
            <div className="arch-bento-card rounded-xl border border-[#DDE3EE] bg-white p-6 transition-transform duration-300 hover:-translate-y-0.5 sm:p-7 lg:col-span-5">
              <div className="flex items-center justify-between">
                <span className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-[#DDE3EE] bg-[#F4F6FA] text-[#0F1B3D]">
                  <ShieldCheck size={16} weight="bold" />
                </span>
                <span className="font-mono text-[11px] font-semibold text-[#FF3D8B]">
                  0 Inbound Ports
                </span>
              </div>

              <h3 className="mt-4 font-serif text-2xl font-normal text-[#0F1B3D]">
                Zero-Port Long-Polling
              </h3>
              <p className="mt-2 text-sm leading-[1.65] text-[#475569]">
                Telegram runs over outbound <code className="font-mono text-xs text-[#0F1B3D]">getUpdates</code> polling
                and Gmail sends over outbound TLS—requiring no public IP, domain, webhook, or SSL
                certificate.
              </p>
            </div>

            {/* Card 4: SQLite, Follow-ups & $0/mo Heartbeat */}
            <div className="arch-bento-card rounded-xl border border-[#DDE3EE] bg-white p-6 transition-transform duration-300 hover:-translate-y-0.5 sm:p-7 lg:col-span-7">
              <div className="flex items-center justify-between">
                <span className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-[#DDE3EE] bg-[#F4F6FA] text-[#0F1B3D]">
                  <Database size={16} weight="bold" />
                </span>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[#0F1B3D] px-2.5 py-0.5 font-mono text-[10px] font-medium text-white">
                  <Pulse size={12} weight="bold" className="text-[#FF3D8B]" />
                  <span>Oracle Always Free Ready</span>
                </span>
              </div>

              <h3 className="mt-4 font-serif text-2xl font-normal text-[#0F1B3D]">
                SQLite Memory, 5-Day Follow-Ups &amp; Anti-Idle Pulse
              </h3>
              <p className="mt-2 text-sm leading-[1.65] text-[#475569]">
                WAL-mode SQLite (<code className="font-mono text-xs text-[#0F1B3D]">data/outreach.db</code>) tracks
                deduplicated URLs, enforces a 90-day company cooldown, writes snapshots to{' '}
                <code className="font-mono text-xs text-[#0F1B3D]">data/backups/</code>, and triggers 5–7 day
                follow-up check-ins plus a 4-hour <code className="font-mono text-xs text-[#0F1B3D]">heartbeat.py</code> pulse.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Dual-Track Discovery Matrix */}
      <section ref={sourcesRef} id="sources" className="border-b border-[#DDE3EE] bg-white py-12 sm:py-14">
        <div className="mx-auto max-w-[1480px] px-5 sm:px-8 lg:px-12">
          <div className="source-track-card mb-7 flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
            <div className="max-w-xl">
              <p className="font-mono text-xs font-semibold uppercase tracking-[0.08em] text-[#FF3D8B]">
                Dual-Track Discovery
              </p>
              <h2 className="mt-1 font-serif text-3xl font-normal tracking-[-0.02em] text-[#0F1B3D] sm:text-4xl">
                Open roles on ATS boards. Unlisted startups before they post.
              </h2>
            </div>
            <p className="max-w-md text-sm leading-relaxed text-[#475569]">
              Retargeting takes zero code edits—configure board slugs, YC batches, RSS feeds, and
              watchlist startups in <code className="font-mono text-xs text-[#0F1B3D]">user_profile.yaml</code>.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            {DISCOVERY_TRACKS.map((group, idx) => (
              <div
                key={group.track}
                className="source-track-card flex flex-col justify-between rounded-xl border border-[#DDE3EE] bg-[#F8FAFC] p-6 sm:p-7"
              >
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <h3 className="font-serif text-2xl font-normal text-[#0F1B3D]">
                      {group.track}
                    </h3>
                    <span
                      className={`rounded-full px-3 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-white ${
                        idx === 0 ? 'bg-[#0F1B3D]' : 'bg-[#FF3D8B]'
                      }`}
                    >
                      {group.badge}
                    </span>
                  </div>

                  <p className="mt-2 text-sm leading-relaxed text-[#475569]">{group.description}</p>

                  <div className="mt-5 divide-y divide-[#E2E8F0] rounded-lg border border-[#DDE3EE] bg-white">
                    {group.sources.map((src) => (
                      <div
                        key={src.name}
                        className="grid grid-cols-1 gap-1 px-4 py-2.5 sm:grid-cols-12 sm:items-baseline sm:gap-3"
                      >
                        <div className="font-mono text-xs font-semibold text-[#0F1B3D] sm:col-span-4">
                          {src.name}
                        </div>
                        <div className="text-xs text-[#475569] sm:col-span-8">{src.detail}</div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>
    </>
  );
}
