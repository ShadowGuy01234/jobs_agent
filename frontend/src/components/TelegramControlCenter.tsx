import { useEffect, useRef, useState } from 'react';
import {
  BellRinging,
  ChartBar,
  CheckCircle,
  EnvelopeSimple,
  PaperPlaneTilt,
  Sliders,
  TelegramLogo,
} from '@phosphor-icons/react';
import { animate } from 'animejs';

interface CommandPreset {
  cmd: string;
  label: string;
  replyTitle: string;
  replyLines: string[];
  hasFollowUpButtons?: boolean;
}

const COMMAND_PRESETS: CommandPreset[] = [
  {
    cmd: '/status',
    label: '/status',
    replyTitle: 'Herald Pipeline Status (DRY_RUN: OFF)',
    replyLines: [
      'Discovered total:    184 opportunities',
      'Evaluated >= 75:     29 high-fit matches',
      'Pending human gate:  3 waiting for review',
      'Sent today:          4 / 20 daily SMTP cap',
      'Replies / active:    2 founder threads',
    ],
  },
  {
    cmd: '/sent_today',
    label: '/sent_today',
    replyTitle: 'Sent Today (4 dispatched via Gmail SMTP)',
    replyLines: [
      '09:14  CodeMorph AI · alex@codemorph.dev (Fit 92)',
      '10:02  Vektor Labs · maya@vektorlabs.io (Fit 86)',
      '11:28  TraceForge · founders@traceforge.dev (Fit 84)',
      '12:05  Kinetix Infra · sam@kinetix.ai (Fit 81)',
    ],
  },
  {
    cmd: '/discover yc',
    label: '/discover yc',
    replyTitle: 'On-Demand Sweep: YCDirectoryConnector',
    replyLines: [
      'Fetched 18 companies from latest YC batches',
      'Filtered 6 non-target roles before SQLite write',
      'Ingested 4 new opportunities into outreach.db',
      'Scoring queue started — top matches will appear here.',
    ],
  },
  {
    cmd: '/review',
    label: '/review',
    replyTitle: '5-Day Follow-Up Check-In · CodeMorph AI',
    replyLines: [
      'Contact: Alex Rivera (alex@codemorph.dev)',
      'Sent: 5 days ago · "CodeMorph AST runtime"',
      'Did you receive a reply or book an intro chat?',
    ],
    hasFollowUpButtons: true,
  },
  {
    cmd: '/logs',
    label: '/logs',
    replyTitle: 'Recent Runtime Logs (data/logs/outreach.log)',
    replyLines: [
      '[INFO] scheduler: 6h discovery sweep completed (4 new)',
      '[INFO] score_fit: CodeMorph AI scored 92/100 (PROCEED)',
      '[INFO] research: MX verified alex@codemorph.dev (95%)',
      '[INFO] telegram: Checkpoint saved; card pushed to chat',
    ],
  },
  {
    cmd: '/set min_score 80',
    label: '/set min_score 80',
    replyTitle: 'Settings Persisted to SQLite',
    replyLines: [
      'MIN_FIT_SCORE updated: 75 -> 80 / 100',
      'Applies immediately to next evaluation cycle.',
    ],
  },
  {
    cmd: '/dry_run off',
    label: '/dry_run off',
    replyTitle: 'Delivery Mode Updated: LIVE SMTP',
    replyLines: [
      'DRY_RUN=false persisted across restarts.',
      'Approvals will now send via smtp.gmail.com:587.',
      'Daily safety cap active: MAX_LIVE_SENDS_PER_DAY=20.',
    ],
  },
];

interface ChatTurn {
  id: number;
  cmd: string;
  replyTitle: string;
  replyLines: string[];
  hasFollowUpButtons?: boolean;
}

