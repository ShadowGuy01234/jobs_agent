import { ArrowUpRight } from '@phosphor-icons/react';
import { GITHUB_REPO_URL } from '../data/simulationData';

export function Footer() {
  return (
    <footer className="bg-[#0F1115] py-10 text-white">
      <div className="mx-auto flex max-w-6xl flex-col justify-between gap-6 px-5 sm:px-8 md:flex-row md:items-center">
        <div>
          <div className="flex items-center gap-2.5">
            <span className="font-serif text-base font-medium text-white">Herald</span>
            <span className="text-[#4B5262]">·</span>
            <span className="font-mono text-xs text-[#9CA3AF]">MIT License</span>
          </div>
          <p className="mt-1.5 max-w-md text-xs leading-relaxed text-[#9CA3AF]">
            Static portfolio showcase &amp; interactive pipeline simulation for Herald. Live
            scraping, LangGraph execution, and Telegram control run on your own machine or VPS.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-5 text-xs text-[#D1D5DB]">
          <a
            href={`${GITHUB_REPO_URL}/blob/main/docs/ARCHITECTURE.md`}
            target="_blank"
            rel="noreferrer"
            className="transition-colors hover:text-white"
          >
            Architecture Docs
          </a>
          <a
            href={`${GITHUB_REPO_URL}/blob/main/docs/DISCOVERY_SOURCES.md`}
            target="_blank"
            rel="noreferrer"
            className="transition-colors hover:text-white"
          >
            Discovery Sources
          </a>
          <a
            href={`${GITHUB_REPO_URL}/blob/main/docs/DEPLOYMENT_AND_ORACLE.md`}
            target="_blank"
            rel="noreferrer"
            className="transition-colors hover:text-white"
          >
            Oracle Cloud Guide
          </a>
          <a
            href={GITHUB_REPO_URL}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 rounded bg-[#E04F26] px-3 py-1.5 font-medium text-white transition-colors hover:bg-[#C8411B]"
          >
            <span>GitHub Repo</span>
            <ArrowUpRight size={13} weight="bold" />
          </a>
        </div>
      </div>
    </footer>
  );
}
