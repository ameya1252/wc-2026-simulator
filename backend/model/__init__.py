"""Model module for World Cup 2026 prediction."""

from .prediction_model import (
    MatchPredictionModel,
    MatchPrediction,
    ModelMetrics,
    train_model
)

__all__ = [
    'MatchPredictionModel',
    'MatchPrediction',
    'ModelMetrics',
    'train_model'
]
