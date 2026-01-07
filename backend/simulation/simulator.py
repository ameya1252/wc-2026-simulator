"""
Monte Carlo Tournament Simulation Engine for FIFA World Cup 2026.

This module implements the complete 48-team World Cup format:
- 12 groups of 4 teams
- Top 2 + best 8 third-place teams advance (32 teams)
- Knockout rounds from Round of 32 to Final

The engine runs thousands of simulations to estimate
tournament outcome probabilities for each team.
"""

import numpy as np
from typing import Dict, List, Tuple, Optional, Callable
from dataclasses import dataclass, field
from enum import Enum
from copy import deepcopy
import random


def generate_random_groups(
    teams: List[str],
    random_seed: Optional[int] = None
) -> Dict[str, List[str]]:
    """Generate 12 groups of 4 teams from a list of teams."""
    if len(teams) < 48:
        raise ValueError(f"Need at least 48 teams to generate groups, got {len(teams)}")

    rng = np.random.default_rng(random_seed)
    selected = list(teams[:48])

    # Use 4 pots of 12 for balanced seeding if teams are pre-sorted by strength.
    pot1 = selected[0:12]
    pot2 = selected[12:24]
    pot3 = selected[24:36]
    pot4 = selected[36:48]

    rng.shuffle(pot1)
    rng.shuffle(pot2)
    rng.shuffle(pot3)
    rng.shuffle(pot4)

    groups: Dict[str, List[str]] = {}
    group_letters = "ABCDEFGHIJKL"
    for i in range(12):
        groups[group_letters[i]] = [pot1[i], pot2[i], pot3[i], pot4[i]]

    return groups


class MatchOutcome(Enum):
    """Possible match outcomes."""
    HOME_WIN = 'home_win'
    DRAW = 'draw'
    AWAY_WIN = 'away_win'


@dataclass
class Match:
    """Represents a single match."""
    home_team: str
    away_team: str
    home_score: Optional[int] = None
    away_score: Optional[int] = None
    stage: str = 'group'
    group: Optional[str] = None
    round_name: Optional[str] = None
    is_knockout: bool = False
    
    @property
    def is_played(self) -> bool:
        return self.home_score is not None
    
    @property
    def winner(self) -> Optional[str]:
        if not self.is_played:
            return None
        if self.home_score > self.away_score:
            return self.home_team
        elif self.away_score > self.home_score:
            return self.away_team
        return None  # Draw
    
    def to_dict(self) -> dict:
        return {
            'home_team': self.home_team,
            'away_team': self.away_team,
            'home_score': self.home_score,
            'away_score': self.away_score,
            'stage': self.stage,
            'group': self.group,
            'round_name': self.round_name,
            'is_knockout': self.is_knockout,
            'winner': self.winner
        }


@dataclass
class TeamStanding:
    """Team's standing in a group."""
    team: str
    played: int = 0
    won: int = 0
    drawn: int = 0
    lost: int = 0
    goals_for: int = 0
    goals_against: int = 0
    
    @property
    def points(self) -> int:
        return self.won * 3 + self.drawn
    
    @property
    def goal_difference(self) -> int:
        return self.goals_for - self.goals_against
    
    def to_dict(self) -> dict:
        return {
            'team': self.team,
            'played': self.played,
            'points': self.points,
            'won': self.won,
            'drawn': self.drawn,
            'lost': self.lost,
            'goals_for': self.goals_for,
            'goals_against': self.goals_against,
            'goal_difference': self.goal_difference
        }


@dataclass
class SimulationState:
    """Current state of a tournament simulation."""
    groups: Dict[str, List[str]]  # Group letter -> list of teams
    group_standings: Dict[str, List[TeamStanding]] = field(default_factory=dict)
    group_matches: List[Match] = field(default_factory=list)
    knockout_matches: Dict[str, List[Match]] = field(default_factory=dict)
    third_place_qualifiers: List[str] = field(default_factory=list)
    round_of_32: List[str] = field(default_factory=list)
    round_of_16: List[str] = field(default_factory=list)
    quarter_finalists: List[str] = field(default_factory=list)
    semi_finalists: List[str] = field(default_factory=list)
    finalists: List[str] = field(default_factory=list)
    champion: Optional[str] = None
    current_stage: str = 'group'
    
    def to_dict(self) -> dict:
        return {
            'groups': self.groups,
            'group_standings': {
                g: [s.to_dict() for s in standings]
                for g, standings in self.group_standings.items()
            },
            'group_matches': [m.to_dict() for m in self.group_matches],
            'knockout_matches': {
                r: [m.to_dict() for m in matches]
                for r, matches in self.knockout_matches.items()
            },
            'third_place_qualifiers': self.third_place_qualifiers,
            'round_of_32': self.round_of_32,
            'round_of_16': self.round_of_16,
            'quarter_finalists': self.quarter_finalists,
            'semi_finalists': self.semi_finalists,
            'finalists': self.finalists,
            'champion': self.champion,
            'current_stage': self.current_stage
        }


