import { useState } from 'react';
import { motion } from 'framer-motion';
import { Play, BarChart3, Users, Loader2 } from 'lucide-react';
import { TEAMS_WITH_ELO } from '../utils/simulator';
import { getFlag } from '../utils/countries';

interface SetupPanelStandaloneProps {
  groups: Record<string, string[]>;
  onRunSimulation: () => void;
  onRunMonteCarlo: (n: number) => void;
  monteCarloRunning: boolean;
  monteCarloProgress: number;
  hasSimulation: boolean;
  hasMonteCarloResults: boolean;
}

export default function SetupPanelStandalone({
  groups,
  onRunSimulation,
  onRunMonteCarlo,
  monteCarloRunning,
  monteCarloProgress,
  hasSimulation,
  hasMonteCarloResults,
}: SetupPanelStandaloneProps) {
  const [numSimulations, setNumSimulations] = useState(5000);

  const topTeams = Object.entries(TEAMS_WITH_ELO)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 10);

  return (
    <div className="max-w-4xl mx-auto space-y-8">
      {/* Welcome */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="card text-center"
      >
        <h2 className="text-2xl font-display font-bold text-wc-gold mb-4">
          Welcome to the World Cup 2026 Simulator
        </h2>
        <p className="text-white/60 max-w-2xl mx-auto">
          This probabilistic forecasting system uses Elo ratings and Monte Carlo simulation
          to predict tournament outcomes. Watch a single tournament unfold or run thousands
          of simulations to calculate win probabilities for each team.
        </p>
      </motion.div>

      {/* Quick Actions */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.1 }}
        className="grid grid-cols-1 md:grid-cols-2 gap-4"
      >
        <ActionCard
          title="Watch Tournament"
          description="Run a single simulated tournament and watch it unfold step by step"
          icon={<Play size={32} />}
          buttonText={hasSimulation ? "Run Again" : "Start Simulation"}
          onClick={onRunSimulation}
          color="green"
        />
        <ActionCard
          title="Calculate Probabilities"
          description="Run Monte Carlo simulations to estimate each team's chances"
          icon={<BarChart3 size={32} />}
          buttonText={monteCarloRunning ? "Running..." : hasMonteCarloResults ? "Run Again" : "Run Monte Carlo"}
          onClick={() => onRunMonteCarlo(numSimulations)}
          disabled={monteCarloRunning}
          loading={monteCarloRunning}
          color="gold"
        />
      </motion.div>

      {/* Monte Carlo Settings */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.2 }}
        className="card"
      >
        <h3 className="text-lg font-display font-semibold text-wc-gold mb-4">
          Monte Carlo Settings
        </h3>

        <div className="space-y-4">
          <div>
            <label className="block text-sm text-white/60 mb-2">
              Number of Simulations: <span className="text-wc-gold font-semibold">{numSimulations.toLocaleString()}</span>
            </label>
            <input
              type="range"
              min={100}
              max={20000}
              step={100}
              value={numSimulations}
              onChange={(e) => setNumSimulations(Number(e.target.value))}
              className="w-full accent-wc-gold"
            />
            <div className="flex justify-between text-xs text-white/40 mt-1">
              <span>100 (fast)</span>
              <span>20,000 (accurate)</span>
            </div>
          </div>

          <p className="text-sm text-white/40">
            More simulations = more accurate probabilities, but slower computation.
            5,000 simulations provides a good balance of speed and accuracy.
          </p>
        </div>

        {monteCarloRunning && (
          <div className="mt-4">
            <div className="flex items-center justify-between text-sm mb-2">
              <span className="text-white/60">Running simulations...</span>
              <span className="text-wc-gold">{Math.round(monteCarloProgress * 100)}%</span>
            </div>
            <div className="h-2 bg-white/10 rounded-full overflow-hidden">
              <motion.div
                className="h-full bg-gradient-to-r from-wc-gold to-yellow-400"
                initial={{ width: 0 }}
                animate={{ width: `${monteCarloProgress * 100}%` }}
              />
            </div>
          </div>
        )}
      </motion.div>

      {/* Top Teams */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.3 }}
        className="card"
      >
        <h3 className="text-lg font-display font-semibold text-wc-gold mb-4">
          Top 10 Teams by Elo Rating
        </h3>

        <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
          {topTeams.map(([team, elo], idx) => (
            <div
              key={team}
              className="p-3 bg-white/5 rounded-lg text-center"
            >
              <div className="text-xs text-white/40 mb-1">#{idx + 1}</div>
              <div className="text-3xl mb-1">{getFlag(team)}</div>
              <div className="font-medium text-sm truncate" title={team}>{team}</div>
              <div className="text-xs text-wc-gold mt-1">{elo}</div>
            </div>
          ))}
        </div>
      </motion.div>

      {/* Groups Preview */}
      {Object.keys(groups).length > 0 && (
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.4 }}
          className="card"
        >
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-lg font-display font-semibold text-wc-gold">
              Group Draw Preview
            </h3>
            <span className="text-sm text-white/40">
              <Users size={16} className="inline mr-1" />
              48 Teams • 12 Groups
            </span>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-3">
            {Object.entries(groups).sort().map(([letter, teams]) => (
              <div key={letter} className="p-3 bg-white/5 rounded-lg">
                <div className="text-sm font-semibold text-wc-gold mb-2">Group {letter}</div>
                <div className="space-y-1">
                  {teams.map((team) => (
                    <div key={team} className="flex items-center gap-2 text-sm">
                      <span>{getFlag(team)}</span>
                      <span className="truncate text-white/80" title={team}>
                        {team.length > 8 ? team.slice(0, 8) + '...' : team}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </motion.div>
      )}

      {/* How It Works */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.5 }}
        className="card"
      >
        <h3 className="text-lg font-display font-semibold text-wc-gold mb-4">
          How It Works
        </h3>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div>
            <div className="text-2xl mb-2">📊</div>
            <h4 className="font-semibold mb-1">Elo Ratings</h4>
            <p className="text-sm text-white/60">
              Teams are ranked using the Elo rating system, which calculates relative strength based on match results.
            </p>
          </div>
          <div>
            <div className="text-2xl mb-2">🎲</div>
            <h4 className="font-semibold mb-1">Match Simulation</h4>
            <p className="text-sm text-white/60">
              Each match outcome is sampled probabilistically based on the Elo difference between teams.
            </p>
          </div>
          <div>
            <div className="text-2xl mb-2">📈</div>
            <h4 className="font-semibold mb-1">Monte Carlo</h4>
            <p className="text-sm text-white/60">
              Running thousands of tournament simulations reveals the probability distribution of outcomes.
            </p>
          </div>
        </div>
      </motion.div>
    </div>
  );
}

interface ActionCardProps {
  title: string;
  description: string;
  icon: React.ReactNode;
  buttonText: string;
  onClick: () => void;
  disabled?: boolean;
  loading?: boolean;
  color: 'green' | 'gold';
}

function ActionCard({ title, description, icon, buttonText, onClick, disabled, loading, color }: ActionCardProps) {
  return (
    <div className="card flex flex-col">
      <div className={`w-16 h-16 rounded-xl flex items-center justify-center mb-4 ${
        color === 'green' ? 'bg-wc-green/20 text-wc-green' : 'bg-wc-gold/20 text-wc-gold'
      }`}>
        {icon}
      </div>
      <h3 className="text-xl font-display font-semibold mb-2">{title}</h3>
      <p className="text-white/60 text-sm mb-4 flex-1">{description}</p>
      <button
        onClick={onClick}
        disabled={disabled}
        className={`w-full py-3 rounded-lg font-semibold transition-all duration-200 flex items-center justify-center gap-2 ${
          color === 'green'
            ? 'bg-wc-green hover:bg-green-400 text-wc-deep'
            : 'bg-wc-gold hover:bg-yellow-400 text-wc-deep'
        } disabled:opacity-50 disabled:cursor-not-allowed`}
      >
        {loading && <Loader2 size={18} className="animate-spin" />}
        {buttonText}
      </button>
    </div>
  );
}
