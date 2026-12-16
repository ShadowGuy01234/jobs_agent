import { ArrowUpRight, GitBranch } from '@phosphor-icons/react';
import { GITHUB_REPO_URL } from '../data/simulationData';

interface NavbarProps {
  scrollProgress: number;
}

export function Navbar({ scrollProgress }: NavbarProps) {
  return (
    <header className="sticky top-0 z-40 border-b border-[#E2E6EC] bg-white/95 backdrop-blur-md">
      <div className="mx-auto flex h-14 max-w-[1540px] items-center justify-between px-4 sm:px-8 lg:px-10">
        <a
          href="#"
          className="group flex items-center gap-2.5 text-[#111827] focus:outline-none"
          aria-label="Herald home"
        >
          <span className="flex h-7 w-7 items-center justify-center rounded-md bg-[#1E2430] transition-transform group-hover:scale-95">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <path
                d="M4 7H13M4 12H20M4 17H10"
                stroke="#FFFFFF"
                strokeWidth="2.2"
                strokeLinecap="square"
              />
              <circle cx="18.5" cy="7" r="2.75" fill="#E04F26" />
              <circle cx="17" cy="17" r="2" stroke="#FFFFFF" strokeWidth="1.75" />
            </svg>
          </span>
          <div className="flex items-baseline gap-2">
            <span className="font-serif text-lg font-medium tracking-tight text-[#111827]">
              Herald
            </span>
            <span className="hidden font-mono text-[10px] uppercase tracking-wider text-[#6B7280] sm:inline-block">
              Outreach Agent
            </span>
          </div>
        </a>

        <nav className="hidden items-center gap-8 text-xs font-medium uppercase tracking-[0.06em] text-[#4B5563] md:flex">
          <a href="#simulation" className="transition-colors hover:text-[#E04F26]">
            Simulation
          </a>
          <a href="#telegram" className="transition-colors hover:text-[#E04F26]">
            Telegram Control
          </a>
          <a href="#architecture" className="transition-colors hover:text-[#E04F26]">
            Architecture
          </a>
          <a href="#sources" className="transition-colors hover:text-[#E04F26]">
            Discovery
          </a>
          <a href="#setup" className="transition-colors hover:text-[#E04F26]">
            Self-Host
          </a>
        </nav>

        <a
          href={GITHUB_REPO_URL}
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-1.5 rounded-md bg-[#1E2430] px-3.5 py-1.5 text-xs font-medium text-white transition-all hover:bg-[#E04F26] active:scale-[0.98]"
        >
          <GitBranch size={13} weight="bold" />
          <span>GitHub</span>
          <ArrowUpRight size={12} weight="bold" />
        </a>
      </div>

      <div className="h-[2px] w-full bg-transparent">
        <div
          className="h-full bg-[#E04F26] transition-[width] duration-75 ease-out"
          style={{ width: `${scrollProgress}%` }}
        />
      </div>
    </header>
  );
}
