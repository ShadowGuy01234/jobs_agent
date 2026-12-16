import { useEffect, useState } from 'react';
import { ArchitectureBento } from './components/ArchitectureBento';
import { Footer } from './components/Footer';
import { Hero } from './components/Hero';
import { Navbar } from './components/Navbar';
import { PipelineSimulator } from './components/PipelineSimulator';
import { SetupSection } from './components/SetupSection';
import { TelegramControlCenter } from './components/TelegramControlCenter';

export function App() {
  const [runSignal, setRunSignal] = useState(0);
  const [scrollProgress, setScrollProgress] = useState(0);

  useEffect(() => {
    const onScroll = () => {
      const doc = document.documentElement;
      const maxScroll = doc.scrollHeight - window.innerHeight;
      const pct = maxScroll > 0 ? Math.min(100, Math.max(0, (window.scrollY / maxScroll) * 100)) : 0;
      setScrollProgress(pct);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const handleStartSimulation = () => {
    setRunSignal((n) => n + 1);
    const el = document.getElementById('simulation');
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  return (
    <div className="min-h-screen bg-white text-[#0F1115]">
      <Navbar scrollProgress={scrollProgress} />
      <main>
        <Hero onStartSimulation={handleStartSimulation} />
        <PipelineSimulator externalRunSignal={runSignal} />
        <TelegramControlCenter />
        <ArchitectureBento />
        <SetupSection />
      </main>
      <Footer />
    </div>
  );
}

export default App;
