import { useState, useCallback, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Trophy, Play, BarChart3, Settings, RotateCcw } from 'lucide-react';
import Header from './components/Header';
import GroupStage from './components/GroupStage';
import TournamentBracket from './components/TournamentBracket';
import ProbabilityDashboard from './components/ProbabilityDashboard';
import SimulationControls from './components/SimulationControls';
import SetupPanelStandalone from './components/SetupPanelStandalone';
import type { SimulationState, SimulationResults } from './types';
import { generateGroups, simulateStepByStep, runMonteCarloSimulations } from './utils/simulator';

type View = 'setup' | 'groups' | 'bracket' | 'probabilities';

function App() {
  const [view, setView] = useState<View>('setup');
  const [groups, setGroups] = useState<Record<string, string[]>>({});
  const [simulationSteps, setSimulationSteps] = useState<SimulationState[]>([]);
  const [currentStep, setCurrentStep] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [speed, setSpeed] = useState(500);
  const [champion, setChampion] = useState<string | null>(null);
  const [monteCarloResults, setMonteCarloResults] = useState<SimulationResults | null>(null);
  const [monteCarloRunning, setMonteCarloRunning] = useState(false);
  const [monteCarloProgress, setMonteCarloProgress] = useState(0);
  
  const intervalRef = useRef<number | null>(null);

  useEffect(() => {
    setGroups(generateGroups());
  }, []);

  const handleRunSimulation = useCallback(() => {
    const newGroups = generateGroups();
    setGroups(newGroups);
    const steps: SimulationState[] = [];
    const generator = simulateStepByStep(newGroups);
    for (const state of generator) {
      steps.push(JSON.parse(JSON.stringify(state)));
    }
    setSimulationSteps(steps);
    setCurrentStep(0);
    setChampion(steps[steps.length - 1]?.champion || null);
    setView('groups');
  }, []);

  const handleRunMonteCarlo = useCallback((n: number) => {
    setMonteCarloRunning(true);
    setMonteCarloProgress(0);
    setTimeout(() => {
      const results = runMonteCarloSimulations(groups, n, (p) => setMonteCarloProgress(p));
      setMonteCarloResults(results);
      setMonteCarloRunning(false);
      setMonteCarloProgress(1);
      setView('probabilities');
    }, 100);
  }, [groups]);

  const play = useCallback(() => setIsPlaying(true), []);
  const pause = useCallback(() => setIsPlaying(false), []);
  const reset = useCallback(() => { setCurrentStep(0); setIsPlaying(false); }, []);
  const skipToEnd = useCallback(() => { setCurrentStep(simulationSteps.length - 1); setIsPlaying(false); }, [simulationSteps.length]);

  useEffect(() => {
    if (isPlaying && currentStep < simulationSteps.length - 1) {
      intervalRef.current = window.setTimeout(() => setCurrentStep((prev) => prev + 1), speed);
    } else if (currentStep >= simulationSteps.length - 1) {
      setIsPlaying(false);
    }
    return () => { if (intervalRef.current) clearTimeout(intervalRef.current); };
  }, [isPlaying, currentStep, simulationSteps.length, speed]);

  const currentState = simulationSteps[currentStep] || null;

  const handleReset = useCallback(() => {
    setGroups(generateGroups());
    setSimulationSteps([]);
    setCurrentStep(0);
    setChampion(null);
    setMonteCarloResults(null);
    setView('setup');
  }, []);

  return (
    <div className="min-h-screen bg-gradient-to-br from-wc-deep via-wc-navy to-wc-accent text-white">
      <div className="fixed inset-0 opacity-5 pointer-events-none">
        <div className="absolute inset-0" style={{
          backgroundImage: `url("data:image/svg+xml,%3Csvg width='60' height='60' viewBox='0 0 60 60' xmlns='http://www.w3.org/2000/svg'%3E%3Cg fill='none' fill-rule='evenodd'%3E%3Cg fill='%23ffffff' fill-opacity='1'%3E%3Cpath d='M36 34v-4h-2v4h-4v2h4v4h2v-4h4v-2h-4zm0-30V0h-2v4h-4v2h4v4h2V6h4V4h-4zM6 34v-4H4v4H0v2h4v4h2v-4h4v-2H6zM6 4V0H4v4H0v2h4v4h2V6h4V4H6z'/%3E%3C/g%3E%3C/g%3E%3C/svg%3E")`,
        }} />
      </div>

      <Header />

      <nav className="sticky top-0 z-40 bg-wc-deep/80 backdrop-blur-lg border-b border-white/10">
        <div className="max-w-7xl mx-auto px-4">
          <div className="flex items-center justify-between py-2">
            <div className="flex items-center space-x-1">
              <NavButton active={view === 'setup'} onClick={() => setView('setup')} icon={<Settings size={18} />} label="Setup" />
              <NavButton active={view === 'groups'} onClick={() => setView('groups')} icon={<Play size={18} />} label="Groups" disabled={simulationSteps.length === 0} />
              <NavButton active={view === 'bracket'} onClick={() => setView('bracket')} icon={<Trophy size={18} />} label="Bracket" disabled={simulationSteps.length === 0} />
              <NavButton active={view === 'probabilities'} onClick={() => setView('probabilities')} icon={<BarChart3 size={18} />} label="Probabilities" disabled={!monteCarloResults} />
            </div>
            <button onClick={handleReset} className="flex items-center gap-2 px-3 py-2 text-white/60 hover:text-white transition-colors">
              <RotateCcw size={16} />
              <span className="hidden sm:inline">Reset</span>
            </button>
          </div>
        </div>
      </nav>

      <main className="max-w-7xl mx-auto px-4 py-8">
        <AnimatePresence mode="wait">
          {view === 'setup' && (
            <motion.div key="setup" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -20 }} transition={{ duration: 0.3 }}>
              <SetupPanelStandalone groups={groups} onRunSimulation={handleRunSimulation} onRunMonteCarlo={handleRunMonteCarlo} monteCarloRunning={monteCarloRunning} monteCarloProgress={monteCarloProgress} hasSimulation={simulationSteps.length > 0} hasMonteCarloResults={!!monteCarloResults} />
            </motion.div>
          )}
          {view === 'groups' && currentState && (
            <motion.div key="groups" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -20 }} transition={{ duration: 0.3 }}>
              <SimulationControls isPlaying={isPlaying} currentStep={currentStep} totalSteps={simulationSteps.length} speed={speed} onPlay={play} onPause={pause} onReset={reset} onSkipToEnd={skipToEnd} onSpeedChange={setSpeed} onStepChange={setCurrentStep} />
              <GroupStage state={currentState} />
            </motion.div>
          )}
          {view === 'bracket' && currentState && (
            <motion.div key="bracket" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -20 }} transition={{ duration: 0.3 }}>
              <SimulationControls isPlaying={isPlaying} currentStep={currentStep} totalSteps={simulationSteps.length} speed={speed} onPlay={play} onPause={pause} onReset={reset} onSkipToEnd={skipToEnd} onSpeedChange={setSpeed} onStepChange={setCurrentStep} />
              <TournamentBracket state={currentState} champion={champion} />
            </motion.div>
          )}
          {view === 'probabilities' && monteCarloResults && (
            <motion.div key="probabilities" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -20 }} transition={{ duration: 0.3 }}>
              <ProbabilityDashboard results={monteCarloResults} />
            </motion.div>
          )}
        </AnimatePresence>
      </main>

      <footer className="mt-auto py-8 text-center text-white/40 text-sm">
        <p>World Cup 2026 Probabilistic Forecasting System</p>
        <p className="mt-1">Built with Elo Ratings • Monte Carlo Simulation • React</p>
      </footer>
    </div>
  );
}

function NavButton({ active, onClick, icon, label, disabled }: { active: boolean; onClick: () => void; icon: React.ReactNode; label: string; disabled?: boolean }) {
  return (
    <button onClick={onClick} disabled={disabled} className={`flex items-center gap-2 px-4 py-2 rounded-lg font-medium transition-all duration-200 ${active ? 'bg-wc-gold text-wc-deep' : 'text-white/70 hover:text-white hover:bg-white/10'} ${disabled ? 'opacity-40 cursor-not-allowed' : ''}`}>
      {icon}
      <span className="hidden sm:inline">{label}</span>
    </button>
  );
}

export default App;
