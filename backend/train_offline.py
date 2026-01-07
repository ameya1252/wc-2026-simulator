"""
Offline training script for the World Cup 2026 match outcome model.

Usage:
    python backend/train_offline.py --split-date 2010-01-01
"""

import argparse
import os
import sys
from typing import Tuple, Dict, Any, Optional

import joblib
import pandas as pd

# Add current directory to path for imports
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from data.team_normalization import normalize_team_name
from features import FeatureEngineer
from model import train_model, MatchPredictionModel


BASE_DIR = os.path.dirname(os.path.abspath(__file__))
DATA_DIR = os.path.join(BASE_DIR, "data", "raw")
MODELS_DIR = os.path.join(BASE_DIR, "models")

DEFAULT_SPLIT_DATE = "2010-01-01"
DEFAULT_HOME_ADVANTAGE_ELO = 60.0
DEFAULT_CALIBRATION_METHOD = "sigmoid"
DEFAULT_MODEL_PATH = os.path.join(MODELS_DIR, "model.joblib")
DEFAULT_ENGINEER_PATH = os.path.join(MODELS_DIR, "feature_engineer.joblib")


def _get_data_path(filename: str) -> str:
    return os.path.join(DATA_DIR, filename)


def load_training_data(
    results_path: Optional[str] = None,
    elo_path: Optional[str] = None
) -> Tuple[pd.DataFrame, pd.DataFrame]:
    results_path = results_path or _get_data_path("results.csv")
    elo_path = elo_path or _get_data_path("elo_ratings.csv")

    if not os.path.exists(results_path):
        raise FileNotFoundError(f"Results data not found at {results_path}")
    if not os.path.exists(elo_path):
        raise FileNotFoundError(f"Elo data not found at {elo_path}")

    matches_df = pd.read_csv(results_path)
    elo_df = pd.read_csv(elo_path)

    matches_df["home_team"] = matches_df["home_team"].apply(normalize_team_name)
    matches_df["away_team"] = matches_df["away_team"].apply(normalize_team_name)
    elo_df["team"] = elo_df["team"].apply(normalize_team_name)

    return matches_df, elo_df


def load_groups(groups_path: Optional[str] = None) -> Optional[pd.DataFrame]:
    groups_path = groups_path or _get_data_path("wc2026_groups.csv")
    if not os.path.exists(groups_path):
        return None

    groups_df = pd.read_csv(groups_path)
    if "team" in groups_df.columns:
        groups_df["team"] = groups_df["team"].apply(normalize_team_name)
    return groups_df


def validate_split_date(
    matches_df: pd.DataFrame,
    split_date: str
) -> Tuple[pd.DataFrame, pd.Timestamp, pd.Timestamp, pd.Timestamp]:
    matches_df["date"] = pd.to_datetime(matches_df["date"])
    min_date = matches_df["date"].min()
    max_date = matches_df["date"].max()

    parsed_split = pd.to_datetime(split_date, errors="coerce")
    if pd.isna(parsed_split):
        raise ValueError(
            "Invalid test_split_date. Expected YYYY-MM-DD within "
            f"[{min_date.date()}, {max_date.date()}]."
        )
    if parsed_split < min_date or parsed_split > max_date:
        raise ValueError(
            "test_split_date must be within "
            f"[{min_date.date()}, {max_date.date()}]. "
            f"Got {parsed_split.date()}."
        )

    return matches_df, parsed_split, min_date, max_date


