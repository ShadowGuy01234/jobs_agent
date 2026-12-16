import { useEffect, useRef } from 'react';
import { Cpu, Database, LockKey, Pulse, ShieldCheck } from '@phosphor-icons/react';
import { animate, stagger } from 'animejs';
import { DISCOVERY_TRACKS } from '../data/simulationData';

export function ArchitectureBento() {
  const archRef = useRef<HTMLElement | null>(null);
  const sourcesRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    const observeStagger = (section: HTMLElement | null, selector: string) => {
      if (!section) return () => {};
      const items = section.querySelectorAll(selector);
      items.forEach((el) => {
        (el as HTMLElement).style.opacity = '0';
      });

      const observer = new IntersectionObserver(
        (entries) => {
          if (entries[0]?.isIntersecting) {
            animate(items, {
              translateY: [22, 0],
              opacity: [0, 1],
              delay: stagger(80),
              duration: 620,
              ease: 'outExpo',
            });
            observer.disconnect();
          }
        },
        { threshold: 0.16 }
      );
      observer.observe(section);
      return () => observer.disconnect();
    };

    const cleanupArch = observeStagger(archRef.current, '.arch-bento-card');
    const cleanupSources = observeStagger(sourcesRef.current, '.source-track-card');

    return () => {
      cleanupArch();
      cleanupSources();
    };
  }, []);

  return (
    <>
      {/* Architecture Bento Section */}
      <section ref={archRef} id="architecture" className="border-b border-[#DFDAD0] bg-[#F4F0E8] py-14 sm:py-16">
        <div className="mx-auto max-w-6xl px-5 sm:px-8">
          <div className="mb-8 flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
            <div className="max-w-xl">
              <p className="font-mono text-xs font-medium uppercase tracking-[0.08em] text-[#D94E28]">
                System Architecture
              </p>
              <h2 className="mt-1.5 font-serif text-3xl font-normal tracking-[-0.02em] text-[#141311] sm:text-4xl">
                Engineered for precision, not cold-email volume.
              </h2>
            </div>
            <p className="max-w-sm text-sm leading-relaxed text-[#58544D]">
              Autonomous research is strictly decoupled from email delivery—capping output at 10
              curated matches a day.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
            {/* Card 1: Dark Anchor — Isolated Send Boundary */}
            <div className="arch-bento-card rounded-xl border border-[#2B2925] bg-[#141311] p-6 text-[#F4F0E8] transition-transform duration-300 hover:-translate-y-0.5 sm:p-7 lg:col-span-7">
              <div className="flex items-center justify-between">
                <span className="inline-flex h-8 w-8 items-center justify-center rounded-md bg-[#D94E28] text-white">
                  <LockKey size={16} weight="bold" />
                </span>
                <span className="rounded-full bg-[#D9821E]/20 px-2.5 py-0.5 font-mono text-[10px] font-medium uppercase tracking-wider text-[#F3B96B]">
                  Human-in-the-Loop Gate
                </span>
              </div>

              <h3 className="mt-4 font-serif text-2xl font-normal text-white">
                Isolated Email Execution Boundary
              </h3>
              <p className="mt-2 text-sm leading-[1.65] text-[#C8C2B8]">
                The LLM evaluates fit and drafts text, but holds zero autonomous send permission.
                Execution halts at LangGraph&apos;s <code className="font-mono text-xs text-white">interrupt()</code>,
                checkpoints state via <code className="font-mono text-xs text-white">SqliteSaver</code>, and resumes SMTP
                only when you tap <strong>Approve &amp; Send</strong> in Telegram.
              </p>

              <div className="mt-5 flex flex-wrap items-center gap-2 border-t border-[#2B2925] pt-4 font-mono text-[11px]">
                <span className="rounded border border-[#32302B] bg-[#1F1D1A] px-2.5 py-1 text-[#F4F0E8]">
                  draft_outreach
                </span>
                <span className="text-[#847F75]">→</span>
                <span className="rounded border border-[#D9821E]/40 bg-[#D9821E]/15 px-2.5 py-1 text-[#F3B96B]">
                  interrupt() [SQLite]
                </span>
                <span className="text-[#847F75]">→</span>
                <span className="rounded border border-[#3D8B6E]/40 bg-[#1B5E4A]/35 px-2.5 py-1 text-[#7AD9B3]">
                  Command(resume) → SMTP
                </span>
              </div>
            </div>

            {/* Card 2: Multi-Provider LLM Gateway */}
            <div className="arch-bento-card rounded-xl border border-[#DFDAD0] bg-white p-6 transition-transform duration-300 hover:-translate-y-0.5 sm:p-7 lg:col-span-5">
              <div className="flex items-center justify-between">
                <span className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-[#DFDAD0] bg-[#F4F0E8] text-[#141311]">
                  <Cpu size={16} weight="bold" />
                </span>
                <span className="rounded-full bg-[#1B5E4A]/10 px-2.5 py-0.5 font-mono text-[10px] font-medium uppercase tracking-wider text-[#1B5E4A]">
                  3 Gateways
                </span>
              </div>

              <h3 className="mt-4 font-serif text-2xl font-normal text-[#141311]">
                Provider-Agnostic AI Gateway
              </h3>
              <p className="mt-2 text-sm leading-[1.65] text-[#58544D]">
                Routes scoring and drafting through TokenRouter (<code className="font-mono text-xs text-[#141311]">z-ai/glm-5.3-flash</code>)
                with drop-in failover to OpenRouter (<code className="font-mono text-xs text-[#141311]">deepseek-chat</code>)
                and Groq (<code className="font-mono text-xs text-[#141311]">gpt-oss-120b</code>).
              </p>

              <div className="mt-5 space-y-1.5 border-t border-[#EFECE6] pt-4 font-mono text-xs">
                <div className="flex items-center justify-between">
                  <span className="text-[#58544D]">Primary</span>
                  <span className="font-medium text-[#141311]">TOKENROUTER_API_KEY</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-[#58544D]">Failover</span>
                  <span className="font-medium text-[#141311]">OPENROUTER / GROQ</span>
                </div>
              </div>
            </div>

            {/* Card 3: Zero Inbound Ports */}
            <div className="arch-bento-card rounded-xl border border-[#DFDAD0] bg-white p-6 transition-transform duration-300 hover:-translate-y-0.5 sm:p-7 lg:col-span-5">
              <div className="flex items-center justify-between">
                <span className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-[#DFDAD0] bg-[#F4F0E8] text-[#141311]">
                  <ShieldCheck size={16} weight="bold" />
                </span>
                <span className="font-mono text-[11px] font-medium text-[#D94E28]">
                  0 Inbound Ports
                </span>
              </div>

              <h3 className="mt-4 font-serif text-2xl font-normal text-[#141311]">
                Zero-Port Long-Polling
              </h3>
              <p className="mt-2 text-sm leading-[1.65] text-[#58544D]">
                Telegram runs over outbound <code className="font-mono text-xs text-[#141311]">getUpdates</code> polling
                and Gmail sends over outbound TLS—requiring no public IP, domain, webhook, or SSL
                certificate.
              </p>
            </div>

            {/* Card 4: SQLite, Follow-ups & $0/mo Heartbeat */}
            <div className="arch-bento-card rounded-xl border border-[#DFDAD0] bg-white p-6 transition-transform duration-300 hover:-translate-y-0.5 sm:p-7 lg:col-span-7">
              <div className="flex items-center justify-between">
                <span className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-[#DFDAD0] bg-[#F4F0E8] text-[#141311]">
                  <Database size={16} weight="bold" />
                </span>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[#1B5E4A] px-2.5 py-0.5 font-mono text-[10px] font-medium text-white">
                  <Pulse size={12} weight="bold" />
                  <span>Oracle Always Free Ready</span>
                </span>
              </div>

              <h3 className="mt-4 font-serif text-2xl font-normal text-[#141311]">
                SQLite Memory, 5-Day Follow-Ups &amp; Anti-Idle Pulse
              </h3>
              <p className="mt-2 text-sm leading-[1.65] text-[#58544D]">
                WAL-mode SQLite (<code className="font-mono text-xs text-[#141311]">data/outreach.db</code>) tracks
                deduplicated URLs, enforces a 90-day company cooldown, writes snapshots to{' '}
                <code className="font-mono text-xs text-[#141311]">data/backups/</code>, and triggers 5–7 day
                follow-up check-ins plus a 4-hour <code className="font-mono text-xs text-[#141311]">heartbeat.py</code> pulse.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Dual-Track Discovery Matrix */}
      <section ref={sourcesRef} id="sources" className="border-b border-[#DFDAD0] bg-white py-14 sm:py-16">
        <div className="mx-auto max-w-6xl px-5 sm:px-8">
          <div className="mb-8 flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
            <div className="max-w-xl">
              <p className="font-mono text-xs font-medium uppercase tracking-[0.08em] text-[#D94E28]">
                Dual-Track Discovery
              </p>
              <h2 className="mt-1.5 font-serif text-3xl font-normal tracking-[-0.02em] text-[#141311] sm:text-4xl">
                Open roles on ATS boards. Unlisted startups before they post.
              </h2>
            </div>
            <p className="max-w-sm text-sm leading-relaxed text-[#58544D]">
              Retargeting takes zero code edits—configure board slugs, YC batches, RSS feeds, and
              watchlist startups in <code className="font-mono text-xs text-[#141311]">user_profile.yaml</code>.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            {DISCOVERY_TRACKS.map((group, idx) => (
              <div
                key={group.track}
                className="source-track-card flex flex-col justify-between rounded-xl border border-[#DFDAD0] bg-[#FAF8F4] p-6 sm:p-7"
              >
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <h3 className="font-serif text-2xl font-normal text-[#141311]">
                      {group.track}
                    </h3>
                    <span
                      className={`rounded-full px-3 py-0.5 font-mono text-[10px] font-medium uppercase tracking-wider text-white ${
                        idx === 0 ? 'bg-[#1B5E4A]' : 'bg-[#D94E28]'
                      }`}
                    >
                      {group.badge}
                    </span>
                  </div>

                  <p className="mt-2 text-sm leading-relaxed text-[#58544D]">{group.description}</p>

                  <div className="mt-5 divide-y divide-[#EFECE6] rounded-lg border border-[#DFDAD0] bg-white">
                    {group.sources.map((src) => (
                      <div
                        key={src.name}
                        className="grid grid-cols-1 gap-1 px-4 py-2.5 sm:grid-cols-12 sm:items-baseline sm:gap-3"
                      >
                        <div className="font-mono text-xs font-semibold text-[#141311] sm:col-span-4">
                          {src.name}
                        </div>
                        <div className="text-xs text-[#58544D] sm:col-span-8">{src.detail}</div>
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
