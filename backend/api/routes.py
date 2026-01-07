"""
FastAPI Application for World Cup 2026 Simulator.

Provides REST API endpoints for:
- Training the prediction model
- Running tournament simulations
- Retrieving results and probabilities
"""

import os
import sys
from typing import Optional, Dict, List, Any
from datetime import datetime
import numpy as np
import pandas as pd
import joblib
from fastapi import FastAPI, HTTPException, BackgroundTasks
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

# Add parent directory to path for imports
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from data.team_normalization import normalize_team_name
from features import FeatureEngineer
from model import MatchPredictionModel
from simulation import WorldCup2026Simulator, SimulationResults, generate_random_groups
from train_offline import (
    train_and_save,
    DEFAULT_MODEL_PATH,
    DEFAULT_ENGINEER_PATH,
    DEFAULT_HOME_ADVANTAGE_ELO,
    DEFAULT_CALIBRATION_METHOD
)


# Pydantic models for API
class TrainRequest(BaseModel):
    test_split_date: str = Field(default="2010-01-01")
    home_advantage_elo: float = Field(default=DEFAULT_HOME_ADVANTAGE_ELO, ge=0.0)
    calibration_method: str = Field(default=DEFAULT_CALIBRATION_METHOD)


class TrainResponse(BaseModel):
    status: str
    metrics: Dict[str, Any]
    training_samples: int
    test_samples: int


class SimulateRequest(BaseModel):
    n_simulations: int = Field(default=1000, ge=1, le=100000)
    random_seed: Optional[int] = None


class SingleSimulationRequest(BaseModel):
    random_seed: Optional[int] = None


class ProbabilityResponse(BaseModel):
    team: str
    win_tournament: float
    reach_final: float
    reach_semis: float
    reach_quarters: float
    reach_r16: float
    advance_from_group: float


# Application state
class AppState:
    def __init__(self):
        self.model: Optional[MatchPredictionModel] = None
        self.feature_engineer: Optional[FeatureEngineer] = None
        self.elo_ratings: Dict[str, float] = {}
        self.groups: Dict[str, List[str]] = {}
        self.latest_results: Optional[SimulationResults] = None
        self.is_training: bool = False
        self.is_simulating: bool = False
        self.simulation_progress: float = 0.0

state = AppState()


# Create FastAPI app
app = FastAPI(
    title="World Cup 2026 Simulator API",
    description="Probabilistic forecasting system for FIFA World Cup 2026",
    version="1.0.0"
)

# CORS middleware for frontend
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


def get_data_path(filename: str) -> str:
    """Get path to data file."""
    base_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    return os.path.join(base_dir, 'data', 'raw', filename)


def load_data():
    """Load data files."""
    matches_path = get_data_path('results.csv')
    elo_path = get_data_path('elo_ratings.csv')
    groups_path = get_data_path('wc2026_groups.csv')
    
    if not os.path.exists(matches_path):
        raise FileNotFoundError(f"Matches data not found at {matches_path}")
    if not os.path.exists(elo_path):
        raise FileNotFoundError(f"Elo data not found at {elo_path}")
    
    matches_df = pd.read_csv(matches_path)
    elo_df = pd.read_csv(elo_path)

    # Normalize team names for consistent joins.
    matches_df['home_team'] = matches_df['home_team'].apply(normalize_team_name)
    matches_df['away_team'] = matches_df['away_team'].apply(normalize_team_name)
    elo_df['team'] = elo_df['team'].apply(normalize_team_name)
    
    groups = {}
    if os.path.exists(groups_path):
        groups_df = pd.read_csv(groups_path)
        groups_df['team'] = groups_df['team'].apply(normalize_team_name)
        for group_letter in groups_df['group'].unique():
            teams = groups_df[groups_df['group'] == group_letter]['team'].tolist()
            groups[group_letter] = teams
    else:
        sorted_teams = (
            elo_df.sort_values('elo', ascending=False)['team']
            .dropna()
            .tolist()
        )
        groups = generate_random_groups(sorted_teams)
        print("Groups file missing; generated random groups from top 48 Elo teams.")

    elo_teams = set(elo_df['team'].dropna())
    matches_df = matches_df[
        matches_df['home_team'].isin(elo_teams) &
        matches_df['away_team'].isin(elo_teams)
    ].copy()

    if len(matches_df) < 10000:
        raise ValueError(f"Insufficient match data: {len(matches_df)} rows after cleaning.")

    active_teams = set()
    for teams in groups.values():
        active_teams.update(teams)

    missing_elo = sorted(active_teams - elo_teams)
    if missing_elo:
        raise ValueError(f"Missing Elo ratings for active teams: {missing_elo}")

    print(
        f"Real data loaded: {len(matches_df)} matches, "
        f"{len(elo_df)} Elo ratings, {len(groups)} groups."
    )

    return matches_df, elo_df, groups


