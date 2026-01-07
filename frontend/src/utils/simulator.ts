// Standalone World Cup 2026 Simulator Logic
// This runs entirely in the browser without needing a backend

import type { SimulationState, TeamStanding, Match, TeamProbability, SimulationResults } from '../types';

// 48 teams for World Cup 2026 with Elo ratings
export const TEAMS_WITH_ELO: Record<string, number> = {
  // Europe (16 teams)
  "France": 2050,
  "England": 2020,
  "Spain": 2010,
  "Germany": 1990,
  "Portugal": 1985,
  "Netherlands": 1970,
  "Belgium": 1965,
  "Italy": 1960,
  "Croatia": 1945,
  "Denmark": 1920,
  "Switzerland": 1905,
  "Austria": 1885,
  "Ukraine": 1870,
  "Serbia": 1860,
  "Poland": 1850,
  "Turkey": 1840,
  
  // South America (6 teams)
  "Argentina": 2100,
  "Brazil": 2030,
  "Uruguay": 1920,
  "Colombia": 1890,
  "Ecuador": 1830,
  "Chile": 1810,
  
  // North/Central America (6 teams)
  "USA": 1870,
  "Mexico": 1880,
  "Canada": 1750,
  "Panama": 1700,
  "Costa Rica": 1710,
  "Jamaica": 1660,
  
  // Africa (9 teams)
  "Morocco": 1900,
  "Senegal": 1850,
  "Nigeria": 1820,
  "Egypt": 1780,
  "Ivory Coast": 1800,
  "Algeria": 1770,
  "Cameroon": 1760,
  "Tunisia": 1740,
  "Ghana": 1730,
  
  // Asia (8 teams)
  "Japan": 1840,
  "South Korea": 1820,
  "Iran": 1810,
  "Australia": 1780,
  "Saudi Arabia": 1720,
  "Qatar": 1710,
  "Uzbekistan": 1680,
  "China": 1650,
  
  // Oceania (1 team)
  "New Zealand": 1630,
  
  // Playoff winners
  "Wales": 1790,
  "Peru": 1770,
};

// Generate groups by seeding
export function generateGroups(): Record<string, string[]> {
  const sortedTeams = Object.entries(TEAMS_WITH_ELO)
    .sort((a, b) => b[1] - a[1])
    .map(([team]) => team);
  
  // Create 4 pots of 12 teams each
  const pots = [
    sortedTeams.slice(0, 12),
    sortedTeams.slice(12, 24),
    sortedTeams.slice(24, 36),
    sortedTeams.slice(36, 48),
  ];
  
  // Shuffle pots
  pots.forEach(pot => shuffleArray(pot));
  
  // Create 12 groups
  const groups: Record<string, string[]> = {};
  const letters = 'ABCDEFGHIJKL';
  
  for (let i = 0; i < 12; i++) {
    groups[letters[i]] = [pots[0][i], pots[1][i], pots[2][i], pots[3][i]];
  }
  
  return groups;
}

function shuffleArray<T>(array: T[]): void {
  for (let i = array.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [array[i], array[j]] = [array[j], array[i]];
  }
}

// Calculate expected score using Elo formula
function eloExpectedScore(eloA: number, eloB: number): number {
  return 1 / (1 + Math.pow(10, (eloB - eloA) / 400));
}

// Predict match probabilities
export function predictMatch(
  teamA: string,
  teamB: string,
  isNeutral: boolean = true
): { homeWin: number; draw: number; awayWin: number } {
  let eloA = TEAMS_WITH_ELO[teamA] || 1500;
  let eloB = TEAMS_WITH_ELO[teamB] || 1500;
  
  // Home advantage (reduced for neutral venues)
  if (!isNeutral) {
    eloA += 65;
  }
  
  const expectedA = eloExpectedScore(eloA, eloB);
  const eloDiff = Math.abs(eloA - eloB);
  
  // Draw probability higher when teams are close
  const drawProb = Math.max(0.15, 0.35 - eloDiff / 1000);
  
  let homeWin: number, awayWin: number;
  
  if (eloA > eloB) {
    homeWin = expectedA * (1 - drawProb);
    awayWin = 1 - homeWin - drawProb;
  } else {
    awayWin = (1 - expectedA) * (1 - drawProb);
    homeWin = 1 - awayWin - drawProb;
  }
  
  return { homeWin, draw: drawProb, awayWin };
}

