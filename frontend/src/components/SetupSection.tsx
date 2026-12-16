import { useRef, useState } from 'react';
import { ArrowUpRight, Check, Copy, GitBranch, TerminalWindow } from '@phosphor-icons/react';
import { GITHUB_REPO_URL, TELEGRAM_COMMANDS } from '../data/simulationData';
import { useScrollReveal } from '../hooks/useScrollReveal';

type DeployMode = 'cli' | 'docker' | 'systemd';

const DEPLOY_SNIPPETS: Record<DeployMode, { label: string; title: string; code: string }> = {
  cli: {
    label: 'Local CLI',
    title: 'Python 3.11+ local environment',
    code: `git clone https://github.com/ShadowGuy01234/jobs_agent.git
cd jobs_agent

python -m venv venv
source venv/bin/activate      # Windows: venv\\Scripts\\activate
pip install -r requirements.txt

cp .env.example .env
cp user_profile.example.yaml user_profile.yaml
cp profile/resume.example.md profile/resume.md

python -m cli init-db
python -m cli discover --source yc --limit 5
python app.py`,
  },
  docker: {
    label: 'Docker Compose ($0/mo VPS)',
    title: 'Multi-arch Docker for Oracle Cloud Always Free or any Linux VM',
    code: `git clone https://github.com/ShadowGuy01234/jobs_agent.git
cd jobs_agent

cp .env.example .env && nano .env
cp user_profile.example.yaml user_profile.yaml && nano user_profile.yaml

docker compose up -d --build
docker compose logs -f`,
  },
  systemd: {
    label: 'Native Systemd',
    title: 'Long-running Ubuntu / Debian service without Docker',
    code: `sudo cp systemd/job_outreach.service /etc/systemd/system/
sudo systemctl daemon-reload
sudo systemctl enable --now job_outreach
sudo journalctl -u job_outreach -f`,
  },
};

const PROFILE_SNIPPET = `candidate:
  full_name: "Your Name"
  headline: "Backend & AI Systems Engineer"
  writing_style:
    max_words: 120
    timezone: "Asia/Kolkata"
    meeting_window: "7-9pm"
targeting:
  target_stages: ["pre_seed", "seed", "series_a", "series_b"]
  min_fit_score: 75
  max_alerts_per_day: 10`;

