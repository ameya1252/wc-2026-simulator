import { useState } from 'react';
import { motion } from 'framer-motion';
import { Zap, Play, BarChart3, CheckCircle, Loader2, AlertCircle } from 'lucide-react';
import { useTrainModel } from '../hooks';
import type { HealthCheck } from '../types';

interface SetupPanelProps {
  healthCheck: HealthCheck | null;
  isModelTrained: boolean;
  onModelTrained: () => void;
  onRunSimulation: () => void;
  onRunMonteCarlo: (n: number) => void;
  simulationLoading: boolean;
  monteCarloRunning: boolean;
  monteCarloProgress: number;
}

export default function SetupPanel({
  healthCheck,
  isModelTrained,
  onModelTrained,
  onRunSimulation,
  onRunMonteCarlo,
  simulationLoading,
  monteCarloRunning,
  monteCarloProgress,
}: SetupPanelProps) {
  const [numSimulations, setNumSimulations] = useState(10000);
  const { train, training, result, error } = useTrainModel();

  const handleTrain = async () => {
    try {
      await train();
      onModelTrained();
    } catch (e) {
      console.error('Training failed:', e);
    }
  };

  const steps = [
    {
      id: 'data',
      title: 'Data Loaded',
      description: 'Historical match data and Elo ratings',
      completed: healthCheck?.data_loaded ?? false,
      icon: CheckCircle,
    },
    {
      id: 'train',
      title: 'Train Model',
      description: 'Train match prediction model',
      completed: isModelTrained,
      icon: Zap,
      action: handleTrain,
      loading: training,
    },
    {
      id: 'simulate',
      title: 'Run Simulation',
      description: 'Watch a tournament unfold',
      completed: false,
      icon: Play,
      action: onRunSimulation,
      loading: simulationLoading,
      disabled: !isModelTrained,
    },
    {
      id: 'montecarlo',
      title: 'Monte Carlo',
      description: 'Calculate probabilities',
      completed: false,
      icon: BarChart3,
      action: () => onRunMonteCarlo(numSimulations),
      loading: monteCarloRunning,
      disabled: !isModelTrained,
    },
  ];

  return (
    <div className="max-w-4xl mx-auto space-y-8">
      {/* System Status */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="card"
      >
        <h2 className="text-xl font-display font-semibold text-wc-gold mb-4">
          System Status
        </h2>
        
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <StatusIndicator
            label="API"
            status={healthCheck?.status === 'healthy'}
          />
          <StatusIndicator
            label="Data"
            status={healthCheck?.data_loaded ?? false}
          />
          <StatusIndicator
            label="Groups"
            status={healthCheck?.groups_defined ?? false}
          />
          <StatusIndicator
            label="Model"
            status={isModelTrained}
          />
        </div>
      </motion.div>

      {/* Setup Steps */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.1 }}
        className="card"
      >
        <h2 className="text-xl font-display font-semibold text-wc-gold mb-6">
          Get Started
        </h2>

        <div className="space-y-4">
          {steps.map((step, index) => (
            <StepCard
              key={step.id}
              step={step}
              index={index}
            />
          ))}
        </div>
      </motion.div>

      {/* Monte Carlo Settings */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.2 }}
        className="card"
      >
        <h2 className="text-xl font-display font-semibold text-wc-gold mb-4">
          Monte Carlo Settings
        </h2>

        <div className="space-y-4">
          <div>
            <label className="block text-sm text-white/60 mb-2">
              Number of Simulations
            </label>
            <input
              type="range"
              min={100}
              max={50000}
              step={100}
              value={numSimulations}
              onChange={(e) => setNumSimulations(Number(e.target.value))}
              className="w-full accent-wc-gold"
            />
            <div className="flex justify-between text-sm text-white/40 mt-1">
              <span>100</span>
              <span className="text-wc-gold font-semibold">{numSimulations.toLocaleString()}</span>
              <span>50,000</span>
            </div>
          </div>

          <p className="text-sm text-white/40">
            More simulations = more accurate probabilities, but slower computation.
            10,000 simulations is recommended for a good balance.
          </p>
        </div>

        {monteCarloRunning && (
          <div className="mt-4">
            <div className="flex items-center justify-between text-sm mb-2">
              <span className="text-white/60">Running simulations...</span>
              <span className="text-wc-gold">{Math.round(monteCarloProgress * 100)}%</span>
            </div>
            <div className="progress-bar">
              <div
                className="progress-bar-fill"
                style={{ width: `${monteCarloProgress * 100}%` }}
              />
            </div>
          </div>
        )}
      </motion.div>

      {/* Training Results */}
      {result && (
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="card"
        >
          <h2 className="text-xl font-display font-semibold text-wc-gold mb-4">
            Model Training Results
          </h2>

          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <MetricCard
              label="Training Samples"
              value={result.training_samples.toLocaleString()}
            />
            <MetricCard
              label="Test Samples"
              value={result.test_samples.toLocaleString()}
            />
            <MetricCard
              label="Accuracy"
              value={`${(result.metrics.accuracy * 100).toFixed(1)}%`}
            />
            <MetricCard
              label="Log Loss"
              value={result.metrics.log_loss.toFixed(4)}
            />
          </div>
        </motion.div>
      )}

      {error && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          className="p-4 bg-red-500/20 border border-red-500/50 rounded-lg flex items-center gap-3"
        >
          <AlertCircle className="text-red-400" />
          <span className="text-red-200">{error.message}</span>
        </motion.div>
      )}
    </div>
  );
}

