import { useEffect, useRef, useState } from 'react';
import { ArrowUpRight, Check, Copy, GitBranch, TerminalWindow } from '@phosphor-icons/react';
import { animate, stagger } from 'animejs';
import { GITHUB_REPO_URL, TELEGRAM_COMMANDS } from '../data/simulationData';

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

  useEffect(() => {
    const section = setupRef.current;
    if (!section) return;
    const cards = section.querySelectorAll('.setup-reveal');
    cards.forEach((el) => {
      (el as HTMLElement).style.opacity = '0';
    });

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          animate(cards, {
            translateY: [20, 0],
            opacity: [0, 1],
            delay: stagger(80),
            duration: 600,
            ease: 'outExpo',
          });
          observer.disconnect();
        }
      },
      { threshold: 0.14 }
    );
    observer.observe(section);
    return () => observer.disconnect();
  }, []);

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
    <section ref={setupRef} id="setup" className="border-b border-[#DFDAD0] bg-[#F4F0E8] py-14 sm:py-16">
      <div className="mx-auto max-w-6xl px-5 sm:px-8">
        <div className="mb-8 flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
          <div className="max-w-xl">
            <p className="font-mono text-xs font-medium uppercase tracking-[0.08em] text-[#D94E28]">
              Self-Host Yourself
            </p>
            <h2 className="mt-1.5 font-serif text-3xl font-normal tracking-[-0.02em] text-[#141311] sm:text-4xl">
              Fork the repo, point it at your resume, and run it in five minutes.
            </h2>
          </div>

          <a
            href={GITHUB_REPO_URL}
            target="_blank"
            rel="noreferrer"
            className="inline-flex self-start items-center gap-2 rounded-md bg-[#141311] px-4 py-2.5 text-xs font-medium text-white transition-all hover:bg-[#D94E28] lg:self-auto"
          >
            <GitBranch size={14} weight="bold" />
            <span>Open on GitHub</span>
            <ArrowUpRight size={13} weight="bold" />
          </a>
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Left Column: High-Contrast Deployment Terminal */}
          <div className="space-y-5 lg:col-span-7">
            <div className="setup-reveal overflow-hidden rounded-xl border border-[#2B2925] bg-[#141311] text-[#F4F0E8]">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#2B2925] bg-[#1D1B18] px-4 py-2.5">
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
                            ? 'bg-[#D94E28] font-medium text-white'
                            : 'text-[#A8A298] hover:bg-[#2A2723] hover:text-white'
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
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded border border-[#32302B] bg-[#141311] px-2.5 py-1 font-mono text-[11px] text-[#D7D2C8] transition-colors hover:border-[#64615A] hover:text-white"
                >
                  {copiedId === 'deploy' ? (
                    <>
                      <Check size={12} weight="bold" className="text-[#7AD9B3]" />
                      <span className="text-[#7AD9B3]">Copied</span>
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
                <div className="mb-2.5 flex items-center gap-2 font-mono text-[11px] text-[#A8A298]">
                  <TerminalWindow size={13} weight="bold" className="text-[#D94E28]" />
                  <span>{activeDeploy.title}</span>
                </div>
                <pre className="overflow-x-auto font-mono text-xs leading-[1.7] text-[#F4F0E8]">
                  {activeDeploy.code}
                </pre>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="setup-reveal rounded-xl border border-[#DFDAD0] bg-white p-5">
                <div className="font-mono text-[11px] font-medium uppercase tracking-wider text-[#D94E28]">
                  01 · Credentials (.env)
                </div>
                <ul className="mt-2.5 space-y-1.5 text-xs leading-relaxed text-[#58544D]">
                  <li>
                    <code className="font-mono font-medium text-[#141311]">TOKENROUTER_API_KEY</code>{' '}
                    (or OpenRouter / Groq)
                  </li>
                  <li>
                    <code className="font-mono font-medium text-[#141311]">TELEGRAM_BOT_TOKEN</code> +{' '}
                    <code className="font-mono font-medium text-[#141311]">CHAT_ID</code>
                  </li>
                  <li>
                    <code className="font-mono font-medium text-[#141311]">GMAIL_USER</code> + Google
                    App Password
                  </li>
                  <li>
                    <code className="font-mono font-medium text-[#141311]">DRY_RUN=true</code> for
                    safe test runs
                  </li>
                </ul>
              </div>

              <div className="setup-reveal rounded-xl border border-[#DFDAD0] bg-white p-5">
                <div className="font-mono text-[11px] font-medium uppercase tracking-wider text-[#1B5E4A]">
                  02 · Profile &amp; Privacy
                </div>
                <p className="mt-2.5 text-xs leading-relaxed text-[#58544D]">
                  <code className="font-mono font-medium text-[#141311]">user_profile.yaml</code> and{' '}
                  <code className="font-mono font-medium text-[#141311]">profile/resume.md</code> (or{' '}
                  <code className="font-mono font-medium text-[#141311]">.pdf</code>) are gitignored,
                  so your credentials and resume never leave your host.
                </p>
              </div>
            </div>
          </div>

          {/* Right Column: Profile YAML + Telegram Commands */}
          <div className="space-y-5 lg:col-span-5">
            <div className="setup-reveal overflow-hidden rounded-xl border border-[#DFDAD0] bg-white">
              <div className="flex items-center justify-between border-b border-[#EFECE6] bg-[#FAF8F4] px-4 py-2.5">
                <span className="font-mono text-xs font-semibold text-[#141311]">
                  user_profile.yaml
                </span>
                <button
                  type="button"
                  onClick={() => handleCopy('yaml', PROFILE_SNIPPET)}
                  className="inline-flex cursor-pointer items-center gap-1 font-mono text-[11px] text-[#58544D] hover:text-[#141311]"
                >
                  {copiedId === 'yaml' ? (
                    <>
                      <Check size={12} weight="bold" className="text-[#1B5E4A]" />
                      <span className="text-[#1B5E4A]">Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy size={12} weight="bold" />
                      <span>Copy</span>
                    </>
                  )}
                </button>
              </div>
              <pre className="overflow-x-auto p-4 font-mono text-xs leading-[1.6] text-[#141311]">
                {PROFILE_SNIPPET}
              </pre>
            </div>

            <div className="setup-reveal overflow-hidden rounded-xl border border-[#DFDAD0] bg-white">
              <div className="border-b border-[#EFECE6] bg-[#FAF8F4] px-4 py-2.5">
                <span className="font-mono text-xs font-semibold text-[#141311]">
                  Telegram Bot Commands
                </span>
              </div>
              <div className="divide-y divide-[#EFECE6]">
                {TELEGRAM_COMMANDS.map((item) => (
                  <div key={item.cmd} className="px-4 py-2.5">
                    <div className="font-mono text-xs font-semibold text-[#D94E28]">{item.cmd}</div>
                    <div className="mt-0.5 text-xs text-[#58544D]">{item.desc}</div>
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