// Simulate a single match
function simulateMatch(
  teamA: string,
  teamB: string,
  isKnockout: boolean = false
): { scoreA: number; scoreB: number } {
  let { homeWin, draw, awayWin } = predictMatch(teamA, teamB, true);
  
  if (isKnockout) {
    // Redistribute draw probability for knockout matches
    const totalWin = homeWin + awayWin;
    homeWin = (homeWin + draw * 0.5) / (totalWin + draw);
    awayWin = 1 - homeWin;
    draw = 0;
  }
  
  const rand = Math.random();
  let outcome: 'home' | 'draw' | 'away';
  
  if (rand < homeWin) {
    outcome = 'home';
  } else if (rand < homeWin + draw) {
    outcome = 'draw';
  } else {
    outcome = 'away';
  }
  
  // Generate realistic scores
  let scoreA: number, scoreB: number;
  
  if (outcome === 'home') {
    scoreA = weightedRandomChoice([1, 2, 2, 3, 3, 4], [0.2, 0.3, 0.25, 0.15, 0.07, 0.03]);
    scoreB = Math.floor(Math.random() * scoreA);
  } else if (outcome === 'away') {
    scoreB = weightedRandomChoice([1, 2, 2, 3, 3, 4], [0.2, 0.3, 0.25, 0.15, 0.07, 0.03]);
    scoreA = Math.floor(Math.random() * scoreB);
  } else {
    scoreA = scoreB = weightedRandomChoice([0, 1, 1, 2, 2, 3], [0.2, 0.35, 0.2, 0.15, 0.08, 0.02]);
  }
  
  return { scoreA, scoreB };
}

function weightedRandomChoice(choices: number[], weights: number[]): number {
  const total = weights.reduce((a, b) => a + b, 0);
  let rand = Math.random() * total;
  
  for (let i = 0; i < choices.length; i++) {
    rand -= weights[i];
    if (rand <= 0) return choices[i];
  }
  
  return choices[choices.length - 1];
}

