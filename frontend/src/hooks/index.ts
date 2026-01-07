// Custom React hooks for World Cup 2026 Simulator

import { useState, useEffect, useCallback, useRef } from 'react';
import type {
  HealthCheck,
  Team,
  Groups,
  TrainResponse,
  SimulationResults,
  SimulationState,
  SimulationStep,
} from '../types';
import * as api from '../utils/api';

// Health check hook
export function useHealthCheck() {
  const [data, setData] = useState<HealthCheck | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);

  const refetch = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await api.getHealthCheck();
      setData(result);
    } catch (e) {
      setError(e as Error);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refetch();
  }, [refetch]);

  return { data, loading, error, refetch };
}

// Teams hook
export function useTeams() {
  const [teams, setTeams] = useState<Team[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);

  useEffect(() => {
    async function fetchTeams() {
      try {
        const result = await api.getTeams();
        setTeams(result.teams);
      } catch (e) {
        setError(e as Error);
      } finally {
        setLoading(false);
      }
    }
    fetchTeams();
  }, []);

  return { teams, loading, error };
}

// Groups hook
export function useGroups() {
  const [groups, setGroups] = useState<Groups>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);

  useEffect(() => {
    async function fetchGroups() {
      try {
        const result = await api.getGroups();
        setGroups(result.groups);
      } catch (e) {
        setError(e as Error);
      } finally {
        setLoading(false);
      }
    }
    fetchGroups();
  }, []);

  return { groups, loading, error };
}

// Model training hook
export function useTrainModel() {
  const [training, setTraining] = useState(false);
  const [result, setResult] = useState<TrainResponse | null>(null);
  const [error, setError] = useState<Error | null>(null);

  const train = useCallback(async (testSplitDate?: string) => {
    setTraining(true);
    setError(null);
    try {
      const response = await api.trainModel(testSplitDate);
      setResult(response);
      return response;
    } catch (e) {
      setError(e as Error);
      throw e;
    } finally {
      setTraining(false);
    }
  }, []);

  return { train, training, result, error };
}

// Monte Carlo simulation hook
export function useMonteCarloSimulation() {
  const [running, setRunning] = useState(false);
  const [progress, setProgress] = useState(0);
  const [results, setResults] = useState<SimulationResults | null>(null);
  const [error, setError] = useState<Error | null>(null);
  const cancelPollRef = useRef<(() => void) | null>(null);

  const startSimulation = useCallback(async (nSimulations: number = 1000) => {
    setRunning(true);
    setProgress(0);
    setError(null);

    try {
      await api.startSimulation(nSimulations);

      // Poll for progress
      cancelPollRef.current = api.pollSimulationProgress(
        (p) => setProgress(p),
        async () => {
          try {
            const res = await api.getResults();
            setResults(res);
          } catch (e) {
            setError(e as Error);
          } finally {
            setRunning(false);
          }
        },
        300
      );
    } catch (e) {
      setError(e as Error);
      setRunning(false);
    }
  }, []);

  const cancelSimulation = useCallback(() => {
    if (cancelPollRef.current) {
      cancelPollRef.current();
      cancelPollRef.current = null;
    }
    setRunning(false);
  }, []);

  useEffect(() => {
    return () => {
      if (cancelPollRef.current) {
        cancelPollRef.current();
      }
    };
  }, []);

  return { startSimulation, cancelSimulation, running, progress, results, error };
}

// Single simulation hook with step-by-step playback
export function useSingleSimulation() {
  const [loading, setLoading] = useState(false);
  const [steps, setSteps] = useState<SimulationStep[]>([]);
  const [currentStep, setCurrentStep] = useState(0);
  const [finalState, setFinalState] = useState<SimulationState | null>(null);
  const [champion, setChampion] = useState<string | null>(null);
  const [error, setError] = useState<Error | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [speed, setSpeed] = useState(1000); // ms between steps
  
  const intervalRef = useRef<number | null>(null);

  const runSimulation = useCallback(async (randomSeed?: number) => {
    setLoading(true);
    setError(null);
    setSteps([]);
    setCurrentStep(0);
    setIsPlaying(false);

    try {
      const result = await api.runSingleSimulation(randomSeed);
      setSteps(result.steps);
      setFinalState(result.final_state);
      setChampion(result.champion);
    } catch (e) {
      setError(e as Error);
    } finally {
      setLoading(false);
    }
  }, []);

  const play = useCallback(() => {
    setIsPlaying(true);
  }, []);

  const pause = useCallback(() => {
    setIsPlaying(false);
  }, []);

  const reset = useCallback(() => {
    setCurrentStep(0);
    setIsPlaying(false);
  }, []);

  const skipToEnd = useCallback(() => {
    setCurrentStep(steps.length - 1);
    setIsPlaying(false);
  }, [steps.length]);

  const goToStep = useCallback((step: number) => {
    setCurrentStep(Math.max(0, Math.min(step, steps.length - 1)));
  }, [steps.length]);

  // Auto-advance when playing
  useEffect(() => {
    if (isPlaying && currentStep < steps.length - 1) {
      intervalRef.current = window.setTimeout(() => {
        setCurrentStep((prev) => prev + 1);
      }, speed);
    } else if (currentStep >= steps.length - 1) {
      setIsPlaying(false);
    }

    return () => {
      if (intervalRef.current) {
        clearTimeout(intervalRef.current);
      }
    };
  }, [isPlaying, currentStep, steps.length, speed]);

  const currentState = steps[currentStep]?.state || null;

  return {
    runSimulation,
    loading,
    steps,
    currentStep,
    currentState,
    finalState,
    champion,
    error,
    isPlaying,
    speed,
    setSpeed,
    play,
    pause,
    reset,
    skipToEnd,
    goToStep,
    totalSteps: steps.length,
  };
}

// Animation frame hook for smooth updates
export function useAnimationFrame(callback: (deltaTime: number) => void, deps: unknown[] = []) {
  const requestRef = useRef<number>();
  const previousTimeRef = useRef<number>();

  useEffect(() => {
    const animate = (time: number) => {
      if (previousTimeRef.current !== undefined) {
        const deltaTime = time - previousTimeRef.current;
        callback(deltaTime);
      }
      previousTimeRef.current = time;
      requestRef.current = requestAnimationFrame(animate);
    };

    requestRef.current = requestAnimationFrame(animate);
    return () => {
      if (requestRef.current) {
        cancelAnimationFrame(requestRef.current);
      }
    };
  }, [callback, ...deps]);
}

// Debounce hook
export function useDebounce<T>(value: T, delay: number): T {
  const [debouncedValue, setDebouncedValue] = useState<T>(value);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedValue(value);
    }, delay);

    return () => {
      clearTimeout(timer);
    };
  }, [value, delay]);

  return debouncedValue;
}
