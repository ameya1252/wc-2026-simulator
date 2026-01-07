// API utility functions for World Cup 2026 Simulator

import type {
  HealthCheck,
  Team,
  Groups,
  TrainResponse,
  SimulationResults,
  SimulationState,
  SimulationStep,
  MatchPrediction,
} from '../types';

const API_BASE = '/api';

class APIError extends Error {
  constructor(public status: number, message: string) {
    super(message);
    this.name = 'APIError';
  }
}

async function fetchAPI<T>(endpoint: string, options?: RequestInit): Promise<T> {
  const response = await fetch(`${API_BASE}${endpoint}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...options?.headers,
    },
  });

  if (!response.ok) {
    const error = await response.json().catch(() => ({ detail: 'Unknown error' }));
    throw new APIError(response.status, error.detail || 'Request failed');
  }

  return response.json();
}

// Health check
export async function getHealthCheck(): Promise<HealthCheck> {
  return fetchAPI<HealthCheck>('/');
}

// Teams
export async function getTeams(): Promise<{ teams: Team[] }> {
  return fetchAPI<{ teams: Team[] }>('/teams');
}

// Groups
export async function getGroups(): Promise<{ groups: Groups }> {
  return fetchAPI<{ groups: Groups }>('/groups');
}

// Training
export async function trainModel(testSplitDate?: string): Promise<TrainResponse> {
  return fetchAPI<TrainResponse>('/train', {
    method: 'POST',
    body: JSON.stringify({ test_split_date: testSplitDate || '2024-01-01' }),
  });
}

// Simulations
export async function startSimulation(
  nSimulations: number = 1000,
  randomSeed?: number
): Promise<{ status: string; n_simulations: number }> {
  return fetchAPI<{ status: string; n_simulations: number }>('/simulate', {
    method: 'POST',
    body: JSON.stringify({ n_simulations: nSimulations, random_seed: randomSeed }),
  });
}

export async function getSimulationProgress(): Promise<{
  is_running: boolean;
  progress: number;
}> {
  return fetchAPI<{ is_running: boolean; progress: number }>('/simulate/progress');
}

export async function runSingleSimulation(randomSeed?: number): Promise<{
  final_state: SimulationState;
  steps: SimulationStep[];
  champion: string;
}> {
  return fetchAPI<{
    final_state: SimulationState;
    steps: SimulationStep[];
    champion: string;
  }>('/simulate/single', {
    method: 'POST',
    body: JSON.stringify({ random_seed: randomSeed }),
  });
}

// Results
export async function getResults(): Promise<SimulationResults> {
  return fetchAPI<SimulationResults>('/results');
}

// Match prediction
export async function predictMatch(teamA: string, teamB: string): Promise<MatchPrediction> {
  return fetchAPI<MatchPrediction>(`/predict/${encodeURIComponent(teamA)}/${encodeURIComponent(teamB)}`);
}

// Utility to poll simulation progress
export function pollSimulationProgress(
  onProgress: (progress: number) => void,
  onComplete: () => void,
  intervalMs: number = 500
): () => void {
  let isPolling = true;

  const poll = async () => {
    if (!isPolling) return;

    try {
      const { is_running, progress } = await getSimulationProgress();
      onProgress(progress);

      if (!is_running && progress >= 1) {
        onComplete();
      } else if (isPolling) {
        setTimeout(poll, intervalMs);
      }
    } catch (error) {
      console.error('Error polling progress:', error);
      if (isPolling) {
        setTimeout(poll, intervalMs);
      }
    }
  };

  poll();

  return () => {
    isPolling = false;
  };
}

export { APIError };