// Full tournament simulation
export function simulateTournament(groups: Record<string, string[]>): SimulationState {
  const state: SimulationState = {
    groups,
    group_standings: {},
    group_matches: [],
    knockout_matches: {},
    third_place_qualifiers: [],
    round_of_32: [],
    round_of_16: [],
    quarter_finalists: [],
    semi_finalists: [],
    finalists: [],
    champion: null,
    current_stage: 'group',
  };
  
  // Simulate group stage
  for (const [groupLetter, teams] of Object.entries(groups)) {
    const standings: Record<string, TeamStanding> = {};
    
    for (const team of teams) {
      standings[team] = {
        team,
        played: 0,
        points: 0,
        won: 0,
        drawn: 0,
        lost: 0,
        goals_for: 0,
        goals_against: 0,
        goal_difference: 0,
      };
    }
    
    // Each team plays every other team once
    for (let i = 0; i < teams.length; i++) {
      for (let j = i + 1; j < teams.length; j++) {
        const teamA = teams[i];
        const teamB = teams[j];
        const { scoreA, scoreB } = simulateMatch(teamA, teamB, false);
        
        state.group_matches.push({
          home_team: teamA,
          away_team: teamB,
          home_score: scoreA,
          away_score: scoreB,
          stage: 'group',
          group: groupLetter,
          round_name: null,
          is_knockout: false,
          winner: scoreA > scoreB ? teamA : scoreB > scoreA ? teamB : null,
        });
        
        // Update standings
        standings[teamA].played++;
        standings[teamB].played++;
        standings[teamA].goals_for += scoreA;
        standings[teamA].goals_against += scoreB;
        standings[teamB].goals_for += scoreB;
        standings[teamB].goals_against += scoreA;
        
        if (scoreA > scoreB) {
          standings[teamA].won++;
          standings[teamA].points += 3;
          standings[teamB].lost++;
        } else if (scoreB > scoreA) {
          standings[teamB].won++;
          standings[teamB].points += 3;
          standings[teamA].lost++;
        } else {
          standings[teamA].drawn++;
          standings[teamB].drawn++;
          standings[teamA].points++;
          standings[teamB].points++;
        }
      }
    }
    
    // Calculate goal difference and sort standings
    const sortedStandings = Object.values(standings)
      .map(s => ({
        ...s,
        goal_difference: s.goals_for - s.goals_against,
      }))
      .sort((a, b) => {
        if (b.points !== a.points) return b.points - a.points;
        if (b.goal_difference !== a.goal_difference) return b.goal_difference - a.goal_difference;
        return b.goals_for - a.goals_for;
      });
    
    state.group_standings[groupLetter] = sortedStandings;
  }
  
  // Determine qualifiers
  const groupWinners: string[] = [];
  const groupRunnersUp: string[] = [];
  const thirdPlaceTeams: { team: TeamStanding; group: string }[] = [];
  
  for (const groupLetter of Object.keys(groups).sort()) {
    const standings = state.group_standings[groupLetter];
    groupWinners.push(standings[0].team);
    groupRunnersUp.push(standings[1].team);
    thirdPlaceTeams.push({ team: standings[2], group: groupLetter });
  }
  
  // Rank third-place teams
  thirdPlaceTeams.sort((a, b) => {
    if (b.team.points !== a.team.points) return b.team.points - a.team.points;
    if (b.team.goal_difference !== a.team.goal_difference) return b.team.goal_difference - a.team.goal_difference;
    return b.team.goals_for - a.team.goals_for;
  });
  
  state.third_place_qualifiers = thirdPlaceTeams.slice(0, 8).map(t => t.team.team);
  state.round_of_32 = [...groupWinners, ...groupRunnersUp, ...state.third_place_qualifiers];
  
  // Simulate knockout rounds
  const simulateKnockoutRound = (teams: string[], roundName: string): string[] => {
    const matches: Match[] = [];
    const winners: string[] = [];
    
    for (let i = 0; i < teams.length; i += 2) {
      const teamA = teams[i];
      const teamB = teams[i + 1];
      const { scoreA, scoreB } = simulateMatch(teamA, teamB, true);
      
      const winner = scoreA > scoreB ? teamA : teamB;
      winners.push(winner);
      
      matches.push({
        home_team: teamA,
        away_team: teamB,
        home_score: scoreA,
        away_score: scoreB,
        stage: 'knockout',
        group: null,
        round_name: roundName,
        is_knockout: true,
        winner,
      });
    }
    
    state.knockout_matches[roundName] = matches;
    return winners;
  };
  
  // Shuffle for bracket randomization
  shuffleArray(state.round_of_32);
  
  // Round of 32
  state.current_stage = 'round_of_32';
  const r16Teams = simulateKnockoutRound(state.round_of_32, 'round_of_32');
  state.round_of_16 = r16Teams;
  
  // Round of 16
  state.current_stage = 'round_of_16';
  const qfTeams = simulateKnockoutRound(r16Teams, 'round_of_16');
  state.quarter_finalists = qfTeams;
  
  // Quarter-finals
  state.current_stage = 'quarter_finals';
  const sfTeams = simulateKnockoutRound(qfTeams, 'quarter_finals');
  state.semi_finalists = sfTeams;
  
  // Semi-finals
  state.current_stage = 'semi_finals';
  const finalTeams = simulateKnockoutRound(sfTeams, 'semi_finals');
  state.finalists = finalTeams;
  
  // Final
  state.current_stage = 'final';
  const champion = simulateKnockoutRound(finalTeams, 'final');
  state.champion = champion[0];
  
  return state;
}

