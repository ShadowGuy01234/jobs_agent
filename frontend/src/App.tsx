import { useState } from 'react';
import { ArchitectureBento } from './components/ArchitectureBento';
import { Footer } from './components/Footer';
import { Hero } from './components/Hero';
import { Navbar } from './components/Navbar';
import { PipelineSimulator } from './components/PipelineSimulator';
import { SetupSection } from './components/SetupSection';
import { TelegramControlCenter } from './components/TelegramControlCenter';

export function App() {
  const [runSignal, setRunSignal] = useState(0);

  const handleStartSimulation = () => {
    setRunSignal((n) => n + 1);
    const el = document.getElementById('simulation');
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  return (
    <div className="min-h-screen bg-[#F4F0E8] text-[#141311]">
      <Navbar />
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
