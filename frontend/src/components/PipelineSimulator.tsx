import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowCounterClockwise,
  Check,
  CheckCircle,
  Clock,
  EnvelopeSimple,
  Funnel,
  LinkSimple,
  PaperPlaneTilt,
  Pause,
  PencilSimple,
  Play,
  Prohibit,
  SkipForward,
  TerminalWindow,
  UserCheck,
  WarningCircle,
} from '@phosphor-icons/react';
import { animate, stagger } from 'animejs';
import {
  SIMULATION_SCENARIOS,
  type SimulationScenario,
  type StageId,
} from '../data/simulationData';
import { useScrollReveal } from '../hooks/useScrollReveal';

interface PipelineSimulatorProps {
  externalRunSignal: number;
}

const HAPPY_PATH_STAGES: StageId[] = [
  'discover',
  'enrich',
  'score',
  'research',
  'draft',
  'interrupt',
  'send',
];

const KNOCKOUT_PATH_STAGES: StageId[] = ['discover', 'enrich', 'score', 'filtered'];

interface GraphNodeDef {
  id: StageId;
  step: string;
  label: string;
  sublabel: string;
}

const MAIN_GRAPH_NODES: GraphNodeDef[] = [
  { id: 'discover', step: '01', label: 'Discovery Sweep', sublabel: 'APScheduler + 15 Connectors' },
  { id: 'enrich', step: '02', label: 'extract_enrich', sublabel: 'Normalize company & stack' },
  { id: 'score', step: '03', label: 'score_fit', sublabel: '0–100 rubric & knockout gate' },
  { id: 'research', step: '04', label: 'research_contact', sublabel: 'Tavily + Hunter + MX verify' },
  { id: 'draft', step: '05', label: 'draft_outreach', sublabel: 'TokenRouter 75–120w pitch' },
  { id: 'interrupt', step: '06', label: 'interrupt(human_review)', sublabel: 'Paused in SqliteSaver · Telegram' },
  { id: 'send', step: '07', label: 'send_outreach', sublabel: 'Gmail SMTP + 5-day follow-up' },
];

const GAUGE_RADIUS = 30;
const GAUGE_CIRCUMFERENCE = 2 * Math.PI * GAUGE_RADIUS;