export function TelegramControlCenter() {
  const [history, setHistory] = useState<ChatTurn[]>([
    {
      id: 1,
      cmd: COMMAND_PRESETS[0].cmd,
      replyTitle: COMMAND_PRESETS[0].replyTitle,
      replyLines: COMMAND_PRESETS[0].replyLines,
    },
    {
      id: 2,
      cmd: COMMAND_PRESETS[3].cmd,
      replyTitle: COMMAND_PRESETS[3].replyTitle,
      replyLines: COMMAND_PRESETS[3].replyLines,
      hasFollowUpButtons: true,
    },
  ]);
  const [followUpState, setFollowUpState] = useState<'idle' | 'replied' | 'bumped'>('idle');
  const feedRef = useRef<HTMLDivElement | null>(null);

  const handleRunCommand = (preset: CommandPreset) => {
    setFollowUpState('idle');
    setHistory((prev) => [
      ...prev.slice(-2),
      {
        id: Date.now(),
        cmd: preset.cmd,
        replyTitle: preset.replyTitle,
        replyLines: preset.replyLines,
        hasFollowUpButtons: preset.hasFollowUpButtons,
      },
    ]);
  };

  useEffect(() => {
    const el = feedRef.current;
    if (!el) return;
    const latest = el.querySelectorAll('.tg-turn:last-child');
    if (latest.length > 0) {
      animate(latest, {
        translateY: [12, 0],
        opacity: [0, 1],
        duration: 420,
        ease: 'outExpo',
      });
    }
    el.scrollTop = el.scrollHeight;
  }, [history, followUpState]);

  return (
    <section id="telegram" className="border-b border-[#DFDAD0] bg-white py-14 sm:py-16">
      <div className="mx-auto max-w-6xl px-5 sm:px-8">
        <div className="mb-8 flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
          <div className="max-w-2xl">
            <p className="font-mono text-xs font-medium uppercase tracking-[0.08em] text-[#D94E28]">
              Pocket Command Center
            </p>
            <h2 className="mt-1.5 font-serif text-3xl font-normal tracking-[-0.02em] text-[#141311] sm:text-4xl">
              Get updates, check everything, and send emails—straight from Telegram.
            </h2>
          </div>
          <p className="max-w-sm text-sm leading-relaxed text-[#58544D]">
            No SSH sessions or web dashboards to babysit. Your entire outreach operation lives in
            one encrypted Telegram chat.
          </p>
        </div>

        <div className="grid grid-cols-1 items-stretch gap-6 lg:grid-cols-12">
          {/* LEFT: 4 Core Telegram Capabilities */}
          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:col-span-5 lg:grid-cols-1">
            <div className="rounded-xl border border-[#DFDAD0] bg-[#FAF8F4] p-4">
              <div className="flex items-center gap-2.5">
                <span className="flex h-7 w-7 items-center justify-center rounded-md bg-[#D94E28] text-white">
                  <BellRinging size={14} weight="bold" />
                </span>
                <h3 className="font-serif text-lg font-medium text-[#141311]">
                  Instant Match Alerts
                </h3>
              </div>
              <p className="mt-1.5 text-xs leading-relaxed text-[#58544D]">
                Every discovery scoring ≥ 75 arrives as a structured card with milestone, founder
                LinkedIn, email confidence badge, and a tailored pitch.
              </p>
            </div>

            <div className="rounded-xl border border-[#DFDAD0] bg-[#FAF8F4] p-4">
              <div className="flex items-center gap-2.5">
                <span className="flex h-7 w-7 items-center justify-center rounded-md bg-[#1B5E4A] text-white">
                  <EnvelopeSimple size={14} weight="bold" />
                </span>
                <h3 className="font-serif text-lg font-medium text-[#141311]">
                  One-Tap Email Dispatch &amp; Follow-Ups
                </h3>
              </div>
              <p className="mt-1.5 text-xs leading-relaxed text-[#58544D]">
                Tap <strong>Approve &amp; Send</strong> to fire Gmail SMTP TLS, edit drafts inline,
                or generate a 2-sentence follow-up bump 5–7 days later.
              </p>
            </div>

            <div className="rounded-xl border border-[#DFDAD0] bg-[#FAF8F4] p-4">
              <div className="flex items-center gap-2.5">
                <span className="flex h-7 w-7 items-center justify-center rounded-md bg-[#141311] text-white">
                  <ChartBar size={14} weight="bold" />
                </span>
                <h3 className="font-serif text-lg font-medium text-[#141311]">
                  Check Stats, Sends &amp; Logs Live
                </h3>
              </div>
              <p className="mt-1.5 text-xs leading-relaxed text-[#58544D]">
                Run <code className="font-mono text-[#141311]">/status</code>,{' '}
                <code className="font-mono text-[#141311]">/sent_today</code>,{' '}
                <code className="font-mono text-[#141311]">/sources</code>, or{' '}
                <code className="font-mono text-[#141311]">/logs</code> to inspect every metric
                from your phone.
              </p>
            </div>

            <div className="rounded-xl border border-[#DFDAD0] bg-[#FAF8F4] p-4">
              <div className="flex items-center gap-2.5">
                <span className="flex h-7 w-7 items-center justify-center rounded-md border border-[#DFDAD0] bg-white text-[#141311]">
                  <Sliders size={14} weight="bold" />
                </span>
                <h3 className="font-serif text-lg font-medium text-[#141311]">
                  Tune &amp; Trigger On-Demand
                </h3>
              </div>
              <p className="mt-1.5 text-xs leading-relaxed text-[#58544D]">
                Trigger <code className="font-mono text-[#141311]">/discover yc</code>, add target
                companies (<code className="font-mono text-[#141311]">/add</code>) or channels (
                <code className="font-mono text-[#141311]">/add_channel</code>), and adjust score
                gates live.
              </p>
            </div>
          </div>

          {/* RIGHT: Interactive Telegram Command Console */}
          <div className="flex flex-col overflow-hidden rounded-2xl border border-[#2B2925] bg-[#141311] text-[#F4F0E8] shadow-[0_20px_45px_rgba(20,19,17,0.12)] lg:col-span-7">
            {/* Telegram Chat Header */}
            <div className="flex items-center justify-between border-b border-[#2B2925] bg-[#1D1B18] px-5 py-3">
              <div className="flex items-center gap-3">
                <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#D94E28] text-white">
                  <TelegramLogo size={16} weight="fill" />
                </span>
                <div>
                  <div className="text-xs font-semibold text-white">Herald (@herald_bot)</div>
                  <div className="font-mono text-[10px] text-[#7AD9B3]">
                    ● Connected via long-polling · 0 open ports
                  </div>
                </div>
              </div>
              <span className="rounded border border-[#32302B] bg-[#141311] px-2.5 py-1 font-mono text-[10px] text-[#A8A298]">
                Interactive Demo
              </span>
            </div>

            {/* Clickable Command Ribbon */}
            <div className="border-b border-[#2B2925] bg-[#181715] px-4 py-2.5">
              <div className="mb-1.5 font-mono text-[10px] uppercase tracking-wider text-[#847F75]">
                Tap a command to test Herald in chat
              </div>
              <div className="flex flex-wrap gap-1.5">
                {COMMAND_PRESETS.map((preset) => (
                  <button
                    key={preset.cmd}
                    type="button"
                    onClick={() => handleRunCommand(preset)}
                    className="cursor-pointer rounded border border-[#32302B] bg-[#211F1C] px-2.5 py-1 font-mono text-[11px] text-[#F3B96B] transition-colors hover:border-[#D94E28] hover:bg-[#D94E28] hover:text-white active:scale-[0.97]"
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Chat Feed */}
            <div
              ref={feedRef}
              className="thin-scroll flex-1 space-y-3.5 overflow-y-auto p-5"
              style={{ maxHeight: '390px', minHeight: '340px' }}
            >
              {history.map((turn) => (
                <div key={turn.id} className="tg-turn space-y-2.5">
                  {/* User Command Bubble */}
                  <div className="flex justify-end">
                    <div className="rounded-xl rounded-br-sm bg-[#D94E28] px-3.5 py-2 font-mono text-xs font-medium text-white">
                      {turn.cmd}
                    </div>
                  </div>

                  {/* Herald Bot Reply Bubble */}
                  <div className="max-w-lg rounded-xl rounded-bl-sm border border-[#2E2C28] bg-[#1E1C19] p-3.5 text-xs">
                    <div className="mb-2 border-b border-[#2E2C28] pb-1.5 font-mono text-[11px] font-semibold text-[#7AD9B3]">
                      {turn.replyTitle}
                    </div>
                    <div className="space-y-1 font-mono text-[11px] leading-relaxed text-[#E4DFD4]">
                      {turn.replyLines.map((line) => (
                        <div key={line}>{line}</div>
                      ))}
                    </div>

                    {turn.hasFollowUpButtons && (
                      <div className="mt-3 border-t border-[#2E2C28] pt-2.5">
                        {followUpState === 'idle' ? (
                          <div className="grid grid-cols-2 gap-2">
                            <button
                              type="button"
                              onClick={() => setFollowUpState('replied')}
                              className="flex cursor-pointer items-center justify-center gap-1.5 rounded bg-[#1B5E4A] px-2.5 py-1.5 text-[11px] font-medium text-white transition-colors hover:bg-[#154A3A]"
                            >
                              <CheckCircle size={12} weight="fill" />
                              <span>Got Reply</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => setFollowUpState('bumped')}
                              className="flex cursor-pointer items-center justify-center gap-1.5 rounded border border-[#3B3730] bg-[#26231F] px-2.5 py-1.5 text-[11px] font-medium text-[#F4F0E8] transition-colors hover:border-[#D94E28]"
                            >
                              <PaperPlaneTilt size={12} weight="fill" />
                              <span>Draft 2-Line Bump</span>
                            </button>
                          </div>
                        ) : followUpState === 'replied' ? (
                          <div className="rounded bg-[#1B5E4A]/25 px-3 py-1.5 font-mono text-[11px] text-[#7AD9B3]">
                            Marked active conversation in SQLite — follow-up reminders paused.
                          </div>
                        ) : (
                          <div className="space-y-1.5 rounded border border-[#32302B] bg-[#141311] p-2.5 text-[11px] text-[#E4DFD4]">
                            <div className="font-mono text-[10px] text-[#F3B96B]">
                              Re: CodeMorph AST runtime (Ready to send)
                            </div>
                            <p className="leading-relaxed">
                              &ldquo;Hi Alex — bumping this in case it got buried post-Launch HN.
                              Still happy to share our sandboxed AST test setup over a 10-min
                              chat this week.&rdquo;
                            </p>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
