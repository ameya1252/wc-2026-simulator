"""
Feature Engineering Module for World Cup 2026 Prediction Model.

This module transforms raw match data and Elo ratings into features
suitable for training a match outcome prediction model.
"""

import numpy as np
import pandas as pd
from typing import Tuple, Dict, Optional
from datetime import datetime, timedelta

from data.team_normalization import normalize_team_name
from dataclasses import dataclass


@dataclass
class MatchFeatures:
    """Container for engineered match features."""
    elo_diff: float          # Home Elo - Away Elo
    elo_diff_abs: float      # |Home Elo - Away Elo|
    home_elo: float          # Home team's Elo rating
    away_elo: float          # Away team's Elo rating
    is_neutral: int          # 1 if neutral venue, 0 otherwise
    tournament_weight: float  # Importance weight of the tournament
    home_form: float         # Home team's recent form (Elo delta)
    away_form: float         # Away team's recent form (Elo delta)


# Tournament importance weights
TOURNAMENT_WEIGHTS = {
    'FIFA World Cup': 1.0,
    'FIFA World Cup qualification': 0.8,
    'UEFA Euro': 0.9,
    'UEFA Euro qualification': 0.7,
    'Copa America': 0.85,
    'African Cup of Nations': 0.8,
    'CONCACAF Gold Cup': 0.75,
    'AFC Asian Cup': 0.75,
    'UEFA Nations League': 0.7,
    'Friendly': 0.4,
}

# Default tournament weight for unknown tournaments
DEFAULT_TOURNAMENT_WEIGHT = 0.5