@app.on_event("startup")
async def startup_event():
    """Initialize application on startup."""
    try:
        matches_df, elo_df, groups = load_data()
        state.elo_ratings = dict(zip(elo_df['team'], elo_df['elo']))
        state.groups = groups

        if not os.path.exists(DEFAULT_MODEL_PATH):
            raise RuntimeError(
                "Trained model not found. Run "
                "`python backend/train_offline.py` to generate it."
            )

        state.model = MatchPredictionModel.load(DEFAULT_MODEL_PATH)

        if not os.path.exists(DEFAULT_ENGINEER_PATH):
            raise RuntimeError(
                "Feature engineer not found. Run "
                "`python backend/train_offline.py` to generate it."
            )

        state.feature_engineer = joblib.load(DEFAULT_ENGINEER_PATH)

        print("Data and model loaded successfully")
    except FileNotFoundError as e:
        print(f"Data not found: {e}")
        raise
    except Exception as e:
        print(f"Startup error: {e}")
        raise


@app.get("/")
async def root():
    """Health check endpoint."""
    return {
        "status": "healthy",
        "model_trained": state.model is not None,
        "data_loaded": state.feature_engineer is not None,
        "groups_defined": len(state.groups) > 0
    }


@app.get("/teams")
async def get_teams():
    """Get all teams with their Elo ratings."""
    if not state.elo_ratings:
        raise HTTPException(status_code=503, detail="Data not loaded")
    
    teams = [
        {"team": team, "elo": elo, "rank": i + 1}
        for i, (team, elo) in enumerate(
            sorted(state.elo_ratings.items(), key=lambda x: -x[1])
        )
    ]
    return {"teams": teams}


@app.get("/groups")
async def get_groups():
    """Get World Cup 2026 group assignments."""
    if not state.groups:
        raise HTTPException(status_code=503, detail="Groups not defined")
    
    groups_with_elo = {}
    for group, teams in state.groups.items():
        groups_with_elo[group] = [
            {"team": team, "elo": state.elo_ratings.get(team, 1500)}
            for team in teams
        ]
    
    return {"groups": groups_with_elo}


@app.post("/train", response_model=TrainResponse)
async def train_model_endpoint(request: TrainRequest):
    """Train the match prediction model."""
    if state.is_training:
        raise HTTPException(status_code=409, detail="Training already in progress")
    
    state.is_training = True
    
    try:
        if request.calibration_method not in {"sigmoid", "isotonic"}:
            raise HTTPException(
                status_code=400,
                detail="calibration_method must be 'sigmoid' or 'isotonic'"
            )
        state.model, state.feature_engineer, report = train_and_save(
            split_date=request.test_split_date,
            model_path=DEFAULT_MODEL_PATH,
            engineer_path=DEFAULT_ENGINEER_PATH,
            home_advantage_elo=request.home_advantage_elo,
            calibration_method=request.calibration_method
        )
        
        return TrainResponse(
            status="success",
            metrics=report['test_metrics'],
            training_samples=report['n_train'],
            test_samples=report['n_test']
        )
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    except FileNotFoundError as e:
        raise HTTPException(status_code=503, detail=str(e))
    finally:
        state.is_training = False


