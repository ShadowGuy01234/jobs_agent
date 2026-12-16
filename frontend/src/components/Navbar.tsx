import { ArrowUpRight, GitBranch } from '@phosphor-icons/react';
import { GITHUB_REPO_URL } from '../data/simulationData';

interface NavbarProps {
  scrollProgress: number;
}

export function Navbar({ scrollProgress }: NavbarProps) {
  return (
    <header className="sticky top-0 z-40 border-b border-white/10 bg-[#0F1B3D]/95 backdrop-blur-md">
      <div className="mx-auto flex h-14 max-w-[1480px] items-center justify-between px-5 sm:px-8 lg:px-12">
        <a
          href="#"
          className="group flex items-center gap-2.5 text-white focus:outline-none"
          aria-label="Herald home"
        >
          <span className="flex h-7 w-7 items-center justify-center rounded-md border border-white/15 bg-[#172754] transition-transform group-hover:scale-95">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <path
                d="M4 7H13M4 12H20M4 17H10"
                stroke="#FFFFFF"
                strokeWidth="2.2"
                strokeLinecap="square"
              />
              <circle cx="18.5" cy="7" r="2.75" fill="#FF3D8B" />
              <circle cx="17" cy="17" r="2" stroke="#FFFFFF" strokeWidth="1.75" />
            </svg>
          </span>
          <div className="flex items-baseline gap-2">
            <span className="font-serif text-lg font-medium tracking-tight text-white">
              Herald
            </span>
            <span className="hidden font-mono text-[10px] uppercase tracking-wider text-white/60 sm:inline-block">
              Outreach Agent
            </span>
          </div>
        </a>

        <nav className="hidden items-center gap-8 text-xs font-medium uppercase tracking-[0.06em] text-white/75 md:flex">
          <a href="#simulation" className="transition-colors hover:text-[#FF3D8B]">
            Simulation
          </a>
          <a href="#telegram" className="transition-colors hover:text-[#FF3D8B]">
            Telegram Control
          </a>
          <a href="#architecture" className="transition-colors hover:text-[#FF3D8B]">
            Architecture
          </a>
          <a href="#sources" className="transition-colors hover:text-[#FF3D8B]">
            Discovery
          </a>
          <a href="#setup" className="transition-colors hover:text-[#FF3D8B]">
            Self-Host
          </a>
        </nav>

        <a
          href={GITHUB_REPO_URL}
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-1.5 rounded-md border border-white/20 bg-white/10 px-3.5 py-1.5 text-xs font-medium text-white transition-all hover:border-[#FF3D8B] hover:bg-[#FF3D8B] active:scale-[0.98]"
        >
          <GitBranch size={13} weight="bold" />
          <span>GitHub</span>
          <ArrowUpRight size={12} weight="bold" />
        </a>
      </div>

      {/* Live Scroll Progress Bar in Hot Pink */}
      <div className="h-[2px] w-full bg-white/5">
        <div
          className="h-full bg-[#FF3D8B] transition-[width] duration-75 ease-out"
          style={{ width: `${scrollProgress}%` }}
        />
      </div>
    </header>
  );
}
