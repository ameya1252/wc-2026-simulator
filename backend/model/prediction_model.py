"""
Match Prediction Model for World Cup 2026 Simulator.

This module implements a multinomial logistic regression model
to predict match outcomes (home win, draw, away win) with
well-calibrated probabilities.
"""

import numpy as np
import pandas as pd
from typing import Tuple, Dict, Optional, Any
from dataclasses import dataclass
from sklearn.linear_model import LogisticRegression
from sklearn.calibration import CalibratedClassifierCV
from sklearn.model_selection import TimeSeriesSplit
from sklearn.metrics import log_loss, brier_score_loss
import joblib
import os


@dataclass
class MatchPrediction:
    """Container for match prediction probabilities."""
    away_win: float   # P(away win)
    draw: float       # P(draw)
    home_win: float   # P(home win)
    
    def to_dict(self) -> dict:
        return {
            'away_win': self.away_win,
            'draw': self.draw,
            'home_win': self.home_win
        }
    
    def __post_init__(self):
        # Ensure probabilities sum to 1
        total = self.away_win + self.draw + self.home_win
        if abs(total - 1.0) > 0.01:
            self.away_win /= total
            self.draw /= total
            self.home_win /= total


@dataclass
class ModelMetrics:
    """Container for model evaluation metrics."""
    log_loss: float
    brier_score_home: float
    brier_score_away: float
    brier_score_draw: float
    accuracy: float
    
    def to_dict(self) -> dict:
        return {
            'log_loss': self.log_loss,
            'brier_score_home': self.brier_score_home,
            'brier_score_away': self.brier_score_away,
            'brier_score_draw': self.brier_score_draw,
            'accuracy': self.accuracy
        }