@app.post("/simulate")
async def run_simulation(request: SimulateRequest, background_tasks: BackgroundTasks):
    """Run Monte Carlo tournament simulations."""
    if state.model is None:
        raise HTTPException(
            status_code=400,
            detail="Model not loaded. Run `python backend/train_offline.py`."
        )
    
    if not state.groups:
        raise HTTPException(status_code=400, detail="Groups not defined")
    
    if state.is_simulating:
        raise HTTPException(status_code=409, detail="Simulation in progress")
    
    def predict_match(team_a: str, team_b: str):
        features = state.feature_engineer.engineer_features(
            home_team=team_a,
            away_team=team_b,
            tournament='FIFA World Cup',
            is_neutral=True
        )
        probs = state.model.predict_proba(features.reshape(1, -1))[0]
        return probs[2], probs[1], probs[0]
    
    def run_simulations():
        state.is_simulating = True
        state.simulation_progress = 0.0
        
        try:
            simulator = WorldCup2026Simulator(
                groups=state.groups,
                elo_ratings=state.elo_ratings,
                predict_fn=predict_match,
                random_seed=request.random_seed
            )
            
            def progress_callback(current, total):
                state.simulation_progress = current / total
            
            state.latest_results = simulator.run_simulations(
                n_simulations=request.n_simulations,
                progress_callback=progress_callback
            )
        finally:
            state.is_simulating = False
            state.simulation_progress = 1.0
    
    background_tasks.add_task(run_simulations)
    
    return {"status": "started", "n_simulations": request.n_simulations}


@app.get("/simulate/progress")
async def get_simulation_progress():
    """Get current simulation progress."""
    return {
        "is_running": state.is_simulating,
        "progress": state.simulation_progress
    }


@app.post("/simulate/single")
async def run_single_simulation(request: SingleSimulationRequest):
    """Run a single tournament simulation step-by-step."""
    if state.model is None:
        raise HTTPException(
            status_code=400,
            detail="Model not loaded. Run `python backend/train_offline.py`."
        )
    
    if not state.groups:
        raise HTTPException(status_code=400, detail="Groups not defined")
    
    def predict_match(team_a: str, team_b: str):
        features = state.feature_engineer.engineer_features(
            home_team=team_a,
            away_team=team_b,
            tournament='FIFA World Cup',
            is_neutral=True
        )
        probs = state.model.predict_proba(features.reshape(1, -1))[0]
        return probs[2], probs[1], probs[0]
    
    simulator = WorldCup2026Simulator(
        groups=state.groups,
        elo_ratings=state.elo_ratings,
        predict_fn=predict_match,
        random_seed=request.random_seed
    )
    
    final_state, all_states = simulator.simulate_step_by_step()
    
    return {
        "final_state": final_state.to_dict(),
        "steps": [
            {"step": i, "stage": s.current_stage, "state": s.to_dict()}
            for i, s in enumerate(all_states)
        ],
        "champion": final_state.champion
    }


@app.get("/results")
async def get_results():
    """Get latest simulation results."""
    if state.latest_results is None:
        raise HTTPException(status_code=404, detail="No simulation results")
    
    results = state.latest_results.to_dict()
    
    probabilities = []
    for team in results['win_tournament'].keys():
        probabilities.append({
            "team": team,
            "elo": state.elo_ratings.get(team, 1500),
            "win_tournament": results['win_tournament'][team],
            "reach_final": results['reach_final'][team],
            "reach_semis": results['reach_semis'][team],
            "reach_quarters": results['reach_quarters'][team],
            "reach_r16": results['reach_r16'][team],
            "advance_from_group": results['advance_from_group'][team]
        })
    
    probabilities.sort(key=lambda x: -x['win_tournament'])
    
    return {
        "num_simulations": results['num_simulations'],
        "probabilities": probabilities,
        "groups": state.groups,
        "timestamp": datetime.now().isoformat()
    }


@app.get("/predict/{team_a}/{team_b}")
async def predict_match(team_a: str, team_b: str):
    """Predict outcome probabilities for a specific match."""
    if state.model is None:
        raise HTTPException(
            status_code=400,
            detail="Model not loaded. Run `python backend/train_offline.py`."
        )

    team_a = normalize_team_name(team_a)
    team_b = normalize_team_name(team_b)

    if team_a not in state.elo_ratings:
        raise HTTPException(status_code=404, detail=f"Team {team_a} not found")
    if team_b not in state.elo_ratings:
        raise HTTPException(status_code=404, detail=f"Team {team_b} not found")
    
    features = state.feature_engineer.engineer_features(
        home_team=team_a,
        away_team=team_b,
        tournament='FIFA World Cup',
        is_neutral=True
    )
    
    probs = state.model.predict_proba(features.reshape(1, -1))[0]
    
    return {
        "team_a": team_a,
        "team_b": team_b,
        "team_a_elo": state.elo_ratings[team_a],
        "team_b_elo": state.elo_ratings[team_b],
        "probabilities": {
            "team_a_win": float(probs[2]),
            "draw": float(probs[1]),
            "team_b_win": float(probs[0])
        }
    }
