import { ArrowUpRight, GitBranch } from '@phosphor-icons/react';
import { GITHUB_REPO_URL } from '../data/simulationData';

export function Navbar() {
  return (
    <header className="sticky top-0 z-40 border-b border-[#DFDAD0] bg-[#F4F0E8]/92 backdrop-blur-md">
      <div className="mx-auto flex h-14 max-w-6xl items-center justify-between px-5 sm:px-8">
        <a
          href="#"
          className="group flex items-center gap-2.5 text-[#141311] focus:outline-none"
          aria-label="Herald home"
        >
          <span className="flex h-7 w-7 items-center justify-center rounded-md bg-[#141311] transition-transform group-hover:scale-95">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <path
                d="M4 7H13M4 12H20M4 17H10"
                stroke="#F4F0E8"
                strokeWidth="2.2"
                strokeLinecap="square"
              />
              <circle cx="18.5" cy="7" r="2.75" fill="#D94E28" />
              <circle cx="17" cy="17" r="2" stroke="#F4F0E8" strokeWidth="1.75" />
            </svg>
          </span>
          <div className="flex items-baseline gap-2">
            <span className="font-serif text-lg font-medium tracking-tight text-[#141311]">
              Herald
            </span>
            <span className="hidden font-mono text-[10px] uppercase tracking-wider text-[#847F75] sm:inline-block">
              Outreach Agent
            </span>
          </div>
        </a>

        <nav className="hidden items-center gap-7 text-xs font-medium uppercase tracking-[0.06em] text-[#58544D] md:flex">
          <a href="#simulation" className="transition-colors hover:text-[#D94E28]">
            Simulation
          </a>
          <a href="#telegram" className="transition-colors hover:text-[#D94E28]">
            Telegram Control
          </a>
          <a href="#architecture" className="transition-colors hover:text-[#D94E28]">
            Architecture
          </a>
          <a href="#setup" className="transition-colors hover:text-[#D94E28]">
            Self-Host
          </a>
        </nav>

        <a
          href={GITHUB_REPO_URL}
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-1.5 rounded-md bg-[#141311] px-3.5 py-1.5 text-xs font-medium text-[#F4F0E8] transition-all hover:bg-[#D94E28] active:scale-[0.98]"
        >
          <GitBranch size={13} weight="bold" />
          <span>GitHub</span>
          <ArrowUpRight size={12} weight="bold" />
        </a>
      </div>
    </header>
  );
}