class MatchPredictionModel:
    """
    Multinomial logistic regression model for match outcome prediction.
    
    This model predicts P(home_win), P(draw), P(away_win) given
    features derived from team Elo ratings and match context.
    
    Key design decisions:
    1. Multinomial logistic regression for interpretability
    2. Probability calibration for well-calibrated outputs
    3. Class weighting for balanced training
    4. Regularization to prevent overfitting
    """
    
    def __init__(
        self,
        C: float = 1.0,
        max_iter: int = 1000,
        calibrate: bool = True,
        calibration_method: str = 'sigmoid',
        random_state: int = 42
    ):
        """
        Initialize the model.
        
        Args:
            C: Regularization strength (smaller = more regularization)
            max_iter: Maximum iterations for solver
            calibrate: Whether to apply probability calibration
            calibration_method: Calibration method ('sigmoid' or 'isotonic')
            random_state: Random seed for reproducibility
        """
        self.C = C
        self.max_iter = max_iter
        self.calibrate = calibrate
        self.calibration_method = calibration_method
        self.random_state = random_state
        
        self.model: Optional[LogisticRegression] = None
        self.calibrated_model: Optional[CalibratedClassifierCV] = None
        self.is_fitted = False
        self.feature_names: Optional[list] = None
        self.metrics: Optional[ModelMetrics] = None
    
    def fit(
        self,
        X: np.ndarray,
        y: np.ndarray,
        feature_names: Optional[list] = None
    ) -> 'MatchPredictionModel':
        """
        Train the model.
        
        Args:
            X: Feature matrix of shape (n_samples, n_features)
            y: Labels of shape (n_samples,) with values in {0, 1, 2}
               0 = away win, 1 = draw, 2 = home win
            feature_names: Optional list of feature names
            
        Returns:
            self
        """
        self.feature_names = feature_names
        
        # Initialize base model
        self.model = LogisticRegression(
            C=self.C,
            max_iter=self.max_iter,
            multi_class='multinomial',
            solver='lbfgs',
            class_weight='balanced',
            random_state=self.random_state
        )
        
        if self.calibrate:
            if self.calibration_method not in {'sigmoid', 'isotonic'}:
                raise ValueError(
                    "calibration_method must be 'sigmoid' or 'isotonic'"
                )
            # Use calibration with cross-validation
            self.calibrated_model = CalibratedClassifierCV(
                self.model,
                method=self.calibration_method,
                cv=5
            )
            self.calibrated_model.fit(X, y)
        else:
            self.model.fit(X, y)
        
        self.is_fitted = True
        return self
    
    def predict_proba(self, X: np.ndarray) -> np.ndarray:
        """
        Predict class probabilities.
        
        Args:
            X: Feature matrix of shape (n_samples, n_features)
            
        Returns:
            Probability matrix of shape (n_samples, 3)
            Columns: [P(away_win), P(draw), P(home_win)]
        """
        if not self.is_fitted:
            raise ValueError("Model must be fitted before predicting")
        
        if self.calibrate and self.calibrated_model is not None:
            return self.calibrated_model.predict_proba(X)
        return self.model.predict_proba(X)
    
    def predict_match(self, X: np.ndarray) -> MatchPrediction:
        """
        Predict probabilities for a single match.
        
        Args:
            X: Feature vector of shape (n_features,) or (1, n_features)
            
        Returns:
            MatchPrediction with probabilities
        """
        if X.ndim == 1:
            X = X.reshape(1, -1)
        
        probs = self.predict_proba(X)[0]
        return MatchPrediction(
            away_win=probs[0],
            draw=probs[1],
            home_win=probs[2]
        )
    
    def evaluate(
        self,
        X: np.ndarray,
        y: np.ndarray
    ) -> ModelMetrics:
        """
        Evaluate model on test data.
        
        Args:
            X: Feature matrix
            y: True labels
            
        Returns:
            ModelMetrics with evaluation results
        """
        probs = self.predict_proba(X)
        preds = np.argmax(probs, axis=1)
        
        # Log loss (measures probability calibration)
        ll = log_loss(y, probs)
        
        # Brier scores for each class
        y_home = (y == 2).astype(int)
        y_away = (y == 0).astype(int)
        y_draw = (y == 1).astype(int)
        
        bs_home = brier_score_loss(y_home, probs[:, 2])
        bs_away = brier_score_loss(y_away, probs[:, 0])
        bs_draw = brier_score_loss(y_draw, probs[:, 1])
        
        # Accuracy
        accuracy = (preds == y).mean()
        
        self.metrics = ModelMetrics(
            log_loss=ll,
            brier_score_home=bs_home,
            brier_score_away=bs_away,
            brier_score_draw=bs_draw,
            accuracy=accuracy
        )
        
        return self.metrics
    
    def cross_validate(
        self,
        X: np.ndarray,
        y: np.ndarray,
        n_splits: int = 5
    ) -> Dict[str, list]:
        """
        Perform time-series cross-validation.
        
        Args:
            X: Feature matrix
            y: Labels
            n_splits: Number of CV folds
            
        Returns:
            Dictionary of metric lists
        """
        tscv = TimeSeriesSplit(n_splits=n_splits)
        
        results = {
            'log_loss': [],
            'accuracy': [],
            'brier_home': [],
            'brier_away': [],
            'brier_draw': []
        }
        
        for train_idx, val_idx in tscv.split(X):
            X_train, X_val = X[train_idx], X[val_idx]
            y_train, y_val = y[train_idx], y[val_idx]
            
            # Train fresh model
            fold_model = MatchPredictionModel(
                C=self.C,
                max_iter=self.max_iter,
                calibrate=False,  # No calibration in CV
                random_state=self.random_state
            )
            fold_model.fit(X_train, y_train)
            metrics = fold_model.evaluate(X_val, y_val)
            
            results['log_loss'].append(metrics.log_loss)
            results['accuracy'].append(metrics.accuracy)
            results['brier_home'].append(metrics.brier_score_home)
            results['brier_away'].append(metrics.brier_score_away)
            results['brier_draw'].append(metrics.brier_score_draw)
        
        return results
    
    def get_feature_importance(self) -> pd.DataFrame:
        """
        Get feature importance from model coefficients.
        
        Returns:
            DataFrame with feature importance for each class
        """
        if not self.is_fitted or self.model is None:
            raise ValueError("Model must be fitted first")
        
        # Get base model coefficients
        if self.calibrate and self.calibrated_model is not None:
            # Access the base estimator from calibrated model
            base_model = self.calibrated_model.calibrated_classifiers_[0].estimator
            coefs = base_model.coef_
        else:
            coefs = self.model.coef_
        
        names = self.feature_names or [f'feature_{i}' for i in range(coefs.shape[1])]
        
        return pd.DataFrame({
            'feature': names,
            'away_win_coef': coefs[0],
            'draw_coef': coefs[1],
            'home_win_coef': coefs[2]
        })
    
    def save(self, path: str):
        """Save model to disk."""
        os.makedirs(os.path.dirname(path), exist_ok=True)
        joblib.dump({
            'model': self.model,
            'calibrated_model': self.calibrated_model,
            'is_fitted': self.is_fitted,
            'feature_names': self.feature_names,
            'metrics': self.metrics,
            'params': {
                'C': self.C,
                'max_iter': self.max_iter,
                'calibrate': self.calibrate,
                'calibration_method': self.calibration_method,
                'random_state': self.random_state
            }
        }, path)
    
    @classmethod
    def load(cls, path: str) -> 'MatchPredictionModel':
        """Load model from disk."""
        data = joblib.load(path)
        
        instance = cls(
            C=data['params']['C'],
            max_iter=data['params']['max_iter'],
            calibrate=data['params']['calibrate'],
            calibration_method=data['params'].get('calibration_method', 'sigmoid'),
            random_state=data['params']['random_state']
        )
        instance.model = data['model']
        instance.calibrated_model = data['calibrated_model']
        instance.is_fitted = data['is_fitted']
        instance.feature_names = data['feature_names']
        instance.metrics = data['metrics']
        
        return instance


def train_model(
    X_train: np.ndarray,
    y_train: np.ndarray,
    X_test: np.ndarray,
    y_test: np.ndarray,
    feature_names: Optional[list] = None,
    **kwargs
) -> Tuple[MatchPredictionModel, Dict[str, Any]]:
    """
    Convenience function to train and evaluate model.
    
    Returns:
        Tuple of (trained model, training report)
    """
    model = MatchPredictionModel(**kwargs)
    
    # Perform cross-validation
    cv_results = model.cross_validate(X_train, y_train)
    
    # Train final model
    model.fit(X_train, y_train, feature_names)
    
    # Evaluate on test set
    test_metrics = model.evaluate(X_test, y_test)
    
    # Get feature importance
    importance = model.get_feature_importance()
    
    report = {
        'cv_results': {
            k: {'mean': np.mean(v), 'std': np.std(v)}
            for k, v in cv_results.items()
        },
        'test_metrics': test_metrics.to_dict(),
        'feature_importance': importance.to_dict('records'),
        'n_train': len(y_train),
        'n_test': len(y_test),
        'class_distribution_train': {
            'away_win': (y_train == 0).sum(),
            'draw': (y_train == 1).sum(),
            'home_win': (y_train == 2).sum()
        }
    }
    
    return model, report
