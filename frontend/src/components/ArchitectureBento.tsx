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
      <section ref={archRef} id="architecture" className="border-b border-[#E2E6EC] bg-[#F4F6F9] py-12 sm:py-14">
        <div className="mx-auto max-w-[1540px] px-4 sm:px-8 lg:px-10">
          <div className="arch-bento-card mb-7 flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
            <div className="max-w-xl">
              <p className="font-mono text-xs font-medium uppercase tracking-[0.08em] text-[#E04F26]">
                System Architecture
              </p>
              <h2 className="mt-1 font-serif text-3xl font-normal tracking-[-0.02em] text-[#111827] sm:text-4xl">
                Engineered for precision, not cold-email volume.
              </h2>
            </div>
            <p className="max-w-md text-sm leading-relaxed text-[#4B5563]">
              Autonomous research is strictly decoupled from email delivery—capping output at 10
              curated matches a day.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
            {/* Card 1: Isolated Send Boundary (Crisp Architectural White + Amber/Emerald Flow) */}
            <div className="arch-bento-card rounded-xl border border-[#CBD5E1] bg-white p-6 transition-transform duration-300 hover:-translate-y-0.5 sm:p-7 lg:col-span-7">
              <div className="flex items-center justify-between">
                <span className="inline-flex h-8 w-8 items-center justify-center rounded-md bg-[#E04F26] text-white">
                  <LockKey size={16} weight="bold" />
                </span>
                <span className="rounded-full bg-[#FEF3C7] px-2.5 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-[#92400E]">
                  Human-in-the-Loop Gate
                </span>
              </div>

              <h3 className="mt-4 font-serif text-2xl font-normal text-[#111827]">
                Isolated Email Execution Boundary
              </h3>
              <p className="mt-2 text-sm leading-[1.65] text-[#4B5563]">
                The LLM evaluates fit and drafts text, but holds zero autonomous send permission.
                Execution halts at LangGraph&apos;s <code className="font-mono text-xs text-[#111827]">interrupt()</code>,
                checkpoints state via <code className="font-mono text-xs text-[#111827]">SqliteSaver</code>, and resumes SMTP
                only when you tap <strong>Approve &amp; Send</strong> in Telegram.
              </p>

              <div className="mt-5 flex flex-wrap items-center gap-2 border-t border-[#ECEFF4] pt-4 font-mono text-[11px]">
                <span className="rounded border border-[#E2E6EC] bg-[#F8FAFC] px-2.5 py-1 font-medium text-[#111827]">
                  draft_outreach
                </span>
                <span className="text-[#6B7280]">→</span>
                <span className="rounded border border-[#FDE68A] bg-[#FEF3C7] px-2.5 py-1 font-medium text-[#92400E]">
                  interrupt() [SQLite]
                </span>
                <span className="text-[#6B7280]">→</span>
                <span className="rounded border border-[#A7F3D0] bg-[#ECFDF5] px-2.5 py-1 font-medium text-[#0F766E]">
                  Command(resume) → SMTP
                </span>
              </div>
            </div>

            {/* Card 2: Multi-Provider LLM Gateway */}
            <div className="arch-bento-card rounded-xl border border-[#E2E6EC] bg-white p-6 transition-transform duration-300 hover:-translate-y-0.5 sm:p-7 lg:col-span-5">
              <div className="flex items-center justify-between">
                <span className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-[#E2E6EC] bg-[#F4F6F9] text-[#111827]">
                  <Cpu size={16} weight="bold" />
                </span>
                <span className="rounded-full bg-[#0F766E]/10 px-2.5 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-[#0F766E]">
                  3 Gateways
                </span>
              </div>

              <h3 className="mt-4 font-serif text-2xl font-normal text-[#111827]">
                Provider-Agnostic AI Gateway
              </h3>
              <p className="mt-2 text-sm leading-[1.65] text-[#4B5563]">
                Routes scoring and drafting through TokenRouter (<code className="font-mono text-xs text-[#111827]">z-ai/glm-5.3-flash</code>)
                with drop-in failover to OpenRouter (<code className="font-mono text-xs text-[#111827]">deepseek-chat</code>)
                and Groq (<code className="font-mono text-xs text-[#111827]">gpt-oss-120b</code>).
              </p>

              <div className="mt-5 space-y-1.5 border-t border-[#ECEFF4] pt-4 font-mono text-xs">
                <div className="flex items-center justify-between">
                  <span className="text-[#4B5563]">Primary</span>
                  <span className="font-medium text-[#111827]">TOKENROUTER_API_KEY</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-[#4B5563]">Failover</span>
                  <span className="font-medium text-[#111827]">OPENROUTER / GROQ</span>
                </div>
              </div>
            </div>

            {/* Card 3: Zero Inbound Ports */}
            <div className="arch-bento-card rounded-xl border border-[#E2E6EC] bg-white p-6 transition-transform duration-300 hover:-translate-y-0.5 sm:p-7 lg:col-span-5">
              <div className="flex items-center justify-between">
                <span className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-[#E2E6EC] bg-[#F4F6F9] text-[#111827]">
                  <ShieldCheck size={16} weight="bold" />
                </span>
                <span className="font-mono text-[11px] font-semibold text-[#E04F26]">
                  0 Inbound Ports
                </span>
              </div>

              <h3 className="mt-4 font-serif text-2xl font-normal text-[#111827]">
                Zero-Port Long-Polling
              </h3>
              <p className="mt-2 text-sm leading-[1.65] text-[#4B5563]">
                Telegram runs over outbound <code className="font-mono text-xs text-[#111827]">getUpdates</code> polling
                and Gmail sends over outbound TLS—requiring no public IP, domain, webhook, or SSL
                certificate.
              </p>
            </div>

            {/* Card 4: SQLite, Follow-ups & $0/mo Heartbeat */}
            <div className="arch-bento-card rounded-xl border border-[#E2E6EC] bg-white p-6 transition-transform duration-300 hover:-translate-y-0.5 sm:p-7 lg:col-span-7">
              <div className="flex items-center justify-between">
                <span className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-[#E2E6EC] bg-[#F4F6F9] text-[#111827]">
                  <Database size={16} weight="bold" />
                </span>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[#0F766E] px-2.5 py-0.5 font-mono text-[10px] font-medium text-white">
                  <Pulse size={12} weight="bold" />
                  <span>Oracle Always Free Ready</span>
                </span>
              </div>

              <h3 className="mt-4 font-serif text-2xl font-normal text-[#111827]">
                SQLite Memory, 5-Day Follow-Ups &amp; Anti-Idle Pulse
              </h3>
              <p className="mt-2 text-sm leading-[1.65] text-[#4B5563]">
                WAL-mode SQLite (<code className="font-mono text-xs text-[#111827]">data/outreach.db</code>) tracks
                deduplicated URLs, enforces a 90-day company cooldown, writes snapshots to{' '}
                <code className="font-mono text-xs text-[#111827]">data/backups/</code>, and triggers 5–7 day
                follow-up check-ins plus a 4-hour <code className="font-mono text-xs text-[#111827]">heartbeat.py</code> pulse.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Dual-Track Discovery Matrix */}
      <section ref={sourcesRef} id="sources" className="border-b border-[#E2E6EC] bg-white py-12 sm:py-14">
        <div className="mx-auto max-w-[1540px] px-4 sm:px-8 lg:px-10">
          <div className="source-track-card mb-7 flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
            <div className="max-w-xl">
              <p className="font-mono text-xs font-medium uppercase tracking-[0.08em] text-[#E04F26]">
                Dual-Track Discovery
              </p>
              <h2 className="mt-1 font-serif text-3xl font-normal tracking-[-0.02em] text-[#111827] sm:text-4xl">
                Open roles on ATS boards. Unlisted startups before they post.
              </h2>
            </div>
            <p className="max-w-md text-sm leading-relaxed text-[#4B5563]">
              Retargeting takes zero code edits—configure board slugs, YC batches, RSS feeds, and
              watchlist startups in <code className="font-mono text-xs text-[#111827]">user_profile.yaml</code>.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            {DISCOVERY_TRACKS.map((group, idx) => (
              <div
                key={group.track}
                className="source-track-card flex flex-col justify-between rounded-xl border border-[#E2E6EC] bg-[#F8FAFC] p-6 sm:p-7"
              >
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <h3 className="font-serif text-2xl font-normal text-[#111827]">
                      {group.track}
                    </h3>
                    <span
                      className={`rounded-full px-3 py-0.5 font-mono text-[10px] font-medium uppercase tracking-wider text-white ${
                        idx === 0 ? 'bg-[#0F766E]' : 'bg-[#E04F26]'
                      }`}
                    >
                      {group.badge}
                    </span>
                  </div>

                  <p className="mt-2 text-sm leading-relaxed text-[#4B5563]">{group.description}</p>

                  <div className="mt-5 divide-y divide-[#ECEFF4] rounded-lg border border-[#E2E6EC] bg-white">
                    {group.sources.map((src) => (
                      <div
                        key={src.name}
                        className="grid grid-cols-1 gap-1 px-4 py-2.5 sm:grid-cols-12 sm:items-baseline sm:gap-3"
                      >
                        <div className="font-mono text-xs font-semibold text-[#111827] sm:col-span-4">
                          {src.name}
                        </div>
                        <div className="text-xs text-[#4B5563] sm:col-span-8">{src.detail}</div>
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
