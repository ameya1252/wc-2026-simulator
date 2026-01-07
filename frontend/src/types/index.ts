// Types for World Cup 2026 Simulator

export interface Team {
  team: string;
  elo: number;
  rank?: number;
}

export interface GroupTeam extends Team {
  // Group stage stats
  played?: number;
  points?: number;
  won?: number;
  drawn?: number;
  lost?: number;
  goals_for?: number;
  goals_against?: number;
  goal_difference?: number;
}

export interface Groups {
  [key: string]: Team[];
}

export interface Match {
  home_team: string;
  away_team: string;
  home_score: number | null;
  away_score: number | null;
  stage: string;
  group: string | null;
  round_name: string | null;
  is_knockout: boolean;
  winner: string | null;
}

export interface TeamStanding {
  team: string;
  played: number;
  points: number;
  won: number;
  drawn: number;
  lost: number;
  goals_for: number;
  goals_against: number;
  goal_difference: number;
}

export interface SimulationState {
  groups: { [key: string]: string[] };
  group_standings: { [key: string]: TeamStanding[] };
  group_matches: Match[];
  knockout_matches: { [key: string]: Match[] };
  third_place_qualifiers: string[];
  round_of_32: string[];
  round_of_16: string[];
  quarter_finalists: string[];
  semi_finalists: string[];
  finalists: string[];
  champion: string | null;
  current_stage: string;
}

export interface SimulationStep {
  step: number;
  stage: string;
  state: SimulationState;
}

export interface TeamProbability {
  team: string;
  elo: number;
  win_tournament: number;
  reach_final: number;
  reach_semis: number;
  reach_quarters: number;
  reach_r16: number;
  advance_from_group: number;
}

export interface SimulationResults {
  num_simulations: number;
  probabilities: TeamProbability[];
  groups: { [key: string]: string[] };
  timestamp: string;
}

export interface TrainResponse {
  status: string;
  metrics: {
    log_loss: number;
    accuracy: number;
    brier_score_home: number;
    brier_score_away: number;
    brier_score_draw: number;
  };
  training_samples: number;
  test_samples: number;
}

export interface MatchPrediction {
  team_a: string;
  team_b: string;
  team_a_elo: number;
  team_b_elo: number;
  probabilities: {
    team_a_win: number;
    draw: number;
    team_b_win: number;
  };
}

export interface HealthCheck {
  status: string;
  model_trained: boolean;
  data_loaded: boolean;
  groups_defined: boolean;
}

// Bracket visualization types
export interface BracketNode {
  id: string;
  team: string;
  round: string;
  position: number;
  isWinner: boolean;
  isEliminated: boolean;
  probability?: number;
}

export interface BracketEdge {
  source: string;
  target: string;
  round: string;
}

export type SimulationSpeed = 'slow' | 'medium' | 'fast' | 'instant';

export interface SimulatorSettings {
  speed: SimulationSpeed;
  autoPlay: boolean;
  showProbabilities: boolean;
}