@dataclass
class SimulationResults:
    """Aggregated results from multiple simulations."""
    num_simulations: int
    win_tournament: Dict[str, float]
    reach_final: Dict[str, float]
    reach_semis: Dict[str, float]
    reach_quarters: Dict[str, float]
    reach_r16: Dict[str, float]
    advance_from_group: Dict[str, float]
    
    def to_dict(self) -> dict:
        return {
            'num_simulations': self.num_simulations,
            'win_tournament': self.win_tournament,
            'reach_final': self.reach_final,
            'reach_semis': self.reach_semis,
            'reach_quarters': self.reach_quarters,
            'reach_r16': self.reach_r16,
            'advance_from_group': self.advance_from_group
        }


class WorldCup2026Simulator:
    """
    Monte Carlo simulator for FIFA World Cup 2026.
    
    This simulator:
    1. Takes team Elo ratings and a match prediction function
    2. Simulates the complete tournament multiple times
    3. Aggregates results to estimate outcome probabilities
    """
    
    # Bracket mapping for third-place teams
    # Maps tuple of qualifying group letters to bracket positions
    THIRD_PLACE_BRACKET_MAP = {
        # The actual mapping depends on which groups' third-place teams qualify
        # This is a simplified version - FIFA uses official bracket assignments
    }
    
    def __init__(
        self,
        groups: Dict[str, List[str]],
        elo_ratings: Dict[str, float],
        predict_fn: Callable[[str, str], Tuple[float, float, float]],
        random_seed: Optional[int] = None
    ):
        """
        Initialize the simulator.
        
        Args:
            groups: Dictionary mapping group letters to list of 4 teams
            elo_ratings: Dictionary mapping team names to Elo ratings
            predict_fn: Function that takes (home_team, away_team) and returns
                        (p_home_win, p_draw, p_away_win)
            random_seed: Optional seed for reproducibility
        """
        self.groups = groups
        self.elo_ratings = elo_ratings
        self.predict_fn = predict_fn
        
        if random_seed is not None:
            np.random.seed(random_seed)
            random.seed(random_seed)
        
        # Validate groups
        assert len(groups) == 12, f"Expected 12 groups, got {len(groups)}"
        for g, teams in groups.items():
            assert len(teams) == 4, f"Group {g} has {len(teams)} teams, expected 4"
    
    def simulate_match(
        self,
        team_a: str,
        team_b: str,
        is_knockout: bool = False
    ) -> Tuple[int, int]:
        """
        Simulate a single match outcome.
        
        Args:
            team_a: First team (home in group stage)
            team_b: Second team (away in group stage)
            is_knockout: If True, no draws allowed
            
        Returns:
            Tuple of (team_a_score, team_b_score)
        """
        # Get probabilities from model
        p_a_win, p_draw, p_b_win = self.predict_fn(team_a, team_b)
        
        if is_knockout:
            # Redistribute draw probability
            total_win = p_a_win + p_b_win
            if total_win > 0:
                p_a_win = (p_a_win + p_draw * 0.5) / (total_win + p_draw)
                p_b_win = 1 - p_a_win
            else:
                p_a_win = p_b_win = 0.5
            p_draw = 0
        
        # Sample outcome
        outcome = np.random.choice(
            [MatchOutcome.HOME_WIN, MatchOutcome.DRAW, MatchOutcome.AWAY_WIN],
            p=[p_a_win, p_draw, p_b_win]
        )
        
        # Generate plausible score
        if outcome == MatchOutcome.HOME_WIN:
            score_a = np.random.choice([1, 2, 2, 3, 3, 4], p=[0.2, 0.3, 0.25, 0.15, 0.07, 0.03])
            score_b = np.random.choice(range(score_a), p=self._score_dist(score_a))
        elif outcome == MatchOutcome.AWAY_WIN:
            score_b = np.random.choice([1, 2, 2, 3, 3, 4], p=[0.2, 0.3, 0.25, 0.15, 0.07, 0.03])
            score_a = np.random.choice(range(score_b), p=self._score_dist(score_b))
        else:  # Draw
            score_a = score_b = np.random.choice([0, 1, 1, 2, 2, 3], p=[0.2, 0.35, 0.2, 0.15, 0.07, 0.03])
        
        return int(score_a), int(score_b)
    
    def _score_dist(self, max_score: int) -> List[float]:
        """Generate probability distribution for losing team's score."""
        if max_score == 0:
            return [1.0]
        probs = [0.5 ** (max_score - i) for i in range(max_score)]
        total = sum(probs)
        return [p / total for p in probs]
    
    def simulate_group_stage(self, state: SimulationState) -> SimulationState:
        """
        Simulate all group stage matches.
        
        Each group has 6 matches (every team plays every other team once).
        """
        state = deepcopy(state)
        
        for group_letter, teams in self.groups.items():
            # Initialize standings
            standings = {team: TeamStanding(team=team) for team in teams}
            
            # Generate all group matches
            for i, team_a in enumerate(teams):
                for team_b in teams[i+1:]:
                    score_a, score_b = self.simulate_match(team_a, team_b)
                    
                    match = Match(
                        home_team=team_a,
                        away_team=team_b,
                        home_score=score_a,
                        away_score=score_b,
                        stage='group',
                        group=group_letter
                    )
                    state.group_matches.append(match)
                    
                    # Update standings
                    standings[team_a].played += 1
                    standings[team_b].played += 1
                    standings[team_a].goals_for += score_a
                    standings[team_a].goals_against += score_b
                    standings[team_b].goals_for += score_b
                    standings[team_b].goals_against += score_a
                    
                    if score_a > score_b:
                        standings[team_a].won += 1
                        standings[team_b].lost += 1
                    elif score_b > score_a:
                        standings[team_b].won += 1
                        standings[team_a].lost += 1
                    else:
                        standings[team_a].drawn += 1
                        standings[team_b].drawn += 1
            
            # Sort standings
            sorted_standings = sorted(
                standings.values(),
                key=lambda s: (s.points, s.goal_difference, s.goals_for),
                reverse=True
            )
            state.group_standings[group_letter] = sorted_standings
        
        return state
    
    def determine_qualifiers(self, state: SimulationState) -> SimulationState:
        """
        Determine the 32 teams that advance from groups.
        
        Rules:
        - Top 2 from each group (24 teams)
        - Best 8 third-place teams (8 teams)
        """
        state = deepcopy(state)
        
        # Get top 2 from each group
        group_winners = []
        group_runners_up = []
        third_place_teams = []
        
        for group_letter in sorted(self.groups.keys()):
            standings = state.group_standings[group_letter]
            group_winners.append((standings[0].team, group_letter))
            group_runners_up.append((standings[1].team, group_letter))
            third_place_teams.append((standings[2], group_letter))
        
        # Rank third-place teams
        ranked_thirds = sorted(
            third_place_teams,
            key=lambda x: (x[0].points, x[0].goal_difference, x[0].goals_for),
            reverse=True
        )
        
        # Best 8 third-place teams advance
        qualifying_thirds = ranked_thirds[:8]
        state.third_place_qualifiers = [t[0].team for t in qualifying_thirds]
        
        # Build Round of 32
        state.round_of_32 = (
            [t[0] for t in group_winners] +
            [t[0] for t in group_runners_up] +
            state.third_place_qualifiers
        )
        
        return state
    
    def simulate_knockout_round(
        self,
        state: SimulationState,
        teams: List[str],
        round_name: str
    ) -> Tuple[SimulationState, List[str]]:
        """
        Simulate a knockout round.
        
        Args:
            state: Current simulation state
            teams: List of teams in this round (must be even)
            round_name: Name of the round (e.g., 'round_of_32')
            
        Returns:
            Updated state and list of winners
        """
        state = deepcopy(state)
        winners = []
        matches = []
        
        # Pair teams (1 vs 32, 2 vs 31, etc. for seeded brackets)
        # Simplified: just pair consecutively
        for i in range(0, len(teams), 2):
            team_a = teams[i]
            team_b = teams[i + 1]
            
            score_a, score_b = self.simulate_match(team_a, team_b, is_knockout=True)
            
            match = Match(
                home_team=team_a,
                away_team=team_b,
                home_score=score_a,
                away_score=score_b,
                stage='knockout',
                round_name=round_name,
                is_knockout=True
            )
            matches.append(match)
            
            # Determine winner (no draws in knockout)
            winner = team_a if score_a > score_b else team_b
            winners.append(winner)
        
        state.knockout_matches[round_name] = matches
        return state, winners
    
    def create_bracket(self, state: SimulationState) -> List[str]:
        """
        Create the Round of 32 bracket based on group results.
        
        Returns ordered list of teams for knockout matchups.
        """
        # Get teams by position
        group_positions = {1: [], 2: [], 3: []}
        
        for group_letter in sorted(self.groups.keys()):
            standings = state.group_standings[group_letter]
            group_positions[1].append((standings[0].team, group_letter))
            group_positions[2].append((standings[1].team, group_letter))
            if standings[2].team in state.third_place_qualifiers:
                group_positions[3].append((standings[2].team, group_letter))
        
        # Create bracket (simplified - actual FIFA rules are more complex)
        # Pattern: 1A vs 3X, 2B vs 2C, 1D vs 3Y, etc.
        bracket = []
        
        # Simplified bracket generation
        winners = [t[0] for t in group_positions[1]]
        runners = [t[0] for t in group_positions[2]]
        thirds = [t for t in state.third_place_qualifiers]
        
        # Interleave for bracket
        np.random.shuffle(thirds)  # Randomize third-place assignments
        
        # Create 16 matchups for Round of 32
        for i in range(12):
            bracket.append(winners[i])
            if i < 8:
                bracket.append(thirds[i % len(thirds)])
            else:
                bracket.append(runners[(i - 8) % len(runners)])
        
        # Add remaining runners-up matchups
        remaining_runners = runners[4:]
        for i in range(4):
            if i * 2 + 1 < len(remaining_runners):
                bracket.append(remaining_runners[i * 2])
                bracket.append(remaining_runners[i * 2 + 1])
        
        return bracket[:32]  # Ensure exactly 32 teams
    
    def simulate_tournament(self) -> SimulationState:
        """
        Simulate a complete World Cup tournament.
        
        Returns:
            Final simulation state with all results
        """
        state = SimulationState(groups=self.groups)
        
        # Group stage
        state = self.simulate_group_stage(state)
        state = self.determine_qualifiers(state)
        
        # Create knockout bracket
        bracket = self.create_bracket(state)
        
        # Round of 32
        state.current_stage = 'round_of_32'
        state, r16_teams = self.simulate_knockout_round(state, bracket, 'round_of_32')
        state.round_of_16 = r16_teams
        
        # Round of 16
        state.current_stage = 'round_of_16'
        state, qf_teams = self.simulate_knockout_round(state, r16_teams, 'round_of_16')
        state.quarter_finalists = qf_teams
        
        # Quarter-finals
        state.current_stage = 'quarter_finals'
        state, sf_teams = self.simulate_knockout_round(state, qf_teams, 'quarter_finals')
        state.semi_finalists = sf_teams
        
        # Semi-finals
        state.current_stage = 'semi_finals'
        state, final_teams = self.simulate_knockout_round(state, sf_teams, 'semi_finals')
        state.finalists = final_teams
        
        # Final
        state.current_stage = 'final'
        state, winner = self.simulate_knockout_round(state, final_teams, 'final')
        state.champion = winner[0]
        
        return state
    
    def run_simulations(
        self,
        n_simulations: int = 10000,
        progress_callback: Optional[Callable[[int, int], None]] = None
    ) -> SimulationResults:
        """
        Run multiple tournament simulations and aggregate results.
        
        Args:
            n_simulations: Number of simulations to run
            progress_callback: Optional callback for progress updates
            
        Returns:
            Aggregated simulation results
        """
        # Initialize counters
        all_teams = [team for teams in self.groups.values() for team in teams]
        
        counters = {
            'win_tournament': {team: 0 for team in all_teams},
            'reach_final': {team: 0 for team in all_teams},
            'reach_semis': {team: 0 for team in all_teams},
            'reach_quarters': {team: 0 for team in all_teams},
            'reach_r16': {team: 0 for team in all_teams},
            'advance_from_group': {team: 0 for team in all_teams}
        }
        
        for i in range(n_simulations):
            state = self.simulate_tournament()
            
            # Update counters
            counters['win_tournament'][state.champion] += 1
            
            for team in state.finalists:
                counters['reach_final'][team] += 1
            
            for team in state.semi_finalists:
                counters['reach_semis'][team] += 1
            
            for team in state.quarter_finalists:
                counters['reach_quarters'][team] += 1
            
            for team in state.round_of_16:
                counters['reach_r16'][team] += 1
            
            for team in state.round_of_32:
                counters['advance_from_group'][team] += 1
            
            if progress_callback and i % 100 == 0:
                progress_callback(i, n_simulations)
        
        # Convert to probabilities
        return SimulationResults(
            num_simulations=n_simulations,
            win_tournament={t: c / n_simulations for t, c in counters['win_tournament'].items()},
            reach_final={t: c / n_simulations for t, c in counters['reach_final'].items()},
            reach_semis={t: c / n_simulations for t, c in counters['reach_semis'].items()},
            reach_quarters={t: c / n_simulations for t, c in counters['reach_quarters'].items()},
            reach_r16={t: c / n_simulations for t, c in counters['reach_r16'].items()},
            advance_from_group={t: c / n_simulations for t, c in counters['advance_from_group'].items()}
        )
    
    def simulate_step_by_step(self) -> Tuple[SimulationState, List[SimulationState]]:
        """
        Simulate tournament step by step for visualization.
        
        Returns:
            Tuple of (final_state, list_of_intermediate_states)
        """
        states = []
        state = SimulationState(groups=self.groups)
        states.append(deepcopy(state))
        
        # Simulate each group's matches one by one
        for group_letter, teams in self.groups.items():
            standings = {team: TeamStanding(team=team) for team in teams}
            
            for i, team_a in enumerate(teams):
                for team_b in teams[i+1:]:
                    score_a, score_b = self.simulate_match(team_a, team_b)
                    
                    match = Match(
                        home_team=team_a,
                        away_team=team_b,
                        home_score=score_a,
                        away_score=score_b,
                        stage='group',
                        group=group_letter
                    )
                    state.group_matches.append(match)
                    
                    # Update standings
                    standings[team_a].played += 1
                    standings[team_b].played += 1
                    standings[team_a].goals_for += score_a
                    standings[team_a].goals_against += score_b
                    standings[team_b].goals_for += score_b
                    standings[team_b].goals_against += score_a
                    
                    if score_a > score_b:
                        standings[team_a].won += 1
                        standings[team_b].lost += 1
                    elif score_b > score_a:
                        standings[team_b].won += 1
                        standings[team_a].lost += 1
                    else:
                        standings[team_a].drawn += 1
                        standings[team_b].drawn += 1
            
            sorted_standings = sorted(
                standings.values(),
                key=lambda s: (s.points, s.goal_difference, s.goals_for),
                reverse=True
            )
            state.group_standings[group_letter] = sorted_standings
            states.append(deepcopy(state))
        
        # Determine qualifiers
        state = self.determine_qualifiers(state)
        states.append(deepcopy(state))
        
        # Create bracket
        bracket = self.create_bracket(state)
        
        # Knockout rounds
        knockout_rounds = [
            ('round_of_32', state.round_of_32 if state.round_of_32 else bracket, 'round_of_16'),
            ('round_of_16', None, 'quarter_finalists'),
            ('quarter_finals', None, 'semi_finalists'),
            ('semi_finals', None, 'finalists'),
            ('final', None, 'champion')
        ]
        
        current_teams = bracket
        for round_name, _, next_attr in knockout_rounds:
            state.current_stage = round_name
            state, winners = self.simulate_knockout_round(state, current_teams, round_name)
            
            if next_attr == 'champion':
                state.champion = winners[0]
            else:
                setattr(state, next_attr, winners)
            
            states.append(deepcopy(state))
            current_teams = winners
        
        return state, states
