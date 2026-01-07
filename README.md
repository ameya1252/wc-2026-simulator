# 🏆 World Cup 2026 Probabilistic Forecasting System

An end-to-end machine learning system for predicting FIFA World Cup 2026 outcomes using match-level modeling and Monte Carlo simulation.

![Python](https://img.shields.io/badge/Python-3.11+-blue)
![React](https://img.shields.io/badge/React-18+-61DAFB)
![FastAPI](https://img.shields.io/badge/FastAPI-0.100+-009688)
![License](https://img.shields.io/badge/License-MIT-green)

## 🎯 Project Overview

This project takes a **probabilistic forecasting approach** to predicting World Cup outcomes rather than simply predicting a single winner. Here's why this matters:

### Why Match-Level Modeling?

Traditional sports prediction often focuses on directly predicting tournament winners. This approach has several problems:

1. **Small Sample Size**: A team plays at most 7 matches in a World Cup. Training a model to predict tournament winners from ~20 historical tournaments provides very few data points.

2. **Path Dependency**: A team's tournament outcome depends heavily on their bracket path—who they face and when. Direct winner prediction ignores this.

3. **Probabilistic Nature**: Football is inherently unpredictable. In any given match, weaker teams can beat stronger teams. Match-level modeling captures this uncertainty.

By modeling **individual match outcomes** (Win/Draw/Loss), we can:
- Train on **thousands of historical international matches** (not just ~20 World Cups)
- Capture the **probabilistic nature** of each matchup
- Account for **varying opponent strength** throughout the tournament
- Generate **probability distributions** rather than point predictions

### Why Simulation Over Direct Prediction?

Monte Carlo simulation allows us to:

1. **Propagate Uncertainty**: Each match result is sampled from our probability model. Running thousands of simulations shows the full range of possible outcomes.

2. **Respect Tournament Structure**: The 48-team format with 12 groups creates complex qualification scenarios. Simulation naturally handles third-place tiebreakers and bracket assignments.

3. **Generate Rich Insights**: Beyond "who wins," we can answer:
   - What's the probability a team reaches the semifinals?
   - Which group is the "group of death"?
   - What's the expected path to the final for each team?

4. **Quantify Upsets**: When a lower-rated team advances, we can see how often this happens across simulations, providing context for "upset" scenarios.

## 📊 Data Sources

### International Match Results
- **Source**: International football results from 1872–2025
- **File**: `backend/data/raw/results.csv`
- **Coverage**: 40,000+ international matches
- **Features**: Date, teams, scores, tournament type, neutral venue

### Elo Ratings
- **Source**: World Football Elo Ratings
- **File**: `backend/data/raw/elo_ratings.csv`
- **Purpose**: Quantify relative team strength
- **Update**: Snapshot as of tournament start

### Tournament Structure
- **Format**: FIFA World Cup 2026 (48 teams)
- **Groups**: 12 groups × 4 teams
- **Advancement**: Top 2 + best 8 third-place teams (32 total)
- **Knockout**: Round of 32 → Round of 16 → Quarterfinals → Semifinals → Final

## 🧠 ML Model Architecture

### Target Variable
**Multinomial classification**: P(home_win), P(draw), P(away_win)

### Feature Engineering

| Feature | Description | Rationale |
|---------|-------------|-----------|
| `elo_diff` | Home Elo - Away Elo | Primary strength indicator |
| `elo_diff_abs` | \|Home Elo - Away Elo\| | Captures expected competitiveness |
| `home_elo` | Home team's Elo rating | Absolute strength context |
| `away_elo` | Away team's Elo rating | Absolute strength context |
| `is_neutral` | Neutral venue flag | World Cup matches are on neutral ground |
| `tournament_weight` | Importance multiplier | WC > Qualifiers > Friendlies |
| `home_form` | Rolling 10-match Elo delta | Recent performance trend |
| `away_form` | Rolling 10-match Elo delta | Recent performance trend |

### Model Choice: Multinomial Logistic Regression

**Why not deep learning?**

1. **Interpretability**: We can explain exactly how Elo differences translate to win probabilities
2. **Calibration**: Logistic regression produces well-calibrated probabilities out of the box
3. **Robustness**: Less prone to overfitting on relatively small feature set
4. **Efficiency**: Fast training and inference for Monte Carlo simulation

### Evaluation Metrics

- **Log Loss**: Measures probability calibration
- **Brier Score**: Mean squared error of probability predictions
- **Time-Based CV**: Train on past, validate on future to prevent data leakage

## 🎲 Monte Carlo Simulation

### Simulation Flow

```
┌─────────────────┐
│  Load Elo Data  │
└────────┬────────┘
         │
         ▼
┌─────────────────┐
│  Group Stage    │──────────────────┐
│  (36 matches    │                  │
│   per group)    │                  │
└────────┬────────┘                  │
         │                           │
         ▼                           │
┌─────────────────┐                  │  ×10,000
│  Rank Groups    │                  │  simulations
│  (Points, GD,   │                  │
│   H2H, etc.)    │                  │
└────────┬────────┘                  │
         │                           │
         ▼                           │
┌─────────────────┐                  │
│  Knockout Stage │                  │
│  (R32 → Final)  │                  │
└────────┬────────┘──────────────────┘
         │
         ▼
┌─────────────────┐
│  Aggregate      │
│  Probabilities  │
└─────────────────┘
```

### Third-Place Qualification Logic

The 8 best third-place teams advance. Ranking criteria:
1. Points
2. Goal difference
3. Goals scored
4. Drawing lots (random in simulation)

### Bracket Assignment

Third-place teams are assigned to knockout brackets based on which groups they came from, following FIFA's official bracket mapping.

## 🌐 Web Application

### Features

- **Live Simulation**: Watch the tournament unfold in real-time
- **Speed Control**: Adjust simulation speed with slider
- **Tournament Bracket**: Interactive visualization of all stages
- **Probability Dashboard**: Real-time probability updates
- **Path Analysis**: See most likely routes to the final

### Technology Stack

- **React 18** with TypeScript
- **D3.js** for tournament bracket visualization
- **Framer Motion** for smooth animations
- **TailwindCSS** for styling
- **FastAPI** backend for simulation API

## 🏗️ Architecture

```
┌──────────────────────────────────────────────────────────┐
│                    Frontend (React)                       │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐   │
│  │  Tournament  │  │  Probability │  │   Controls   │   │
│  │   Bracket    │  │  Dashboard   │  │    Panel     │   │
│  └──────────────┘  └──────────────┘  └──────────────┘   │
└──────────────────────────┬───────────────────────────────┘
                           │ HTTP/WebSocket
                           ▼
┌──────────────────────────────────────────────────────────┐
│                   Backend (FastAPI)                       │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐   │
│  │   /train     │  │  /simulate   │  │   /results   │   │
│  │   endpoint   │  │   endpoint   │  │   endpoint   │   │
│  └──────────────┘  └──────────────┘  └──────────────┘   │
└──────────────────────────┬───────────────────────────────┘
                           │
        ┌──────────────────┼──────────────────┐
        ▼                  ▼                  ▼
┌──────────────┐  ┌──────────────┐  ┌──────────────┐
│  ML Model    │  │  Simulator   │  │    Data      │
│  (sklearn)   │  │  Engine      │  │   Layer      │
└──────────────┘  └──────────────┘  └──────────────┘
```

## 📉 Handling Uncertainty

### Epistemic Uncertainty (What We Don't Know)

- **Model uncertainty**: Our probability estimates have confidence intervals
- **Elo limitations**: Elo may not capture recent tactical changes, injuries, etc.
- **Data recency**: Historical patterns may not perfectly predict future

### Aleatoric Uncertainty (Inherent Randomness)

- **Match outcomes**: Even with perfect knowledge, football has randomness
- **Tournament brackets**: Small differences in group stage can cascade
- **Simulation sampling**: Each run is one possible reality

### How We Address This

1. **Ensemble of simulations**: 10,000+ runs show outcome distributions
2. **Confidence intervals**: Report probability ranges, not just point estimates
3. **Sensitivity analysis**: Test how results change with model parameters

## ⚠️ Known Limitations

1. **Elo as sole strength metric**: Doesn't capture tactical matchups, injuries, or manager changes
2. **Historical data bias**: Past performance doesn't guarantee future results
3. **Tournament pressure**: High-stakes matches may differ from friendlies
4. **Team evolution**: Squads change between Elo updates
5. **Draw handling in knockouts**: We model extra time/penalties as slight home advantage

## 🚀 Getting Started

### Prerequisites

- Python 3.11+
- Node.js 18+
- pip and npm

### Local Workflow

```bash
# one-time
python backend/train_offline.py

# run backend
python backend/main.py

# run frontend
npm run dev
```

### Backend Setup

```bash
cd backend
pip install -r requirements.txt
python train_offline.py
python main.py
```

### Frontend Setup

```bash
cd frontend
npm install
npm run dev
```

### Ingest Real Data

```bash
cd backend
python scripts/ingest_real_data.py --force
```

Notes:
- Requires Kaggle API credentials in `~/.kaggle/kaggle.json`
- Uses datasets `martj42/international-football-results-from-1872-to-2017` and `piterfm/fifa-football-world-cup`
- If you already updated `backend/data/raw/elo_ratings.csv`, run with `--elo-source existing`

## 📁 Project Structure

```
wc-2026-simulator/
├── backend/
│   ├── data/
│   │   └── raw/           # CSV data files
│   ├── features/          # Feature engineering
│   ├── model/             # ML model training
│   ├── models/            # Saved model artifacts
│   ├── simulation/        # Monte Carlo engine
│   ├── api/               # FastAPI endpoints
│   └── main.py            # Entry point
│   └── train_offline.py   # Offline training script
├── frontend/
│   ├── src/
│   │   ├── components/    # React components
│   │   ├── visualization/ # D3 bracket rendering
│   │   ├── hooks/         # Custom React hooks
│   │   ├── types/         # TypeScript definitions
│   │   └── utils/         # Helper functions
│   └── package.json
├── README.md
└── requirements.txt
```

## 📚 References

- [World Football Elo Ratings](https://www.eloratings.net/)
- [FIFA World Cup 2026 Format](https://www.fifa.com/)
- [Multinomial Logistic Regression](https://scikit-learn.org/stable/modules/linear_model.html#multinomial-case)
- [Monte Carlo Methods in Sports Analytics](https://arxiv.org/abs/1906.09747)

## 📄 License

MIT License - See LICENSE file for details.

---

*Built as a portfolio project demonstrating ML engineering, probabilistic forecasting, and full-stack development.*