// Run Monte Carlo simulations
export function runMonteCarloSimulations(
  groups: Record<string, string[]>,
  nSimulations: number,
  onProgress?: (progress: number) => void
): SimulationResults {
  const allTeams = Object.values(groups).flat();
  
  const counters = {
    win_tournament: {} as Record<string, number>,
    reach_final: {} as Record<string, number>,
    reach_semis: {} as Record<string, number>,
    reach_quarters: {} as Record<string, number>,
    reach_r16: {} as Record<string, number>,
    advance_from_group: {} as Record<string, number>,
  };
  
  // Initialize counters
  for (const team of allTeams) {
    counters.win_tournament[team] = 0;
    counters.reach_final[team] = 0;
    counters.reach_semis[team] = 0;
    counters.reach_quarters[team] = 0;
    counters.reach_r16[team] = 0;
    counters.advance_from_group[team] = 0;
  }
  
  for (let i = 0; i < nSimulations; i++) {
    const state = simulateTournament(groups);
    
    if (state.champion) {
      counters.win_tournament[state.champion]++;
    }
    
    for (const team of state.finalists) {
      counters.reach_final[team]++;
    }
    
    for (const team of state.semi_finalists) {
      counters.reach_semis[team]++;
    }
    
    for (const team of state.quarter_finalists) {
      counters.reach_quarters[team]++;
    }
    
    for (const team of state.round_of_16) {
      counters.reach_r16[team]++;
    }
    
    for (const team of state.round_of_32) {
      counters.advance_from_group[team]++;
    }
    
    if (onProgress && i % 100 === 0) {
      onProgress(i / nSimulations);
    }
  }
  
  // Convert to probabilities
  const probabilities: TeamProbability[] = allTeams.map(team => ({
    team,
    elo: TEAMS_WITH_ELO[team] || 1500,
    win_tournament: counters.win_tournament[team] / nSimulations,
    reach_final: counters.reach_final[team] / nSimulations,
    reach_semis: counters.reach_semis[team] / nSimulations,
    reach_quarters: counters.reach_quarters[team] / nSimulations,
    reach_r16: counters.reach_r16[team] / nSimulations,
    advance_from_group: counters.advance_from_group[team] / nSimulations,
  }));
  
  probabilities.sort((a, b) => b.win_tournament - a.win_tournament);
  
  return {
    num_simulations: nSimulations,
    probabilities,
    groups,
    timestamp: new Date().toISOString(),
  };
}