def train_and_save(
    split_date: str = DEFAULT_SPLIT_DATE,
    model_path: str = DEFAULT_MODEL_PATH,
    engineer_path: str = DEFAULT_ENGINEER_PATH,
    results_path: Optional[str] = None,
    elo_path: Optional[str] = None,
    groups_path: Optional[str] = None,
    home_advantage_elo: float = DEFAULT_HOME_ADVANTAGE_ELO,
    calibration_method: str = DEFAULT_CALIBRATION_METHOD
) -> Tuple[MatchPredictionModel, FeatureEngineer, Dict[str, Any]]:
    matches_df, elo_df = load_training_data(results_path, elo_path)
    groups_df = load_groups(groups_path)
    matches_df, parsed_split, min_date, max_date = validate_split_date(
        matches_df,
        split_date
    )

    train_df = matches_df[matches_df["date"] < parsed_split]
    test_df = matches_df[matches_df["date"] >= parsed_split]
    if train_df.empty or test_df.empty:
        raise ValueError(
            "Insufficient data for train/test split. "
            f"train_rows={len(train_df)}, test_rows={len(test_df)}. "
            f"Bounds=[{min_date.date()}, {max_date.date()}]."
        )

    print(
        "Loaded data: "
        f"{len(matches_df)} matches, {len(elo_df)} Elo ratings."
    )
    print(
        f"Date range: {min_date.date()} → {max_date.date()} | "
        f"Split date: {parsed_split.date()}"
    )
    print(
        "Split sizes: "
        f"train_rows={len(train_df)}, test_rows={len(test_df)}"
    )
    print(
        "Training settings: "
        f"home_advantage_elo={home_advantage_elo}, "
        f"calibration_method={calibration_method}"
    )

    if groups_df is not None and "team" in groups_df.columns:
        groups_df = groups_df.dropna(subset=["group", "team"])
        group_count = groups_df["group"].nunique()
        row_count = len(groups_df)
        if group_count != 12 or row_count != 48:
            raise ValueError(
                "Groups file must contain exactly 12 groups and 48 rows. "
                f"Got groups={group_count}, rows={row_count}."
            )

        all_teams = groups_df["team"].astype(str)
        placeholder_mask = all_teams.str.contains("/", regex=False)
        placeholders = sorted(all_teams[placeholder_mask].unique().tolist())
        real_teams = set(all_teams[~placeholder_mask])

        if placeholders:
            print(
                "Warning: skipping Elo validation for playoff placeholders: "
                f"{placeholders}"
            )

        missing_elo = sorted(real_teams - set(elo_df["team"].dropna()))
        if missing_elo:
            raise ValueError(
                "Missing Elo ratings for group teams: "
                f"{missing_elo}"
            )
        print(f"Loaded groups: {group_count} groups.")
    else:
        print("Groups file not found; training without group validation.")

    feature_engineer = FeatureEngineer(
        elo_df,
        home_advantage_elo=home_advantage_elo
    )
    X_train, y_train = feature_engineer.prepare_training_data(train_df)
    X_test, y_test = feature_engineer.prepare_training_data(test_df)

    model, report = train_model(
        X_train,
        y_train,
        X_test,
        y_test,
        feature_names=FeatureEngineer.get_feature_names(),
        calibration_method=calibration_method
    )

    os.makedirs(os.path.dirname(model_path), exist_ok=True)
    model.save(model_path)
    joblib.dump(feature_engineer, engineer_path)

    print(
        f"Training complete. Saved model to {model_path} "
        f"and feature engineer to {engineer_path}."
    )

    return model, feature_engineer, report


def main() -> int:
    parser = argparse.ArgumentParser(description="Train model offline.")
    parser.add_argument(
        "--split-date",
        default=DEFAULT_SPLIT_DATE,
        help="Split date for train/test (YYYY-MM-DD)."
    )
    parser.add_argument(
        "--home-advantage-elo",
        type=float,
        default=DEFAULT_HOME_ADVANTAGE_ELO,
        help="Home advantage in Elo points (non-neutral matches)."
    )
    parser.add_argument(
        "--calibration-method",
        choices=["sigmoid", "isotonic"],
        default=DEFAULT_CALIBRATION_METHOD,
        help="Probability calibration method."
    )
    parser.add_argument(
        "--model-path",
        default=DEFAULT_MODEL_PATH,
        help="Path to save trained model."
    )
    parser.add_argument(
        "--engineer-path",
        default=DEFAULT_ENGINEER_PATH,
        help="Path to save feature engineer."
    )
    args = parser.parse_args()

    try:
        train_and_save(
            split_date=args.split_date,
            model_path=args.model_path,
            engineer_path=args.engineer_path,
            home_advantage_elo=args.home_advantage_elo,
            calibration_method=args.calibration_method
        )
    except (ValueError, FileNotFoundError) as exc:
        print(f"Error: {exc}")
        return 1

    return 0


if __name__ == "__main__":
    raise SystemExit(main())