function StatusIndicator({ label, status }: { label: string; status: boolean }) {
  return (
    <div className="flex items-center gap-2 p-3 bg-white/5 rounded-lg">
      <div
        className={`w-3 h-3 rounded-full ${
          status ? 'bg-wc-green' : 'bg-white/20'
        }`}
      />
      <span className={status ? 'text-white' : 'text-white/40'}>{label}</span>
    </div>
  );
}

interface Step {
  id: string;
  title: string;
  description: string;
  completed: boolean;
  icon: React.ElementType;
  action?: () => void;
  loading?: boolean;
  disabled?: boolean;
}

function StepCard({ step, index }: { step: Step; index: number }) {
  const Icon = step.icon;

  return (
    <motion.div
      initial={{ opacity: 0, x: -20 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ delay: index * 0.1 }}
      className={`
        flex items-center gap-4 p-4 rounded-lg border transition-all duration-300
        ${step.completed
          ? 'bg-wc-green/10 border-wc-green/30'
          : step.disabled
            ? 'bg-white/5 border-white/10 opacity-50'
            : 'bg-white/5 border-white/10 hover:bg-white/10'
        }
      `}
    >
      <div
        className={`
          w-12 h-12 rounded-full flex items-center justify-center
          ${step.completed ? 'bg-wc-green' : 'bg-wc-accent'}
        `}
      >
        {step.loading ? (
          <Loader2 className="w-6 h-6 text-white animate-spin" />
        ) : (
          <Icon className="w-6 h-6 text-white" />
        )}
      </div>

      <div className="flex-1">
        <h3 className="font-semibold text-white">{step.title}</h3>
        <p className="text-sm text-white/60">{step.description}</p>
      </div>

      {step.action && !step.completed && (
        <button
          onClick={step.action}
          disabled={step.disabled || step.loading}
          className="btn-primary"
        >
          {step.loading ? 'Running...' : 'Start'}
        </button>
      )}

      {step.completed && (
        <CheckCircle className="w-6 h-6 text-wc-green" />
      )}
    </motion.div>
  );
}

function MetricCard({ label, value }: { label: string; value: string }) {
  return (
    <div className="p-4 bg-white/5 rounded-lg text-center">
      <div className="text-2xl font-display font-bold text-wc-gold">{value}</div>
      <div className="text-sm text-white/60 mt-1">{label}</div>
    </div>
  );
}