export function SetupSection() {
  const [deployMode, setDeployMode] = useState<DeployMode>('cli');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const setupRef = useRef<HTMLElement | null>(null);

  useScrollReveal(setupRef, {
    selector: '.setup-reveal',
    translateY: 22,
    staggerMs: 80,
    duration: 620,
    threshold: 0.12,
  });

  const handleCopy = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      window.setTimeout(() => setCopiedId(null), 1800);
    } catch {
      // Clipboard API unavailable in restricted contexts; ignore silently.
    }
  };

  const activeDeploy = DEPLOY_SNIPPETS[deployMode];

  return (
    <section ref={setupRef} id="setup" className="bg-[#F4F6FA] py-12 sm:py-14">
      <div className="mx-auto max-w-[1480px] px-5 sm:px-8 lg:px-12">
        <div className="setup-reveal mb-7 flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
          <div className="max-w-xl">
            <p className="font-mono text-xs font-semibold uppercase tracking-[0.08em] text-[#FF3D8B]">
              Self-Host Herald
            </p>
            <h2 className="mt-1 font-serif text-3xl font-normal tracking-[-0.02em] text-[#0F1B3D] sm:text-4xl">
              Fork the repo, point it at your resume, and run it in five minutes.
            </h2>
          </div>

          <a
            href={GITHUB_REPO_URL}
            target="_blank"
            rel="noreferrer"
            className="inline-flex self-start items-center gap-2 rounded-md bg-[#0F1B3D] px-4 py-2.5 text-xs font-medium text-white transition-all hover:bg-[#FF3D8B] lg:self-auto"
          >
            <GitBranch size={14} weight="bold" />
            <span>Open on GitHub</span>
            <ArrowUpRight size={13} weight="bold" />
          </a>
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Left Column: Deep Navy Deployment Terminal */}
          <div className="space-y-5 lg:col-span-7">
            <div className="setup-reveal overflow-hidden rounded-xl border border-[#0F1B3D] bg-[#0F1B3D] text-white">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 bg-[#172754] px-4 py-2.5">
                <div className="flex flex-wrap items-center gap-1.5" role="tablist">
                  {(Object.keys(DEPLOY_SNIPPETS) as DeployMode[]).map((mode) => {
                    const active = mode === deployMode;
                    return (
                      <button
                        key={mode}
                        type="button"
                        role="tab"
                        aria-selected={active}
                        onClick={() => setDeployMode(mode)}
                        className={`cursor-pointer rounded px-3 py-1 font-mono text-xs transition-colors ${
                          active
                            ? 'bg-[#FF3D8B] font-medium text-white'
                            : 'text-white/75 hover:bg-white/10 hover:text-white'
                        }`}
                      >
                        {DEPLOY_SNIPPETS[mode].label}
                      </button>
                    );
                  })}
                </div>

                <button
                  type="button"
                  onClick={() => handleCopy('deploy', activeDeploy.code)}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded border border-white/15 bg-[#0F1B3D] px-2.5 py-1 font-mono text-[11px] text-white/85 transition-colors hover:border-[#FF3D8B] hover:text-white"
                >
                  {copiedId === 'deploy' ? (
                    <>
                      <Check size={12} weight="bold" className="text-[#FF3D8B]" />
                      <span className="text-[#FF3D8B]">Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy size={12} weight="bold" />
                      <span>Copy</span>
                    </>
                  )}
                </button>
              </div>

              <div className="p-4 sm:p-5">
                <div className="mb-2.5 flex items-center gap-2 font-mono text-[11px] text-white/70">
                  <TerminalWindow size={13} weight="bold" className="text-[#FF3D8B]" />
                  <span>{activeDeploy.title}</span>
                </div>
                <pre className="overflow-x-auto font-mono text-xs leading-[1.7] text-white/95">
                  {activeDeploy.code}
                </pre>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="setup-reveal rounded-xl border border-[#DDE3EE] bg-white p-5">
                <div className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[#FF3D8B]">
                  01 · Credentials (.env)
                </div>
                <ul className="mt-2.5 space-y-1.5 text-xs leading-relaxed text-[#475569]">
                  <li>
                    <code className="font-mono font-medium text-[#0F1B3D]">TOKENROUTER_API_KEY</code>{' '}
                    (or OpenRouter / Groq)
                  </li>
                  <li>
                    <code className="font-mono font-medium text-[#0F1B3D]">TELEGRAM_BOT_TOKEN</code> +{' '}
                    <code className="font-mono font-medium text-[#0F1B3D]">CHAT_ID</code>
                  </li>
                  <li>
                    <code className="font-mono font-medium text-[#0F1B3D]">GMAIL_USER</code> + Google
                    App Password
                  </li>
                  <li>
                    <code className="font-mono font-medium text-[#0F1B3D]">DRY_RUN=true</code> for
                    safe test runs
                  </li>
                </ul>
              </div>

              <div className="setup-reveal rounded-xl border border-[#DDE3EE] bg-white p-5">
                <div className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[#0F1B3D]">
                  02 · Profile &amp; Privacy
                </div>
                <p className="mt-2.5 text-xs leading-relaxed text-[#475569]">
                  <code className="font-mono font-medium text-[#0F1B3D]">user_profile.yaml</code> and{' '}
                  <code className="font-mono font-medium text-[#0F1B3D]">profile/resume.md</code> (or{' '}
                  <code className="font-mono font-medium text-[#0F1B3D]">.pdf</code>) are gitignored,
                  so your credentials and resume never leave your host.
                </p>
              </div>
            </div>
          </div>

          {/* Right Column: Profile YAML + Telegram Commands */}
          <div className="space-y-5 lg:col-span-5">
            <div className="setup-reveal overflow-hidden rounded-xl border border-[#DDE3EE] bg-white">
              <div className="flex items-center justify-between border-b border-[#E2E8F0] bg-[#F8FAFC] px-4 py-2.5">
                <span className="font-mono text-xs font-semibold text-[#0F1B3D]">
                  user_profile.yaml
                </span>
                <button
                  type="button"
                  onClick={() => handleCopy('yaml', PROFILE_SNIPPET)}
                  className="inline-flex cursor-pointer items-center gap-1 font-mono text-[11px] text-[#475569] hover:text-[#0F1B3D]"
                >
                  {copiedId === 'yaml' ? (
                    <>
                      <Check size={12} weight="bold" className="text-[#FF3D8B]" />
                      <span className="text-[#FF3D8B]">Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy size={12} weight="bold" />
                      <span>Copy</span>
                    </>
                  )}
                </button>
              </div>
              <pre className="overflow-x-auto p-4 font-mono text-xs leading-[1.6] text-[#0F1B3D]">
                {PROFILE_SNIPPET}
              </pre>
            </div>

            <div className="setup-reveal overflow-hidden rounded-xl border border-[#DDE3EE] bg-white">
              <div className="border-b border-[#E2E8F0] bg-[#F8FAFC] px-4 py-2.5">
                <span className="font-mono text-xs font-semibold text-[#0F1B3D]">
                  Telegram Bot Commands
                </span>
              </div>
              <div className="divide-y divide-[#E2E8F0]">
                {TELEGRAM_COMMANDS.map((item) => (
                  <div key={item.cmd} className="px-4 py-2.5">
                    <div className="font-mono text-xs font-semibold text-[#FF3D8B]">{item.cmd}</div>
                    <div className="mt-0.5 text-xs text-[#475569]">{item.desc}</div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
