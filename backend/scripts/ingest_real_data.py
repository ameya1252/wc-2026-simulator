"""
Ingest real match results and Elo ratings for the WC 2026 simulator.

Downloads:
- International match results from the martj42 dataset (GitHub mirror)
- Current Elo ratings from eloratings.net
"""

import argparse
import io
import os
import re
import sys
from datetime import datetime, date
from typing import Tuple

import tempfile
import shutil

import httpx
import pandas as pd

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from data.team_normalization import normalize_team_name


RESULTS_DATASET = "martj42/international-football-results-from-1872-to-2017"
WORLD_CUP_DATASET = "piterfm/fifa-football-world-cup"
ELO_URL = "https://www.eloratings.net/"


def _ensure_dir(path: str) -> None:
    os.makedirs(path, exist_ok=True)


def _download_text(url: str, timeout: float = 30.0) -> str:
    with httpx.Client(timeout=timeout, follow_redirects=True) as client:
        response = client.get(url)
        response.raise_for_status()
        return response.text


def _extract_elo_table(html: str) -> pd.DataFrame:
    tables = pd.read_html(io.StringIO(html), flavor="lxml")
    for table in tables:
        cols = [str(c).strip().lower() for c in table.columns]
        if "team" in cols and ("rating" in cols or "elo" in cols):
            return table
    raise ValueError("Could not find Elo ratings table in eloratings.net HTML.")


def _extract_elo_date(html: str) -> str:
    match = re.search(r"Last update:\s*([0-9]{1,2}\s+\w+\s+[0-9]{4})", html)
    if match:
        try:
            dt = datetime.strptime(match.group(1), "%d %B %Y").date()
            return dt.isoformat()
        except ValueError:
            pass
    return date.today().isoformat()


def _download_kaggle_dataset(dataset: str, dest_dir: str) -> None:
    try:
        import kaggle  # type: ignore
    except ImportError as exc:
        raise ImportError(
            "kaggle package is required for dataset download. "
            "Install it with `pip install kaggle`."
        ) from exc

    kaggle_dir = os.path.join(os.path.expanduser("~"), ".kaggle")
    kaggle_json = os.path.join(kaggle_dir, "kaggle.json")
    if not (os.getenv("KAGGLE_USERNAME") and os.getenv("KAGGLE_KEY")) and not os.path.exists(kaggle_json):
        raise FileNotFoundError(
            "Kaggle credentials not found. Add ~/.kaggle/kaggle.json or set "
            "KAGGLE_USERNAME and KAGGLE_KEY."
        )

    kaggle.api.authenticate()
    kaggle.api.dataset_download_files(dataset, path=dest_dir, unzip=True, quiet=False)


def _find_file(root_dir: str, filename: str) -> str:
    for dirpath, _, filenames in os.walk(root_dir):
        for name in filenames:
            if name.lower() == filename.lower():
                return os.path.join(dirpath, name)
    raise FileNotFoundError(f"Could not locate {filename} in {root_dir}")


def load_match_results() -> pd.DataFrame:
    with tempfile.TemporaryDirectory() as tmp_dir:
        _download_kaggle_dataset(RESULTS_DATASET, tmp_dir)
        results_path = _find_file(tmp_dir, "results.csv")
        df = pd.read_csv(results_path)

    required = {
        "date",
        "home_team",
        "away_team",
        "home_score",
        "away_score",
        "tournament",
        "neutral",
    }
    missing = required - set(df.columns)
    if missing:
        raise ValueError(f"Missing required columns in results dataset: {sorted(missing)}")

    df = df[list(required)].copy()
    df["date"] = pd.to_datetime(df["date"], errors="coerce")
    df["home_score"] = pd.to_numeric(df["home_score"], errors="coerce")
    df["away_score"] = pd.to_numeric(df["away_score"], errors="coerce")

    df = df.dropna(subset=["date", "home_team", "away_team", "home_score", "away_score"])
    df["home_score"] = df["home_score"].astype(int)
    df["away_score"] = df["away_score"].astype(int)
    df["neutral"] = df["neutral"].fillna(False).astype(bool)

    df["home_team"] = df["home_team"].apply(normalize_team_name)
    df["away_team"] = df["away_team"].apply(normalize_team_name)
    df["tournament"] = df["tournament"].astype(str)

    df = df[df["home_team"] != df["away_team"]]
    df = df.sort_values("date").reset_index(drop=True)

    return df


