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
      <section ref={archRef} id="architecture" className="border-b border-[#E2E6EC] bg-[#F4F6F9] py-14 sm:py-16">
        <div className="mx-auto max-w-6xl px-5 sm:px-8">
          <div className="arch-bento-card mb-8 flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
            <div className="max-w-xl">
              <p className="font-mono text-xs font-medium uppercase tracking-[0.08em] text-[#E04F26]">
                System Architecture
              </p>
              <h2 className="mt-1.5 font-serif text-3xl font-normal tracking-[-0.02em] text-[#0F1115] sm:text-4xl">
                Engineered for precision, not cold-email volume.
              </h2>
            </div>
            <p className="max-w-sm text-sm leading-relaxed text-[#4B5262]">
              Autonomous research is strictly decoupled from email delivery—capping output at 10
              curated matches a day.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
            {/* Card 1: Carbon Anchor — Isolated Send Boundary */}
            <div className="arch-bento-card rounded-xl border border-[#232730] bg-[#0F1115] p-6 text-white transition-transform duration-300 hover:-translate-y-0.5 sm:p-7 lg:col-span-7">
              <div className="flex items-center justify-between">
                <span className="inline-flex h-8 w-8 items-center justify-center rounded-md bg-[#E04F26] text-white">
                  <LockKey size={16} weight="bold" />
                </span>
                <span className="rounded-full bg-[#F59E0B]/20 px-2.5 py-0.5 font-mono text-[10px] font-medium uppercase tracking-wider text-[#FCD34D]">
                  Human-in-the-Loop Gate
                </span>
              </div>

              <h3 className="mt-4 font-serif text-2xl font-normal text-white">
                Isolated Email Execution Boundary
              </h3>
              <p className="mt-2 text-sm leading-[1.65] text-[#D1D5DB]">
                The LLM evaluates fit and drafts text, but holds zero autonomous send permission.
                Execution halts at LangGraph&apos;s <code className="font-mono text-xs text-white">interrupt()</code>,
                checkpoints state via <code className="font-mono text-xs text-white">SqliteSaver</code>, and resumes SMTP
                only when you tap <strong>Approve &amp; Send</strong> in Telegram.
              </p>

              <div className="mt-5 flex flex-wrap items-center gap-2 border-t border-[#232730] pt-4 font-mono text-[11px]">
                <span className="rounded border border-[#2C313C] bg-[#171A21] px-2.5 py-1 text-white">
                  draft_outreach
                </span>
                <span className="text-[#767E8F]">→</span>
                <span className="rounded border border-[#F59E0B]/40 bg-[#F59E0B]/15 px-2.5 py-1 text-[#FCD34D]">
                  interrupt() [SQLite]
                </span>
                <span className="text-[#767E8F]">→</span>
                <span className="rounded border border-[#10B981]/40 bg-[#0F766E]/35 px-2.5 py-1 text-[#5EEAD4]">
                  Command(resume) → SMTP
                </span>
              </div>
            </div>

            {/* Card 2: Multi-Provider LLM Gateway */}
            <div className="arch-bento-card rounded-xl border border-[#E2E6EC] bg-white p-6 transition-transform duration-300 hover:-translate-y-0.5 sm:p-7 lg:col-span-5">
              <div className="flex items-center justify-between">
                <span className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-[#E2E6EC] bg-[#F4F6F9] text-[#0F1115]">
                  <Cpu size={16} weight="bold" />
                </span>
                <span className="rounded-full bg-[#0F766E]/10 px-2.5 py-0.5 font-mono text-[10px] font-medium uppercase tracking-wider text-[#0F766E]">
                  3 Gateways
                </span>
              </div>

              <h3 className="mt-4 font-serif text-2xl font-normal text-[#0F1115]">
                Provider-Agnostic AI Gateway
              </h3>
              <p className="mt-2 text-sm leading-[1.65] text-[#4B5262]">
                Routes scoring and drafting through TokenRouter (<code className="font-mono text-xs text-[#0F1115]">z-ai/glm-5.3-flash</code>)
                with drop-in failover to OpenRouter (<code className="font-mono text-xs text-[#0F1115]">deepseek-chat</code>)
                and Groq (<code className="font-mono text-xs text-[#0F1115]">gpt-oss-120b</code>).
              </p>

              <div className="mt-5 space-y-1.5 border-t border-[#ECEFF4] pt-4 font-mono text-xs">
                <div className="flex items-center justify-between">
                  <span className="text-[#4B5262]">Primary</span>
                  <span className="font-medium text-[#0F1115]">TOKENROUTER_API_KEY</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-[#4B5262]">Failover</span>
                  <span className="font-medium text-[#0F1115]">OPENROUTER / GROQ</span>
                </div>
              </div>
            </div>

            {/* Card 3: Zero Inbound Ports */}
            <div className="arch-bento-card rounded-xl border border-[#E2E6EC] bg-white p-6 transition-transform duration-300 hover:-translate-y-0.5 sm:p-7 lg:col-span-5">
              <div className="flex items-center justify-between">
                <span className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-[#E2E6EC] bg-[#F4F6F9] text-[#0F1115]">
                  <ShieldCheck size={16} weight="bold" />
                </span>
                <span className="font-mono text-[11px] font-medium text-[#E04F26]">
                  0 Inbound Ports
                </span>
              </div>

              <h3 className="mt-4 font-serif text-2xl font-normal text-[#0F1115]">
                Zero-Port Long-Polling
              </h3>
              <p className="mt-2 text-sm leading-[1.65] text-[#4B5262]">
                Telegram runs over outbound <code className="font-mono text-xs text-[#0F1115]">getUpdates</code> polling
                and Gmail sends over outbound TLS—requiring no public IP, domain, webhook, or SSL
                certificate.
              </p>
            </div>

            {/* Card 4: SQLite, Follow-ups & $0/mo Heartbeat */}
            <div className="arch-bento-card rounded-xl border border-[#E2E6EC] bg-white p-6 transition-transform duration-300 hover:-translate-y-0.5 sm:p-7 lg:col-span-7">
              <div className="flex items-center justify-between">
                <span className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-[#E2E6EC] bg-[#F4F6F9] text-[#0F1115]">
                  <Database size={16} weight="bold" />
                </span>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[#0F766E] px-2.5 py-0.5 font-mono text-[10px] font-medium text-white">
                  <Pulse size={12} weight="bold" />
                  <span>Oracle Always Free Ready</span>
                </span>
              </div>

              <h3 className="mt-4 font-serif text-2xl font-normal text-[#0F1115]">
                SQLite Memory, 5-Day Follow-Ups &amp; Anti-Idle Pulse
              </h3>
              <p className="mt-2 text-sm leading-[1.65] text-[#4B5262]">
                WAL-mode SQLite (<code className="font-mono text-xs text-[#0F1115]">data/outreach.db</code>) tracks
                deduplicated URLs, enforces a 90-day company cooldown, writes snapshots to{' '}
                <code className="font-mono text-xs text-[#0F1115]">data/backups/</code>, and triggers 5–7 day
                follow-up check-ins plus a 4-hour <code className="font-mono text-xs text-[#0F1115]">heartbeat.py</code> pulse.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Dual-Track Discovery Matrix */}
      <section ref={sourcesRef} id="sources" className="border-b border-[#E2E6EC] bg-white py-14 sm:py-16">
        <div className="mx-auto max-w-6xl px-5 sm:px-8">
          <div className="source-track-card mb-8 flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
            <div className="max-w-xl">
              <p className="font-mono text-xs font-medium uppercase tracking-[0.08em] text-[#E04F26]">
                Dual-Track Discovery
              </p>
              <h2 className="mt-1.5 font-serif text-3xl font-normal tracking-[-0.02em] text-[#0F1115] sm:text-4xl">
                Open roles on ATS boards. Unlisted startups before they post.
              </h2>
            </div>
            <p className="max-w-sm text-sm leading-relaxed text-[#4B5262]">
              Retargeting takes zero code edits—configure board slugs, YC batches, RSS feeds, and
              watchlist startups in <code className="font-mono text-xs text-[#0F1115]">user_profile.yaml</code>.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            {DISCOVERY_TRACKS.map((group, idx) => (
              <div
                key={group.track}
                className="source-track-card flex flex-col justify-between rounded-xl border border-[#E2E6EC] bg-[#F8F9FB] p-6 sm:p-7"
              >
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <h3 className="font-serif text-2xl font-normal text-[#0F1115]">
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

                  <p className="mt-2 text-sm leading-relaxed text-[#4B5262]">{group.description}</p>

                  <div className="mt-5 divide-y divide-[#ECEFF4] rounded-lg border border-[#E2E6EC] bg-white">
                    {group.sources.map((src) => (
                      <div
                        key={src.name}
                        className="grid grid-cols-1 gap-1 px-4 py-2.5 sm:grid-cols-12 sm:items-baseline sm:gap-3"
                      >
                        <div className="font-mono text-xs font-semibold text-[#0F1115] sm:col-span-4">
                          {src.name}
                        </div>
                        <div className="text-xs text-[#4B5262] sm:col-span-8">{src.detail}</div>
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