// Step-by-step simulation for animation
export function* simulateStepByStep(groups: Record<string, string[]>): Generator<SimulationState> {
  const state: SimulationState = {
    groups,
    group_standings: {},
    group_matches: [],
    knockout_matches: {},
    third_place_qualifiers: [],
    round_of_32: [],
    round_of_16: [],
    quarter_finalists: [],
    semi_finalists: [],
    finalists: [],
    champion: null,
    current_stage: 'group',
  };
  
  yield { ...state };
  
  // Group stage - yield after each group completes
  for (const [groupLetter, teams] of Object.entries(groups)) {
    const standings: Record<string, TeamStanding> = {};
    
    for (const team of teams) {
      standings[team] = {
        team,
        played: 0,
        points: 0,
        won: 0,
        drawn: 0,
        lost: 0,
        goals_for: 0,
        goals_against: 0,
        goal_difference: 0,
      };
    }
    
    for (let i = 0; i < teams.length; i++) {
      for (let j = i + 1; j < teams.length; j++) {
        const teamA = teams[i];
        const teamB = teams[j];
        const { scoreA, scoreB } = simulateMatch(teamA, teamB, false);
        
        state.group_matches.push({
          home_team: teamA,
          away_team: teamB,
          home_score: scoreA,
          away_score: scoreB,
          stage: 'group',
          group: groupLetter,
          round_name: null,
          is_knockout: false,
          winner: scoreA > scoreB ? teamA : scoreB > scoreA ? teamB : null,
        });
        
        standings[teamA].played++;
        standings[teamB].played++;
        standings[teamA].goals_for += scoreA;
        standings[teamA].goals_against += scoreB;
        standings[teamB].goals_for += scoreB;
        standings[teamB].goals_against += scoreA;
        
        if (scoreA > scoreB) {
          standings[teamA].won++;
          standings[teamA].points += 3;
          standings[teamB].lost++;
        } else if (scoreB > scoreA) {
          standings[teamB].won++;
          standings[teamB].points += 3;
          standings[teamA].lost++;
        } else {
          standings[teamA].drawn++;
          standings[teamB].drawn++;
          standings[teamA].points++;
          standings[teamB].points++;
        }
      }
    }
    
    const sortedStandings = Object.values(standings)
      .map(s => ({
        ...s,
        goal_difference: s.goals_for - s.goals_against,
      }))
      .sort((a, b) => {
        if (b.points !== a.points) return b.points - a.points;
        if (b.goal_difference !== a.goal_difference) return b.goal_difference - a.goal_difference;
        return b.goals_for - a.goals_for;
      });
    
    state.group_standings[groupLetter] = sortedStandings;
    yield { ...state, group_standings: { ...state.group_standings } };
  }
  
  // Determine qualifiers
  const groupWinners: string[] = [];
  const groupRunnersUp: string[] = [];
  const thirdPlaceTeams: { team: TeamStanding; group: string }[] = [];
  
  for (const groupLetter of Object.keys(groups).sort()) {
    const standings = state.group_standings[groupLetter];
    groupWinners.push(standings[0].team);
    groupRunnersUp.push(standings[1].team);
    thirdPlaceTeams.push({ team: standings[2], group: groupLetter });
  }
  
  thirdPlaceTeams.sort((a, b) => {
    if (b.team.points !== a.team.points) return b.team.points - a.team.points;
    if (b.team.goal_difference !== a.team.goal_difference) return b.team.goal_difference - a.team.goal_difference;
    return b.team.goals_for - a.team.goals_for;
  });
  
  state.third_place_qualifiers = thirdPlaceTeams.slice(0, 8).map(t => t.team.team);
  state.round_of_32 = [...groupWinners, ...groupRunnersUp, ...state.third_place_qualifiers];
  shuffleArray(state.round_of_32);
  
  yield { ...state };
  
  // Knockout rounds
  const knockoutRounds: { name: string; teamsKey: keyof SimulationState; nextKey: keyof SimulationState }[] = [
    { name: 'round_of_32', teamsKey: 'round_of_32', nextKey: 'round_of_16' },
    { name: 'round_of_16', teamsKey: 'round_of_16', nextKey: 'quarter_finalists' },
    { name: 'quarter_finals', teamsKey: 'quarter_finalists', nextKey: 'semi_finalists' },
    { name: 'semi_finals', teamsKey: 'semi_finalists', nextKey: 'finalists' },
    { name: 'final', teamsKey: 'finalists', nextKey: 'champion' as keyof SimulationState },
  ];
  
  for (const round of knockoutRounds) {
    state.current_stage = round.name;
    const teams = state[round.teamsKey] as string[];
    const matches: Match[] = [];
    const winners: string[] = [];
    
    for (let i = 0; i < teams.length; i += 2) {
      const teamA = teams[i];
      const teamB = teams[i + 1];
      const { scoreA, scoreB } = simulateMatch(teamA, teamB, true);
      
      const winner = scoreA > scoreB ? teamA : teamB;
      winners.push(winner);
      
      matches.push({
        home_team: teamA,
        away_team: teamB,
        home_score: scoreA,
        away_score: scoreB,
        stage: 'knockout',
        group: null,
        round_name: round.name,
        is_knockout: true,
        winner,
      });
    }
    
    state.knockout_matches[round.name] = matches;
    
    if (round.nextKey === 'champion') {
      state.champion = winners[0];
    } else {
      (state as any)[round.nextKey] = winners;
    }
    
    yield { ...state, knockout_matches: { ...state.knockout_matches } };
  }
  
  return state;
}