class FeatureEngineer:
    """
    Feature engineering pipeline for match prediction.
    
    This class handles:
    1. Elo rating lookups and interpolation
    2. Recent form calculation
    3. Tournament weighting
    4. Feature vector construction
    """
    
    def __init__(
        self,
        elo_df: pd.DataFrame,
        form_window: int = 10,
        home_advantage_elo: float = 60.0
    ):
        """
        Initialize the feature engineer.
        
        Args:
            elo_df: DataFrame with columns ['team', 'elo', 'date']
            form_window: Number of recent matches to consider for form
        """
        self.elo_df = elo_df.copy()
        self.form_window = form_window
        self.home_advantage_elo = home_advantage_elo
        self._prepare_elo_data()
        
        # Cache for team form calculations
        self.form_cache: Dict[str, Dict[str, float]] = {}
    
    def _prepare_elo_data(self):
        """Prepare Elo data for efficient lookups."""
        if 'date' in self.elo_df.columns:
            self.elo_df['date'] = pd.to_datetime(self.elo_df['date'])
            self.elo_df = self.elo_df.sort_values('date')
        
        # Create team -> elo mapping for current ratings
        latest_date = self.elo_df['date'].max() if 'date' in self.elo_df.columns else None
        if latest_date:
            current_elo = self.elo_df[self.elo_df['date'] == latest_date]
        else:
            current_elo = self.elo_df
        
        self.current_elo = dict(zip(current_elo['team'], current_elo['elo']))
    
    def get_team_elo(self, team: str, date: Optional[datetime] = None) -> float:
        """
        Get Elo rating for a team.
        
        Args:
            team: Team name
            date: Optional date for historical lookup
            
        Returns:
            Elo rating (defaults to 1500 if team not found)
        """
        normalized = normalize_team_name(team)
        if normalized in self.current_elo:
            return self.current_elo[normalized]
        return 1500.0  # Default Elo for unknown teams
    
    def get_tournament_weight(self, tournament: str) -> float:
        """Get the importance weight for a tournament."""
        return TOURNAMENT_WEIGHTS.get(tournament, DEFAULT_TOURNAMENT_WEIGHT)
    
    def calculate_form(
        self, 
        team: str, 
        matches_df: pd.DataFrame,
        before_date: datetime
    ) -> float:
        """
        Calculate recent form as rolling Elo delta.
        
        A positive value indicates improving form (winning more than expected).
        
        Args:
            team: Team name
            matches_df: Historical match data
            before_date: Calculate form before this date
            
        Returns:
            Form indicator (typically -100 to +100)
        """
        normalized_team = normalize_team_name(team)
        cache_key = f"{normalized_team}_{before_date.strftime('%Y-%m-%d')}"
        if cache_key in self.form_cache:
            return self.form_cache[cache_key]
        
        # Filter matches before the date
        team_matches = matches_df[
            ((matches_df['home_team'] == normalized_team) |
             (matches_df['away_team'] == normalized_team)) &
            (pd.to_datetime(matches_df['date']) < before_date)
        ].tail(self.form_window)
        
        if len(team_matches) == 0:
            return 0.0
        
        # Calculate form as average goal difference weighted by recency
        form_score = 0.0
        weights = np.linspace(0.5, 1.0, len(team_matches))
        
        for i, (_, match) in enumerate(team_matches.iterrows()):
            if match['home_team'] == normalized_team:
                gd = match['home_score'] - match['away_score']
            else:
                gd = match['away_score'] - match['home_score']
            
            # Convert goal difference to form score
            form_score += weights[i] * np.clip(gd * 10, -30, 30)
        
        form = form_score / sum(weights) if sum(weights) > 0 else 0.0
        self.form_cache[cache_key] = form
        return form
    
    def engineer_features(
        self,
        home_team: str,
        away_team: str,
        tournament: str = 'FIFA World Cup',
        is_neutral: bool = True,
        match_date: Optional[datetime] = None,
        matches_df: Optional[pd.DataFrame] = None
    ) -> np.ndarray:
        """
        Generate feature vector for a single match.
        
        Args:
            home_team: Home team name
            away_team: Away team name
            tournament: Tournament name
            is_neutral: Whether match is at neutral venue
            match_date: Date of match (for form calculation)
            matches_df: Historical matches (for form calculation)
            
        Returns:
            Feature vector as numpy array
        """
        home_elo = self.get_team_elo(home_team)
        away_elo = self.get_team_elo(away_team)
        if not is_neutral:
            home_elo += self.home_advantage_elo
        
        elo_diff = home_elo - away_elo
        elo_diff_abs = abs(elo_diff)
        tournament_weight = self.get_tournament_weight(tournament)
        
        # Calculate form if historical data available
        if matches_df is not None and match_date is not None:
            home_form = self.calculate_form(home_team, matches_df, match_date)
            away_form = self.calculate_form(away_team, matches_df, match_date)
        else:
            home_form = 0.0
            away_form = 0.0
        
        features = MatchFeatures(
            elo_diff=elo_diff,
            elo_diff_abs=elo_diff_abs,
            home_elo=home_elo,
            away_elo=away_elo,
            is_neutral=1 if is_neutral else 0,
            tournament_weight=tournament_weight,
            home_form=home_form,
            away_form=away_form
        )
        
        return np.array([
            features.elo_diff / 400,        # Normalize by typical Elo spread
            features.elo_diff_abs / 400,
            (features.home_elo - 1500) / 300,  # Center and scale
            (features.away_elo - 1500) / 300,
            features.is_neutral,
            features.tournament_weight,
            features.home_form / 50,         # Normalize form
            features.away_form / 50
        ])
    
    def prepare_training_data(
        self,
        matches_df: pd.DataFrame
    ) -> Tuple[np.ndarray, np.ndarray]:
        """
        Prepare training data from historical matches.
        
        Args:
            matches_df: DataFrame with columns:
                - date, home_team, away_team, home_score, away_score,
                - tournament, neutral
                
        Returns:
            Tuple of (X features array, y labels array)
            Labels: 0 = away win, 1 = draw, 2 = home win
        """
        matches_df = matches_df.copy()
        matches_df['date'] = pd.to_datetime(matches_df['date'])
        matches_df = matches_df.sort_values('date')
        
        X = []
        y = []
        
        for idx, row in matches_df.iterrows():
            # Get features
            features = self.engineer_features(
                home_team=row['home_team'],
                away_team=row['away_team'],
                tournament=row.get('tournament', 'Friendly'),
                is_neutral=row.get('neutral', False),
                match_date=row['date'],
                matches_df=matches_df
            )
            
            # Determine outcome
            if row['home_score'] > row['away_score']:
                outcome = 2  # Home win
            elif row['home_score'] < row['away_score']:
                outcome = 0  # Away win
            else:
                outcome = 1  # Draw
            
            X.append(features)
            y.append(outcome)
        
        return np.array(X), np.array(y)
    
    @staticmethod
    def get_feature_names() -> list:
        """Return list of feature names for interpretability."""
        return [
            'elo_diff_normalized',
            'elo_diff_abs_normalized',
            'home_elo_centered',
            'away_elo_centered',
            'is_neutral',
            'tournament_weight',
            'home_form_normalized',
            'away_form_normalized'
        ]


def prepare_dataset(
    matches_path: str,
    elo_path: str,
    test_split_date: str = '2024-01-01'
) -> Dict:
    """
    Convenience function to prepare full dataset.
    
    Args:
        matches_path: Path to matches CSV
        elo_path: Path to Elo ratings CSV
        test_split_date: Date to split train/test
        
    Returns:
        Dictionary with train/test splits and feature engineer
    """
    matches_df = pd.read_csv(matches_path)
    elo_df = pd.read_csv(elo_path)
    
    engineer = FeatureEngineer(elo_df)
    
    # Split by time
    matches_df['date'] = pd.to_datetime(matches_df['date'])
    split_date = pd.to_datetime(test_split_date, errors='coerce')
    if pd.isna(split_date):
        raise ValueError("Invalid test_split_date")
    train_matches = matches_df[matches_df['date'] < split_date]
    test_matches = matches_df[matches_df['date'] >= split_date]
    if train_matches.empty or test_matches.empty:
        raise ValueError(
            "Insufficient data for train/test split. "
            f"train_rows={len(train_matches)}, test_rows={len(test_matches)}"
        )
    
    X_train, y_train = engineer.prepare_training_data(train_matches)
    X_test, y_test = engineer.prepare_training_data(test_matches)
    
    return {
        'X_train': X_train,
        'y_train': y_train,
        'X_test': X_test,
        'y_test': y_test,
        'feature_engineer': engineer,
        'feature_names': FeatureEngineer.get_feature_names()
    }
