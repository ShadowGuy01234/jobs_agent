import { ArrowUpRight } from '@phosphor-icons/react';
import { GITHUB_REPO_URL } from '../data/simulationData';

export function Footer() {
  return (
    <footer className="border-t border-white/10 bg-[#0F1B3D] py-10 text-white">
      <div className="mx-auto flex max-w-[1480px] flex-col justify-between gap-6 px-5 sm:px-8 lg:px-12 md:flex-row md:items-center">
        <div>
          <div className="flex items-center gap-2.5">
            <span className="font-serif text-base font-medium text-white">Herald</span>
            <span className="text-white/30">·</span>
            <span className="font-mono text-xs text-white/65">MIT License</span>
          </div>
          <p className="mt-1.5 max-w-md text-xs leading-relaxed text-white/75">
            Static portfolio showcase &amp; interactive pipeline simulation for Herald. Live
            scraping, LangGraph execution, and Telegram control run on your own machine or VPS.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-5 text-xs text-white/80">
          <a
            href={`${GITHUB_REPO_URL}/blob/main/docs/ARCHITECTURE.md`}
            target="_blank"
            rel="noreferrer"
            className="transition-colors hover:text-[#FF3D8B]"
          >
            Architecture Docs
          </a>
          <a
            href={`${GITHUB_REPO_URL}/blob/main/docs/DISCOVERY_SOURCES.md`}
            target="_blank"
            rel="noreferrer"
            className="transition-colors hover:text-[#FF3D8B]"
          >
            Discovery Sources
          </a>
          <a
            href={`${GITHUB_REPO_URL}/blob/main/docs/DEPLOYMENT_AND_ORACLE.md`}
            target="_blank"
            rel="noreferrer"
            className="transition-colors hover:text-[#FF3D8B]"
          >
            Oracle Cloud Guide
          </a>
          <a
            href={GITHUB_REPO_URL}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 rounded bg-[#FF3D8B] px-3.5 py-1.5 font-semibold text-white transition-colors hover:bg-[#E02E78]"
          >
            <span>GitHub Repo</span>
            <ArrowUpRight size={13} weight="bold" />
          </a>
        </div>
      </div>
    </footer>
  );
}