export function PipelineSimulator({ externalRunSignal }: PipelineSimulatorProps) {
  const [scenarioIdx, setScenarioIdx] = useState(0);
  const scenario: SimulationScenario = SIMULATION_SCENARIOS[scenarioIdx];

  const stagesForScenario = useMemo(
    () => (scenario.decision === 'DROP' ? KNOCKOUT_PATH_STAGES : HAPPY_PATH_STAGES),
    [scenario.decision]
  );

  const [stageIndex, setStageIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [speedMultiplier, setSpeedMultiplier] = useState<1 | 2>(1);
  const [hasAutoStarted, setHasAutoStarted] = useState(false);

  const [customEmail, setCustomEmail] = useState<string | null>(null);
  const [customDraftBody, setCustomDraftBody] = useState<string | null>(null);
  const [editingDraft, setEditingDraft] = useState(false);
  const [editingEmail, setEditingEmail] = useState(false);
  const [draftInput, setDraftInput] = useState('');
  const [emailInput, setEmailInput] = useState('');
  const [rejectedInGate, setRejectedInGate] = useState(false);
  const [typedChars, setTypedChars] = useState(0);
  const [customLogs, setCustomLogs] = useState<string[]>([]);

  const sectionRef = useRef<HTMLElement | null>(null);
  const inspectorRef = useRef<HTMLDivElement | null>(null);

  useScrollReveal(sectionRef, {
    selector: '.sim-scroll-reveal',
    translateY: 28,
    scaleFrom: 0.985,
    staggerMs: 110,
    duration: 700,
    threshold: 0.1,
  });

  const currentStage: StageId = stagesForScenario[Math.min(stageIndex, stagesForScenario.length - 1)];
  const activeDraftBody = customDraftBody ?? scenario.draftBody;
  const activeEmail = customEmail ?? scenario.email;
  const activeEmailConfidence = customEmail ? 'verified' : scenario.emailConfidence;
  const activeConfidencePct = customEmail ? 100 : scenario.confidencePct;

  const resetSimulation = (autoPlay = false) => {
    setStageIndex(0);
    setIsPlaying(autoPlay);
    setCustomEmail(null);
    setCustomDraftBody(null);
    setEditingDraft(false);
    setEditingEmail(false);
    setRejectedInGate(false);
    setTypedChars(0);
    setCustomLogs([]);
  };

  const handleScenarioChange = (idx: number) => {
    setScenarioIdx(idx);
    setStageIndex(0);
    setIsPlaying(true);
    setCustomEmail(null);
    setCustomDraftBody(null);
    setEditingDraft(false);
    setEditingEmail(false);
    setRejectedInGate(false);
    setTypedChars(0);
    setCustomLogs([]);
  };

  useEffect(() => {
    if (externalRunSignal > 0) {
      resetSimulation(true);
    }
  }, [externalRunSignal]);

  useEffect(() => {
    const el = sectionRef.current;
    if (!el || hasAutoStarted) return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          setHasAutoStarted(true);
          setIsPlaying(true);
        }
      },
      { threshold: 0.2 }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [hasAutoStarted]);

  useEffect(() => {
    const container = inspectorRef.current;
    if (!container) return;

    const enterItems = container.querySelectorAll('.sim-stage-enter');
    if (enterItems.length > 0) {
      animate(enterItems, {
        translateY: [12, 0],
        opacity: [0, 1],
        delay: stagger(55),
        duration: 460,
        ease: 'outExpo',
      });
    }

    if (currentStage === 'score') {
      const circle = container.querySelector('.score-ring-progress');
      const numEl = container.querySelector('.score-number-display');
      const targetOffset =
        GAUGE_CIRCUMFERENCE - (scenario.fitScore / 100) * GAUGE_CIRCUMFERENCE;

      if (circle) {
        animate(circle, {
          strokeDashoffset: [GAUGE_CIRCUMFERENCE, targetOffset],
          duration: 850,
          ease: 'outExpo',
        });
      }

      if (numEl) {
        const counter = { val: 0 };
        animate(counter, {
          val: scenario.fitScore,
          duration: 850,
          ease: 'outCubic',
          onUpdate: () => {
            numEl.textContent = `${Math.round(counter.val)}`;
          },
        });
      }

      const bars = container.querySelectorAll('.rubric-bar-fill');
      if (bars.length > 0) {
        animate(bars, {
          scaleX: [0, 1],
          delay: stagger(80),
          duration: 650,
          ease: 'outExpo',
        });
      }
    }
  }, [currentStage, scenarioIdx, scenario.fitScore]);

  useEffect(() => {
    if (!isPlaying) return;

    if (currentStage === 'interrupt' || currentStage === 'send' || currentStage === 'filtered') {
      setIsPlaying(false);
      return;
    }

    const baseDelay = currentStage === 'draft' ? 2300 : 1500;
    const timer = window.setTimeout(() => {
      setStageIndex((prev) => {
        const next = prev + 1;
        if (next >= stagesForScenario.length) {
          setIsPlaying(false);
          return prev;
        }
        return next;
      });
    }, baseDelay / speedMultiplier);

    return () => window.clearTimeout(timer);
  }, [isPlaying, currentStage, speedMultiplier, stagesForScenario.length]);

  useEffect(() => {
    if (currentStage !== 'draft') {
      setTypedChars(activeDraftBody.length);
      return;
    }
    setTypedChars(0);
    const interval = window.setInterval(() => {
      setTypedChars((prev) => {
        if (prev >= activeDraftBody.length) {
          window.clearInterval(interval);
          return prev;
        }
        return prev + (speedMultiplier === 2 ? 20 : 12);
      });
    }, 26);
    return () => window.clearInterval(interval);
  }, [currentStage, activeDraftBody, speedMultiplier]);

  const handleStepForward = () => {
    setIsPlaying(false);
    setStageIndex((prev) => Math.min(prev + 1, stagesForScenario.length - 1));
  };

  const handleApproveAndSend = () => {
    setRejectedInGate(false);
    setEditingDraft(false);
    setEditingEmail(false);
    setCustomLogs((prev) => [
      ...prev,
      `Operator tapped [Approve & Send] -> Command(resume={"action": "approve"})`,
    ]);
    const sendIdx = stagesForScenario.indexOf('send');
    if (sendIdx !== -1) {
      setStageIndex(sendIdx);
    }
  };

  const handleReject = () => {
    setRejectedInGate(true);
    setEditingDraft(false);
    setEditingEmail(false);
    setCustomLogs((prev) => [
      ...prev,
      `Operator tapped [Reject] -> Opportunity archived; 0 emails sent.`,
    ]);
  };

  const handleSaveDraftEdit = () => {
    if (draftInput.trim()) {
      setCustomDraftBody(draftInput.trim());
      setCustomLogs((prev) => [
        ...prev,
        `Operator updated outreach draft via Telegram reply; SQLite record refreshed.`,
      ]);
    }
    setEditingDraft(false);
  };

  const handleSaveEmailEdit = () => {
    if (emailInput.trim()) {
      setCustomEmail(emailInput.trim());
      setCustomLogs((prev) => [
        ...prev,
        `Operator provided verified email (${emailInput.trim()}); confidence upgraded to 100%.`,
      ]);
    }
    setEditingEmail(false);
  };

  const visibleLogs = useMemo(() => {
    const collected: string[] = [];
    for (let i = 0; i <= stageIndex; i += 1) {
      const st = stagesForScenario[i];
      if (st && scenario.logsByStage[st]) {
        collected.push(...scenario.logsByStage[st]);
      }
    }
    return [...collected, ...customLogs].slice(-3);
  }, [stageIndex, stagesForScenario, scenario, customLogs]);

  return (
    <section id="simulation" ref={sectionRef} className="border-b border-[#E2E6EC] bg-[#F4F6F9] py-14 sm:py-16">
      <div className="mx-auto max-w-6xl px-5 sm:px-8">
        <div className="sim-scroll-reveal mb-7 flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
          <div>
            <p className="font-mono text-xs font-medium uppercase tracking-[0.08em] text-[#E04F26]">
              Interactive Pipeline Simulation
            </p>
            <h2 className="mt-1.5 font-serif text-3xl font-normal tracking-[-0.02em] text-[#0F1115] sm:text-4xl">
              Watch Herald think, score, and pause for approval.
            </h2>
          </div>
          <p className="max-w-sm text-xs leading-relaxed text-[#4B5262] sm:text-sm">
            Switch tracks, click any graph node, or test the live Telegram buttons when execution
            freezes at <code className="font-mono text-xs text-[#0F1115]">interrupt()</code>.
          </p>
        </div>

        {/* High-Contrast Studio Frame */}
        <div className="sim-scroll-reveal overflow-hidden rounded-2xl border border-[#232730] bg-white shadow-[0_22px_50px_rgba(15,17,21,0.1)]">
          {/* Dark Carbon Top Bar */}
          <div className="flex flex-col justify-between gap-3 border-b border-[#232730] bg-[#0F1115] px-5 py-3 lg:flex-row lg:items-center">
            <div className="flex flex-wrap items-center gap-3">
              <div className="flex items-center gap-1.5" aria-hidden="true">
                <span className="h-2.5 w-2.5 rounded-full bg-[#E04F26]" />
                <span className="h-2.5 w-2.5 rounded-full bg-[#F59E0B]" />
                <span className="h-2.5 w-2.5 rounded-full bg-[#10B981]" />
              </div>

              <div className="h-4 w-px bg-[#232730]" />

              <div className="flex flex-wrap items-center gap-1.5" role="tablist" aria-label="Simulation scenarios">
                {SIMULATION_SCENARIOS.map((item, idx) => {
                  const active = idx === scenarioIdx;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => handleScenarioChange(idx)}
                      className={`cursor-pointer rounded-md px-3 py-1.5 text-xs font-medium transition-all ${
                        active
                          ? 'bg-[#E04F26] text-white'
                          : 'border border-[#232730] bg-[#171A21] text-[#9CA3AF] hover:border-[#4B5262] hover:text-white'
                      }`}
                    >
                      {item.tabLabel}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Playback Controls */}
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  if (currentStage === 'send' || currentStage === 'filtered' || rejectedInGate) {
                    resetSimulation(true);
                  } else if (currentStage === 'interrupt') {
                    handleApproveAndSend();
                  } else {
                    setIsPlaying((p) => !p);
                  }
                }}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-md bg-white px-3 py-1.5 font-mono text-xs font-medium text-[#0F1115] transition-all hover:bg-[#F4F6F9] active:scale-[0.98]"
              >
                {isPlaying ? (
                  <>
                    <Pause size={13} weight="fill" />
                    <span>Pause</span>
                  </>
                ) : currentStage === 'interrupt' && !rejectedInGate ? (
                  <>
                    <Check size={13} weight="bold" className="text-[#0F766E]" />
                    <span>Resume (Approve)</span>
                  </>
                ) : (
                  <>
                    <Play size={13} weight="fill" />
                    <span>
                      {currentStage === 'send' || currentStage === 'filtered' || rejectedInGate
                        ? 'Replay'
                        : 'Play'}
                    </span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={handleStepForward}
                disabled={stageIndex >= stagesForScenario.length - 1}
                className="inline-flex cursor-pointer items-center gap-1 rounded-md border border-[#2C313C] bg-[#171A21] px-2.5 py-1.5 font-mono text-xs text-[#D1D5DB] transition-colors hover:border-[#6B7280] hover:text-white disabled:cursor-not-allowed disabled:opacity-40"
              >
                <SkipForward size={13} weight="bold" />
                <span>Step</span>
              </button>

              <button
                type="button"
                onClick={() => setSpeedMultiplier((s) => (s === 1 ? 2 : 1))}
                className="cursor-pointer rounded-md border border-[#2C313C] bg-[#171A21] px-2.5 py-1.5 font-mono text-xs text-[#D1D5DB] transition-colors hover:border-[#6B7280] hover:text-white"
              >
                {speedMultiplier}x
              </button>

              <button
                type="button"
                onClick={() => resetSimulation(false)}
                className="cursor-pointer rounded-md border border-[#2C313C] bg-[#171A21] p-1.5 text-[#D1D5DB] transition-colors hover:border-[#6B7280] hover:text-white"
                aria-label="Reset simulation"
              >
                <ArrowCounterClockwise size={14} weight="bold" />
              </button>
            </div>
          </div>

          {/* Main 12-Col Simulator Stage */}
          <div className="grid grid-cols-1 lg:grid-cols-12">
            {/* LEFT PANE: Deep Carbon StateGraph Canvas */}
            <div className="bg-dark-studio-grid p-5 text-white sm:p-6 lg:col-span-5">
              <div className="mb-4 flex items-center justify-between">
                <span className="font-mono text-[11px] uppercase tracking-[0.08em] text-[#9CA3AF]">
                  LangGraph StateGraph
                </span>
                <span className="rounded border border-[#2C313C] bg-[#171A21] px-2.5 py-0.5 font-mono text-[10px] text-[#FCD34D]">
                  {scenario.sourceTag}
                </span>
              </div>

              <div className="relative space-y-1.5">
                {MAIN_GRAPH_NODES.map((node, idx) => {
                  const isKnockoutScenario = scenario.decision === 'DROP';
                  const nodePositionInPath = stagesForScenario.indexOf(node.id);
                  const isSkippedByKnockout = isKnockoutScenario && idx > 2;
                  const isCurrent = currentStage === node.id && !rejectedInGate;
                  const isDone =
                    !isSkippedByKnockout &&
                    nodePositionInPath !== -1 &&
                    (nodePositionInPath < stageIndex ||
                      (currentStage === 'send' && node.id === 'send'));
                  const isPausedGate = isCurrent && node.id === 'interrupt';
                  const showFlowEdge =
                    idx > 0 &&
                    !isSkippedByKnockout &&
                    nodePositionInPath !== -1 &&
                    nodePositionInPath <= stageIndex;

                  return (
                    <div key={node.id}>
                      {idx > 0 && (
                        <div className="relative flex h-4 items-center pl-6">
                          <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
                            <line
                              x1="8"
                              y1="0"
                              x2="8"
                              y2="16"
                              stroke={
                                showFlowEdge
                                  ? isCurrent
                                    ? '#E04F26'
                                    : '#10B981'
                                  : '#262B35'
                              }
                              strokeWidth="1.75"
                              className={isCurrent && showFlowEdge ? 'animate-edge-flow' : ''}
                            />
                          </svg>
                          {isCurrent && showFlowEdge && (
                            <span className="animate-packet-drop absolute left-[29px] top-0 h-1.5 w-1.5 rounded-full bg-[#E04F26]" />
                          )}
                        </div>
                      )}

                      <button
                        type="button"
                        onClick={() => {
                          if (!isSkippedByKnockout && nodePositionInPath !== -1) {
                            setIsPlaying(false);
                            setRejectedInGate(false);
                            setStageIndex(nodePositionInPath);
                          }
                        }}
                        disabled={isSkippedByKnockout}
                        className={`group relative flex w-full cursor-pointer items-center justify-between rounded-lg border px-3 py-2 text-left transition-all duration-200 ${
                          isPausedGate
                            ? 'border-[#F59E0B] bg-[#261E11] shadow-[0_0_0_1px_rgba(245,158,11,0.3)]'
                            : isCurrent
                              ? 'border-[#E04F26] bg-[#211716] shadow-[0_6px_18px_rgba(224,79,38,0.18)]'
                              : isDone
                                ? 'border-[#1E3A34] bg-[#12201E]'
                                : isSkippedByKnockout
                                  ? 'cursor-not-allowed border-dashed border-[#232730] bg-[#12151B] opacity-40'
                                  : 'border-[#232730] bg-[#151820] hover:border-[#3E4554]'
                        }`}
                      >
                        <div className="flex items-center gap-2.5">
                          <span
                            className={`flex h-5 w-5 shrink-0 items-center justify-center rounded font-mono text-[10px] font-semibold ${
                              isPausedGate
                                ? 'bg-[#F59E0B] text-[#0F1115]'
                                : isCurrent
                                  ? 'bg-[#E04F26] text-white'
                                  : isDone
                                    ? 'bg-[#10B981] text-[#0F1115]'
                                    : 'border border-[#2C313C] bg-[#0F1115] text-[#767E8F]'
                            }`}
                          >
                            {isDone && !isCurrent ? <Check size={11} weight="bold" /> : node.step}
                          </span>
                          <div>
                            <div className="font-mono text-xs font-medium text-white">
                              {node.label}
                            </div>
                            <div className="text-[11px] text-[#9CA3AF]">{node.sublabel}</div>
                          </div>
                        </div>

                        <div className="flex items-center gap-2">
                          {isPausedGate && (
                            <span className="rounded-full bg-[#F59E0B]/20 px-2 py-0.5 font-mono text-[10px] font-medium uppercase tracking-wider text-[#FCD34D]">
                              Paused
                            </span>
                          )}
                          {isCurrent && !isPausedGate && node.id !== 'send' && (
                            <span className="h-2 w-2 rounded-full bg-[#E04F26] animate-soft-ring" />
                          )}
                          {node.id === 'send' && isCurrent && (
                            <span className="rounded-full bg-[#10B981]/20 px-2 py-0.5 font-mono text-[10px] font-medium uppercase tracking-wider text-[#5EEAD4]">
                              Sent
                            </span>
                          )}
                        </div>
                      </button>

                      {node.id === 'score' && (
                        <div className="mt-1.5 ml-6 flex items-center gap-2">
                          <svg width="18" height="22" viewBox="0 0 18 22" aria-hidden="true">
                            <path
                              d="M2 0 V13 H18"
                              fill="none"
                              stroke={currentStage === 'filtered' ? '#EF4444' : '#262B35'}
                              strokeWidth="1.5"
                              className={currentStage === 'filtered' ? 'animate-edge-flow' : ''}
                            />
                          </svg>
                          <button
                            type="button"
                            disabled={!isKnockoutScenario}
                            onClick={() => {
                              if (isKnockoutScenario) {
                                setIsPlaying(false);
                                setStageIndex(KNOCKOUT_PATH_STAGES.indexOf('filtered'));
                              }
                            }}
                            className={`flex flex-1 items-center justify-between rounded-md border px-2.5 py-1.5 text-left transition-all ${
                              currentStage === 'filtered'
                                ? 'border-[#EF4444] bg-[#281518] text-[#FCA5A5]'
                                : 'border-dashed border-[#262B35] bg-[#14171D] text-[#6B7280]'
                            }`}
                          >
                            <div className="flex items-center gap-1.5">
                              <Funnel size={12} weight="bold" />
                              <span className="font-mono text-[11px]">filter_out (score &lt; 75)</span>
                            </div>
                            <span className="font-mono text-[10px] uppercase">
                              {currentStage === 'filtered' ? 'Archived' : 'Branch'}
                            </span>
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            {/* RIGHT PANE: Crisp Gallery White Inspector */}
            <div ref={inspectorRef} className="flex flex-col justify-between bg-white p-5 sm:p-7 lg:col-span-7">
              <div>
                <div className="mb-5 flex flex-wrap items-start justify-between gap-3 border-b border-[#ECEFF4] pb-4">
                  <div>
                    <span className="font-mono text-[11px] font-medium uppercase tracking-[0.06em] text-[#E04F26]">
                      {scenario.trackLabel}
                    </span>
                    <h3 className="mt-0.5 font-serif text-2xl font-normal text-[#0F1115]">
                      {scenario.company}
                    </h3>
                    <p className="text-xs text-[#4B5262]">
                      {scenario.milestone} · {scenario.location}
                    </p>
                  </div>

                  <div className="flex flex-wrap gap-1.5">
                    {scenario.techStack.map((tech) => (
                      <span
                        key={tech}
                        className="rounded border border-[#E2E6EC] bg-[#F4F6F9] px-2 py-0.5 font-mono text-[11px] font-medium text-[#0F1115]"
                      >
                        {tech}
                      </span>
                    ))}
                  </div>
                </div>

                {/* STAGE 0: DISCOVERY */}
                {currentStage === 'discover' && (
                  <div className="space-y-3.5">
                    <div className="sim-stage-enter flex items-center justify-between">
                      <span className="font-mono text-xs font-medium text-[#0F1115]">
                        01 · Dual-Track Discovery &amp; Deduplication
                      </span>
                      <span className="font-mono text-[11px] text-[#767E8F]">outreach.db</span>
                    </div>
                    <p className="sim-stage-enter text-sm text-[#4B5262]">
                      Sweeps Track A ATS endpoints and Track B launch feeds, dropping non-engineering
                      titles and duplicate URLs before writing to SQLite.
                    </p>
                    <div className="divide-y divide-[#ECEFF4] rounded-lg border border-[#E2E6EC] bg-[#F8F9FB]">
                      {scenario.discoveryFeed.map((item, i) => (
                        <div
                          key={`${item.source}-${i}`}
                          className="sim-stage-enter flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 text-xs"
                        >
                          <div className="flex items-center gap-2.5">
                            <span className="rounded bg-[#0F1115] px-2 py-0.5 font-mono text-[10px] text-white">
                              {item.source}
                            </span>
                            <div>
                              <span className="font-semibold text-[#0F1115]">{item.company}</span>
                              <span className="mx-1.5 text-[#CBD5E1]">·</span>
                              <span className="text-[#4B5262]">{item.title}</span>
                            </div>
                          </div>
                          <span
                            className={`rounded-full px-2.5 py-0.5 font-mono text-[10px] font-medium uppercase tracking-wider ${
                              item.status === 'matched'
                                ? 'bg-[#0F766E] text-white'
                                : item.status === 'deduped'
                                  ? 'border border-[#F59E0B] bg-[#FEF3C7] text-[#92400E]'
                                  : 'border border-[#E2E6EC] bg-white text-[#4B5262]'
                            }`}
                          >
                            {item.status}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* STAGE 1: ENRICH */}
                {currentStage === 'enrich' && (
                  <div className="space-y-3.5">
                    <div className="sim-stage-enter flex items-center justify-between">
                      <span className="font-mono text-xs font-medium text-[#0F1115]">
                        02 · Structured Extraction (`EnrichedCompanyData`)
                      </span>
                      <span className="font-mono text-[11px] text-[#767E8F]">Pydantic Schema</span>
                    </div>
                    <p className="sim-stage-enter text-sm text-[#4B5262]">
                      Normalizes unstructured HTML, RSS, or ATS payloads into typed fields matched
                      against <code className="font-mono text-xs text-[#0F1115]">user_profile.yaml</code>.
                    </p>
                    <pre className="sim-stage-enter overflow-x-auto rounded-lg border border-[#232730] bg-[#0F1115] p-4 font-mono text-xs leading-relaxed text-[#E5E7EB]">
                      {JSON.stringify(scenario.extractedJson, null, 2)}
                    </pre>
                  </div>
                )}

                {/* STAGE 2: SCORE */}
                {currentStage === 'score' && (
                  <div className="space-y-4">
                    <div className="sim-stage-enter flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[#E2E6EC] bg-[#F8F9FB] p-4">
                      <div className="flex items-center gap-4">
                        <div className="relative flex h-20 w-20 items-center justify-center">
                          <svg className="-rotate-90" width="76" height="76" viewBox="0 0 76 76">
                            <circle
                              cx="38"
                              cy="38"
                              r={GAUGE_RADIUS}
                              fill="none"
                              stroke="#E2E6EC"
                              strokeWidth="6"
                            />
                            <circle
                              cx="38"
                              cy="38"
                              r={GAUGE_RADIUS}
                              fill="none"
                              stroke={scenario.decision === 'PROCEED' ? '#0F766E' : '#DC2626'}
                              strokeWidth="6"
                              strokeLinecap="round"
                              strokeDasharray={GAUGE_CIRCUMFERENCE}
                              strokeDashoffset={GAUGE_CIRCUMFERENCE}
                              className="score-ring-progress"
                            />
                          </svg>
                          <span className="score-number-display absolute font-serif text-2xl font-medium text-[#0F1115]">
                            0
                          </span>
                        </div>
                        <div>
                          <div className="font-mono text-[11px] uppercase tracking-wider text-[#4B5262]">
                            Composite Fit Score
                          </div>
                          <div className="mt-0.5 text-xs text-[#4B5262]">
                            Threshold: <span className="font-mono font-medium text-[#0F1115]">75 / 100</span>
                          </div>
                        </div>
                      </div>

                      <span
                        className={`rounded-full px-3.5 py-1 font-mono text-xs font-medium uppercase tracking-wider ${
                          scenario.decision === 'PROCEED'
                            ? 'bg-[#0F766E] text-white'
                            : 'bg-[#DC2626] text-white'
                        }`}
                      >
                        {scenario.decision === 'PROCEED' ? 'Proceed -> Research' : 'Knockout -> Drop'}
                      </span>
                    </div>

                    {scenario.knockoutReason && (
                      <div className="sim-stage-enter flex items-start gap-2.5 rounded-lg border border-[#FECACA] bg-[#FEF2F2] p-3 text-xs text-[#991B1B]">
                        <WarningCircle size={16} weight="bold" className="mt-0.5 shrink-0" />
                        <span>{scenario.knockoutReason}</span>
                      </div>
                    )}

                    <div className="space-y-2.5">
                      {scenario.rubric.map((metric) => {
                        const pct = Math.round((metric.score / metric.max) * 100);
                        return (
                          <div key={metric.label} className="sim-stage-enter space-y-1">
                            <div className="flex items-center justify-between text-xs">
                              <div className="flex items-center gap-2">
                                <span className="font-semibold text-[#0F1115]">{metric.label}</span>
                                <span className="font-mono text-[10px] text-[#767E8F]">
                                  ({metric.weight})
                                </span>
                              </div>
                              <span className="font-mono font-medium text-[#0F1115]">
                                {metric.score}/{metric.max}
                              </span>
                            </div>
                            <div className="h-2 w-full overflow-hidden rounded-full bg-[#ECEFF4]">
                              <div
                                className={`rubric-bar-fill h-full origin-left rounded-full ${
                                  scenario.decision === 'DROP' && metric.score === 0
                                    ? 'bg-[#DC2626]'
                                    : 'bg-[#E04F26]'
                                }`}
                                style={{ width: `${pct}%` }}
                              />
                            </div>
                            <p className="text-[11px] text-[#4B5262]">{metric.note}</p>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* STAGE 3: RESEARCH */}
                {currentStage === 'research' && (
                  <div className="space-y-3.5">
                    <div className="sim-stage-enter flex items-center justify-between">
                      <span className="font-mono text-xs font-medium text-[#0F1115]">
                        04 · Decision-Maker &amp; Email Verification Waterfall
                      </span>
                      <span className="font-mono text-[11px] text-[#767E8F]">Cached per company_id</span>
                    </div>

                    <div className="space-y-2">
                      {scenario.researchSteps.map((step) => (
                        <div
                          key={step.provider}
                          className="sim-stage-enter flex flex-col justify-between gap-2 rounded-lg border border-[#E2E6EC] bg-[#F8F9FB] px-4 py-2.5 sm:flex-row sm:items-center"
                        >
                          <div>
                            <div className="font-mono text-[11px] font-semibold text-[#0F1115]">
                              {step.provider}
                            </div>
                            <div className="font-mono text-[11px] text-[#4B5262]">{step.query}</div>
                          </div>
                          <span
                            className={`self-start rounded-full px-2.5 py-0.5 font-mono text-[10px] font-medium sm:self-auto ${
                              step.status === 'verified'
                                ? 'bg-[#0F766E] text-white'
                                : step.status === 'low'
                                  ? 'border border-[#F59E0B] bg-[#FEF3C7] text-[#92400E]'
                                  : 'border border-[#E2E6EC] bg-white text-[#0F1115]'
                            }`}
                          >
                            {step.result}
                          </span>
                        </div>
                      ))}
                    </div>

                    <div className="sim-stage-enter flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#0F1115] bg-[#0F1115] p-4 text-white">
                      <div className="flex items-center gap-3">
                        <UserCheck size={18} weight="bold" className="text-[#E04F26]" />
                        <div>
                          <div className="text-xs font-semibold">
                            {scenario.contactName} · {scenario.contactTitle}
                          </div>
                          <div className="font-mono text-[11px] text-[#9CA3AF]">
                            {activeEmail} · {scenario.linkedinUrl}
                          </div>
                        </div>
                      </div>
                      <span
                        className={`rounded-full px-2.5 py-0.5 font-mono text-[10px] uppercase tracking-wider ${
                          activeEmailConfidence === 'verified'
                            ? 'bg-[#10B981]/20 text-[#5EEAD4]'
                            : 'bg-[#F59E0B]/20 text-[#FCD34D]'
                        }`}
                      >
                        {activeEmailConfidence === 'verified'
                          ? `Verified · ${activeConfidencePct}%`
                          : `Low Confidence · ${activeConfidencePct}%`}
                      </span>
                    </div>
                  </div>
                )}

                {/* STAGE 4: DRAFT */}
                {currentStage === 'draft' && (
                  <div className="space-y-3.5">
                    <div className="sim-stage-enter flex flex-wrap items-center justify-between gap-2">
                      <span className="font-mono text-xs font-medium text-[#0F1115]">
                        05 · Personalized Outreach Draft
                      </span>
                      <span className="rounded bg-[#0F1115] px-2.5 py-0.5 font-mono text-[10px] text-white">
                        {scenario.modelUsed}
                      </span>
                    </div>

                    <div className="sim-stage-enter rounded-lg border border-[#E2E6EC] bg-[#F8F9FB] p-4">
                      <div className="mb-2.5 border-b border-[#E2E6EC] pb-2 font-mono text-xs text-[#4B5262]">
                        <span className="text-[#767E8F]">Subject: </span>
                        <span className="font-semibold text-[#0F1115]">{scenario.draftSubject}</span>
                      </div>
                      <pre className="min-h-[155px] whitespace-pre-wrap font-sans text-xs leading-[1.6] text-[#0F1115]">
                        {activeDraftBody.slice(0, typedChars)}
                        {typedChars < activeDraftBody.length && (
                          <span className="ml-0.5 inline-block h-3.5 w-1.5 animate-pulse bg-[#E04F26] align-middle" />
                        )}
                      </pre>
                    </div>

                    <div className="sim-stage-enter flex flex-wrap gap-1.5">
                      {scenario.antiPatternsPassed.map((rule) => (
                        <span
                          key={rule}
                          className="inline-flex items-center gap-1 rounded-full bg-[#0F766E]/10 px-2.5 py-0.5 font-mono text-[10px] font-medium text-[#0F766E]"
                        >
                          <Check size={10} weight="bold" />
                          {rule}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                {/* STAGE 5: INTERACTIVE TELEGRAM HUMAN GATE */}
                {currentStage === 'interrupt' && (
                  <div className="space-y-3.5">
                    <div className="sim-stage-enter flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="h-2.5 w-2.5 rounded-full bg-[#F59E0B] animate-soft-ring" />
                        <span className="font-mono text-xs font-medium text-[#0F1115]">
                          06 · Interactive Telegram Human Gate
                        </span>
                      </div>
                      <span className="rounded-full bg-[#F59E0B] px-2.5 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-[#0F1115]">
                        Tap a button below
                      </span>
                    </div>

                    {rejectedInGate ? (
                      <div className="sim-stage-enter rounded-lg border border-[#FECACA] bg-[#FEF2F2] p-4 text-xs text-[#991B1B]">
                        <div className="flex items-center gap-2 font-mono font-semibold uppercase tracking-wider">
                          <Prohibit size={15} weight="bold" />
                          Opportunity Rejected &amp; Archived
                        </div>
                        <p className="mt-1.5 leading-relaxed">
                          LangGraph thread closed without calling <code className="font-mono">send_outreach</code>.
                          Click <strong>Replay</strong> above to run another pass.
                        </p>
                      </div>
                    ) : (
                      <div className="sim-stage-enter overflow-hidden rounded-xl border border-[#D6DBE3] bg-[#F1F4F8]">
                        <div className="flex items-center justify-between border-b border-[#232730] bg-[#0F1115] px-4 py-2 text-white">
                          <div className="flex items-center gap-2.5">
                            <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#E04F26] font-mono text-[10px] font-semibold text-white">
                              H
                            </span>
                            <div>
                              <div className="text-xs font-semibold">Herald Bot (@herald_bot)</div>
                              <div className="font-mono text-[10px] text-[#9CA3AF]">
                                Long-polling · getUpdates
                              </div>
                            </div>
                          </div>
                          <span className="rounded bg-[#171A21] px-2 py-0.5 font-mono text-[10px] text-[#FCD34D]">
                            Fit {scenario.fitScore}/100
                          </span>
                        </div>

                        <div className="space-y-2.5 p-3.5">
                          <div className="rounded-lg border border-[#E2E6EC] bg-white p-3.5 text-xs">
                            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#ECEFF4] pb-2">
                              <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[#0F1115]">
                                Match · {scenario.company}
                              </span>
                              <span
                                className={`rounded-full px-2 py-0.5 font-mono text-[10px] font-medium ${
                                  activeEmailConfidence === 'verified'
                                    ? 'bg-[#0F766E] text-white'
                                    : 'border border-[#F59E0B] bg-[#FEF3C7] text-[#92400E]'
                                }`}
                              >
                                {activeEmailConfidence === 'verified'
                                  ? `Verified (${activeConfidencePct}%)`
                                  : `Low Confidence (${activeConfidencePct}%)`}
                              </span>
                            </div>

                            <div className="mt-2 space-y-1 text-[#4B5262]">
                              <div>
                                <span className="font-semibold text-[#0F1115]">Target:</span>{' '}
                                {scenario.contactName} ({scenario.contactTitle})
                              </div>
                              <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                                <span>
                                  <span className="font-semibold text-[#0F1115]">Email:</span>{' '}
                                  <code className="font-mono text-[11px] text-[#0F1115]">
                                    {activeEmail}
                                  </code>
                                </span>
                                <span className="inline-flex items-center gap-1 text-[#0F766E]">
                                  <LinkSimple size={11} />
                                  {scenario.linkedinUrl}
                                </span>
                              </div>
                            </div>

                            <div className="mt-2.5 rounded border border-[#ECEFF4] bg-[#F8F9FB] p-3">
                              <div className="mb-1 font-mono text-[11px] font-semibold text-[#0F1115]">
                                Subject: {scenario.draftSubject}
                              </div>
                              {editingDraft ? (
                                <div className="space-y-2">
                                  <textarea
                                    value={draftInput}
                                    onChange={(e) => setDraftInput(e.target.value)}
                                    rows={4}
                                    className="w-full rounded border border-[#CBD5E1] bg-white p-2 font-sans text-xs leading-relaxed text-[#0F1115] focus:border-[#0F1115] focus:outline-none"
                                  />
                                  <div className="flex justify-end gap-2">
                                    <button
                                      type="button"
                                      onClick={() => setEditingDraft(false)}
                                      className="cursor-pointer rounded border border-[#E2E6EC] bg-white px-2.5 py-1 text-[11px] text-[#4B5262]"
                                    >
                                      Cancel
                                    </button>
                                    <button
                                      type="button"
                                      onClick={handleSaveDraftEdit}
                                      className="cursor-pointer rounded bg-[#0F1115] px-2.5 py-1 text-[11px] font-medium text-white"
                                    >
                                      Update Card
                                    </button>
                                  </div>
                                </div>
                              ) : (
                                <pre className="whitespace-pre-wrap font-sans text-[11.5px] leading-[1.55] text-[#1F2937]">
                                  {activeDraftBody}
                                </pre>
                              )}
                            </div>

                            {editingEmail && (
                              <div className="mt-2.5 flex flex-wrap items-center gap-2 rounded border border-[#F59E0B] bg-[#FEF3C7]/70 p-2">
                                <input
                                  type="email"
                                  value={emailInput}
                                  onChange={(e) => setEmailInput(e.target.value)}
                                  placeholder="verified.email@company.com"
                                  className="min-w-[180px] flex-1 rounded border border-[#CBD5E1] bg-white px-2.5 py-1 font-mono text-xs text-[#0F1115] focus:border-[#0F1115] focus:outline-none"
                                />
                                <button
                                  type="button"
                                  onClick={handleSaveEmailEdit}
                                  className="cursor-pointer rounded bg-[#0F1115] px-3 py-1 text-[11px] font-medium text-white"
                                >
                                  Save Verified Email
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setEditingEmail(false)}
                                  className="cursor-pointer text-[11px] text-[#4B5262]"
                                >
                                  Cancel
                                </button>
                              </div>
                            )}
                          </div>

                          <div className="grid grid-cols-2 gap-2">
                            <button
                              type="button"
                              onClick={handleApproveAndSend}
                              className="flex cursor-pointer items-center justify-center gap-1.5 rounded-md bg-[#0F766E] px-3 py-2 text-xs font-medium text-white transition-all hover:bg-[#0D625B] active:scale-[0.98]"
                            >
                              <PaperPlaneTilt size={13} weight="fill" />
                              <span>Approve &amp; Send</span>
                            </button>

                            <button
                              type="button"
                              onClick={() => {
                                setDraftInput(activeDraftBody);
                                setEditingDraft(true);
                                setEditingEmail(false);
                              }}
                              className="flex cursor-pointer items-center justify-center gap-1.5 rounded-md border border-[#CBD5E1] bg-white px-3 py-2 text-xs font-medium text-[#0F1115] transition-colors hover:border-[#0F1115]"
                            >
                              <PencilSimple size={13} weight="bold" />
                              <span>Edit Draft</span>
                            </button>

                            <button
                              type="button"
                              onClick={() => {
                                setEmailInput(activeEmail);
                                setEditingEmail(true);
                                setEditingDraft(false);
                              }}
                              className="flex cursor-pointer items-center justify-center gap-1.5 rounded-md border border-[#CBD5E1] bg-white px-3 py-2 text-xs font-medium text-[#0F1115] transition-colors hover:border-[#0F1115]"
                            >
                              <EnvelopeSimple size={13} weight="bold" />
                              <span>Provide Email</span>
                            </button>

                            <button
                              type="button"
                              onClick={handleReject}
                              className="flex cursor-pointer items-center justify-center gap-1.5 rounded-md border border-[#FECACA] bg-[#FEF2F2] px-3 py-2 text-xs font-medium text-[#991B1B] transition-colors hover:border-[#DC2626]"
                            >
                              <Prohibit size={13} weight="bold" />
                              <span>Reject</span>
                            </button>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {/* STAGE 6: SENT & FOLLOW-UP */}
                {currentStage === 'send' && (
                  <div className="space-y-3.5">
                    <div className="sim-stage-enter rounded-lg bg-[#0F766E] p-4 text-white">
                      <div className="flex items-center gap-2 font-mono text-xs font-semibold">
                        <CheckCircle size={16} weight="fill" />
                        <span>Dispatched via Gmail SMTP (TLS 587)</span>
                      </div>
                      <p className="mt-1.5 text-xs leading-relaxed text-[#CCFBF1]">
                        Sent to <code className="font-mono font-semibold">{activeEmail}</code> after
                        operator approval. Logged in <code className="font-mono">sent_history</code>{' '}
                        with a 90-day duplicate contact guard.
                      </p>
                    </div>

                    <div className="sim-stage-enter rounded-lg border border-[#E2E6EC] bg-[#F8F9FB] p-4">
                      <div className="flex items-center justify-between border-b border-[#E2E6EC] pb-2">
                        <div className="flex items-center gap-2 font-mono text-[11px] font-semibold text-[#0F1115]">
                          <Clock size={14} weight="bold" className="text-[#E04F26]" />
                          <span>Scheduled Follow-Up Check-In (T+5 Days)</span>
                        </div>
                        <span className="font-mono text-[10px] text-[#767E8F]">APScheduler</span>
                      </div>
                      <p className="mt-2.5 text-xs leading-relaxed text-[#4B5262]">
                        In 5–7 days, Telegram prompts:{' '}
                        <span className="italic text-[#0F1115]">
                          “Did {scenario.contactName} reply to ‘{scenario.draftSubject}’?”
                        </span>{' '}
                        with one-tap options to mark replied or draft a 2-sentence bump.
                      </p>
                    </div>
                  </div>
                )}

                {/* KNOCKOUT STAGE: FILTERED */}
                {currentStage === 'filtered' && (
                  <div className="space-y-3.5">
                    <div className="sim-stage-enter rounded-lg bg-[#DC2626] p-4 text-white">
                      <div className="flex items-center gap-2 font-mono text-xs font-semibold">
                        <Funnel size={16} weight="bold" />
                        <span>Filtered Out Before Contact Enrichment</span>
                      </div>
                      <p className="mt-1.5 text-xs leading-relaxed text-[#FEE2E2]">
                        {scenario.knockoutReason}
                      </p>
                    </div>

                    <div className="sim-stage-enter grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <div className="rounded-lg border border-[#E2E6EC] bg-[#F8F9FB] p-3.5">
                        <div className="font-mono text-[10px] uppercase tracking-wider text-[#767E8F]">
                          API Credits Saved
                        </div>
                        <div className="mt-1 font-mono text-xs font-semibold text-[#0F1115]">
                          0 Tavily / Hunter / Draft calls
                        </div>
                      </div>
                      <div className="rounded-lg border border-[#E2E6EC] bg-[#F8F9FB] p-3.5">
                        <div className="font-mono text-[10px] uppercase tracking-wider text-[#767E8F]">
                          Telegram Inbox Noise
                        </div>
                        <div className="mt-1 font-mono text-xs font-semibold text-[#0F1115]">
                          0 / 10 daily alerts consumed
                        </div>
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* Runtime Trace Footer */}
              <div className="mt-6 border-t border-[#ECEFF4] pt-3.5">
                <div className="mb-1.5 flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.07em] text-[#767E8F]">
                  <TerminalWindow size={12} weight="bold" />
                  <span>Runtime Trace</span>
                </div>
                <div className="thin-scroll max-h-20 space-y-1 overflow-y-auto rounded-md bg-[#0F1115] px-3 py-2 font-mono text-[11px] text-[#E5E7EB]">
                  {visibleLogs.map((line, i) => (
                    <div key={i} className="flex items-start gap-2">
                      <span className="select-none text-[#E04F26]">›</span>
                      <span>{line}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
