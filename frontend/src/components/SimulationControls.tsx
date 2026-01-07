import { motion } from 'framer-motion';
import { Play, Pause, RotateCcw, SkipForward, Gauge } from 'lucide-react';

interface SimulationControlsProps {
  isPlaying: boolean;
  currentStep: number;
  totalSteps: number;
  speed: number;
  onPlay: () => void;
  onPause: () => void;
  onReset: () => void;
  onSkipToEnd: () => void;
  onSpeedChange: (speed: number) => void;
  onStepChange: (step: number) => void;
}

export default function SimulationControls({
  isPlaying,
  currentStep,
  totalSteps,
  speed,
  onPlay,
  onPause,
  onReset,
  onSkipToEnd,
  onSpeedChange,
  onStepChange,
}: SimulationControlsProps) {
  const speedOptions = [
    { value: 2000, label: '0.5x' },
    { value: 1000, label: '1x' },
    { value: 500, label: '2x' },
    { value: 200, label: '5x' },
    { value: 50, label: '20x' },
  ];

  const progress = totalSteps > 0 ? (currentStep / (totalSteps - 1)) * 100 : 0;

  return (
    <motion.div
      initial={{ opacity: 0, y: -10 }}
      animate={{ opacity: 1, y: 0 }}
      className="mb-6 card"
    >
      <div className="flex flex-col md:flex-row md:items-center gap-4">
        {/* Playback Controls */}
        <div className="flex items-center gap-2">
          <button
            onClick={onReset}
            className="p-2 rounded-lg bg-white/10 hover:bg-white/20 transition-colors"
            title="Reset"
          >
            <RotateCcw size={20} />
          </button>

          <button
            onClick={isPlaying ? onPause : onPlay}
            className="p-3 rounded-lg bg-wc-gold text-wc-deep hover:bg-yellow-400 transition-colors"
            title={isPlaying ? 'Pause' : 'Play'}
          >
            {isPlaying ? <Pause size={24} /> : <Play size={24} />}
          </button>

          <button
            onClick={onSkipToEnd}
            className="p-2 rounded-lg bg-white/10 hover:bg-white/20 transition-colors"
            title="Skip to End"
          >
            <SkipForward size={20} />
          </button>
        </div>

        {/* Progress Bar */}
        <div className="flex-1">
          <div className="flex items-center gap-3">
            <span className="text-sm text-white/60 w-20">
              Step {currentStep + 1} / {totalSteps}
            </span>
            <input
              type="range"
              min={0}
              max={Math.max(0, totalSteps - 1)}
              value={currentStep}
              onChange={(e) => onStepChange(Number(e.target.value))}
              className="flex-1 accent-wc-gold"
            />
          </div>
          <div className="mt-2 h-1 bg-white/10 rounded-full overflow-hidden">
            <motion.div
              className="h-full bg-gradient-to-r from-wc-gold to-yellow-400"
              initial={{ width: 0 }}
              animate={{ width: `${progress}%` }}
              transition={{ duration: 0.3 }}
            />
          </div>
        </div>

        {/* Speed Control */}
        <div className="flex items-center gap-2">
          <Gauge size={18} className="text-white/60" />
          <div className="flex gap-1">
            {speedOptions.map((option) => (
              <button
                key={option.value}
                onClick={() => onSpeedChange(option.value)}
                className={`
                  px-2 py-1 text-sm rounded transition-colors
                  ${speed === option.value
                    ? 'bg-wc-gold text-wc-deep font-semibold'
                    : 'bg-white/10 text-white/60 hover:bg-white/20'
                  }
                `}
              >
                {option.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Stage Indicator */}
      <div className="mt-4 flex items-center gap-2 text-sm">
        <span className="text-white/40">Current Stage:</span>
        <span className="px-3 py-1 bg-wc-accent rounded-full font-medium capitalize">
          {getStageLabel(currentStep, totalSteps)}
        </span>
      </div>
    </motion.div>
  );
}

function getStageLabel(currentStep: number, totalSteps: number): string {
  if (totalSteps === 0) return 'Not Started';
  
  const progress = currentStep / totalSteps;
  
  if (progress < 0.7) return 'Group Stage';
  if (progress < 0.75) return 'Round of 32';
  if (progress < 0.8) return 'Round of 16';
  if (progress < 0.85) return 'Quarter Finals';
  if (progress < 0.9) return 'Semi Finals';
  if (progress < 1) return 'Final';
  return 'Complete';
}