def load_elo_ratings() -> Tuple[pd.DataFrame, str]:
    html = _download_text(ELO_URL)
    table = _extract_elo_table(html)
    elo_date = _extract_elo_date(html)

    cols = {str(c).strip().lower(): c for c in table.columns}
    team_col = cols.get("team")
    rating_col = cols.get("rating") or cols.get("elo")
    if team_col is None or rating_col is None:
        raise ValueError("Unexpected Elo ratings table schema.")

    df = table[[team_col, rating_col]].copy()
    df.columns = ["team", "elo"]
    df["team"] = df["team"].apply(normalize_team_name)
    df["elo"] = pd.to_numeric(df["elo"], errors="coerce")
    df = df.dropna(subset=["team", "elo"])
    df["elo"] = df["elo"].astype(float)
    df["date"] = elo_date

    df = df.sort_values("elo", ascending=False)
    df = df.drop_duplicates(subset=["team"], keep="first").reset_index(drop=True)

    return df, elo_date


def save_outputs(
    results_df: pd.DataFrame,
    elo_df: pd.DataFrame,
    output_dir: str,
    force: bool
) -> None:
    _ensure_dir(output_dir)

    results_path = os.path.join(output_dir, "results.csv")
    elo_path = os.path.join(output_dir, "elo_ratings.csv")

    if not force:
        for path in (results_path, elo_path):
            if os.path.exists(path):
                raise FileExistsError(f"Refusing to overwrite existing file: {path}")

    results_df.to_csv(results_path, index=False)
    elo_df.to_csv(elo_path, index=False)


def maybe_save_world_cup(output_dir: str, force: bool) -> None:
    with tempfile.TemporaryDirectory() as tmp_dir:
        try:
            _download_kaggle_dataset(WORLD_CUP_DATASET, tmp_dir)
        except Exception as exc:
            print(f"World Cup dataset download failed: {exc}")
            return

        try:
            matches_path = _find_file(tmp_dir, "WorldCupMatches.csv")
        except FileNotFoundError:
            print("World Cup dataset missing WorldCupMatches.csv; skipping.")
            return

        output_path = os.path.join(output_dir, "world_cup_matches.csv")
        if os.path.exists(output_path) and not force:
            print(f"World Cup matches already exist at {output_path}; skipping.")
            return

        shutil.copy(matches_path, output_path)
        print(f"Saved World Cup matches to {output_path}")


def main() -> None:
    parser = argparse.ArgumentParser(description="Ingest real data for WC 2026 simulator")
    parser.add_argument(
        "--output-dir",
        default=os.path.join(os.path.dirname(__file__), "..", "data", "raw"),
        help="Directory to write results.csv and elo_ratings.csv",
    )
    parser.add_argument(
        "--force",
        action="store_true",
        help="Overwrite existing data files if present",
    )
    parser.add_argument(
        "--elo-source",
        choices=["auto", "scrape", "existing"],
        default="auto",
        help="Choose Elo source: auto (prefer existing), scrape, or existing only",
    )
    args = parser.parse_args()

    output_dir = os.path.abspath(args.output_dir)

    print("Downloading match results...")
    results_df = load_match_results()

    print("Preparing Elo ratings...")
    elo_path = os.path.join(output_dir, "elo_ratings.csv")
    if args.elo_source in ("auto", "existing") and os.path.exists(elo_path):
        elo_df = pd.read_csv(elo_path)
        if "team" not in elo_df.columns or "elo" not in elo_df.columns:
            raise ValueError("Existing Elo file missing required columns.")
        elo_df["team"] = elo_df["team"].apply(normalize_team_name)
        elo_df["elo"] = pd.to_numeric(elo_df["elo"], errors="coerce")
        elo_df = elo_df.dropna(subset=["team", "elo"])
        elo_df["elo"] = elo_df["elo"].astype(float)
        elo_df["date"] = elo_df.get("date", date.today().isoformat())
        elo_date = str(elo_df["date"].iloc[0])
    else:
        elo_df, elo_date = load_elo_ratings()

    elo_teams = set(elo_df["team"])
    filtered_results = results_df[
        results_df["home_team"].isin(elo_teams) &
        results_df["away_team"].isin(elo_teams)
    ].copy()

    print(f"Raw match rows: {len(results_df)}")
    print(f"Filtered match rows (with Elo coverage): {len(filtered_results)}")
    print(f"Elo teams: {len(elo_df)} (date {elo_date})")

    if len(filtered_results) < 10000:
        raise ValueError(
            f"Insufficient match rows after filtering: {len(filtered_results)}"
        )

    save_outputs(filtered_results, elo_df, output_dir, args.force)
    print(f"Saved results to {os.path.join(output_dir, 'results.csv')}")
    print(f"Saved Elo ratings to {os.path.join(output_dir, 'elo_ratings.csv')}")
    maybe_save_world_cup(output_dir, args.force)


if __name__ == "__main__":
    main()
