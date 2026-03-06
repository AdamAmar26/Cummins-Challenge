"""
calibrate.py — Platt Scaling Confidence Calibration for Triage Agent

Problem: The LLM's raw confidence score (0.0–1.0) is uncalibrated.
A score of 0.85 does not mean 85% empirical accuracy.

Solution: Collect (predicted_confidence, actual_correct) pairs from the
evaluation harness, then fit a Platt scaling model (logistic regression)
that maps raw scores to empirically calibrated probabilities.

Usage:
    # Step 1: Run evaluation to generate calibration data
    python eval/evaluate_agents.py --output eval/calibration_data.json

    # Step 2: Fit calibration model
    python calibration/calibrate.py --input eval/calibration_data.json

    # Step 3: Model saved to calibration/model.json
    # Step 4: ConfidenceCalibrator picks up model.json automatically
"""
from __future__ import annotations

import argparse
import json
import logging
import math
import os
from pathlib import Path

logger = logging.getLogger(__name__)

_MODEL_PATH = Path(__file__).parent / "model.json"


# ---------------------------------------------------------------------------
# Logistic function helpers (Platt scaling = sigmoid(a*x + b))
# ---------------------------------------------------------------------------

def _sigmoid(x: float) -> float:
    return 1.0 / (1.0 + math.exp(-x))


def _log_loss(predictions: list[float], labels: list[int]) -> float:
    eps = 1e-7
    return -sum(
        y * math.log(p + eps) + (1 - y) * math.log(1 - p + eps)
        for p, y in zip(predictions, labels)
    ) / len(predictions)


def fit_platt_scaling(
    raw_scores: list[float],
    labels: list[int],
    learning_rate: float = 0.1,
    iterations: int = 1000,
) -> dict[str, float]:
    """
    Fit Platt scaling (logistic regression) using gradient descent.

    Args:
        raw_scores: LLM confidence scores (0.0–1.0)
        labels: Ground truth (1 = correct triage, 0 = incorrect)
        learning_rate: Gradient descent step size
        iterations: Number of gradient descent steps

    Returns:
        dict with keys 'a' (slope) and 'b' (intercept) for sigmoid(a*x + b)
    """
    assert len(raw_scores) == len(labels), "Scores and labels must have same length"
    n = len(raw_scores)

    a = 1.0  # Initialize near identity
    b = 0.0

    for _ in range(iterations):
        # Forward pass
        preds = [_sigmoid(a * x + b) for x in raw_scores]

        # Gradient
        grad_a = sum(
            (p - y) * x
            for p, y, x in zip(preds, labels, raw_scores)
        ) / n
        grad_b = sum(p - y for p, y in zip(preds, labels)) / n

        a -= learning_rate * grad_a
        b -= learning_rate * grad_b

    final_loss = _log_loss(
        [_sigmoid(a * x + b) for x in raw_scores], labels
    )
    logger.info("Platt scaling fit: a=%.4f, b=%.4f, log_loss=%.4f", a, b, final_loss)
    return {"a": a, "b": b, "log_loss": final_loss, "n_samples": n}


def save_model(params: dict, path: Path = _MODEL_PATH) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    with open(path, "w", encoding="utf-8") as f:
        json.dump(params, f, indent=2)
    logger.info("Calibration model saved to %s", path)


def load_model(path: Path = _MODEL_PATH) -> dict | None:
    if path.exists():
        with open(path, encoding="utf-8") as f:
            return json.load(f)
    return None


# ---------------------------------------------------------------------------
# ConfidenceCalibrator — used at inference time
# ---------------------------------------------------------------------------

class ConfidenceCalibrator:
    """
    Apply Platt scaling to calibrate LLM confidence scores.

    Usage:
        calibrator = ConfidenceCalibrator()
        raw_confidence = 0.85
        calibrated = calibrator.calibrate(raw_confidence)
    """

    def __init__(self) -> None:
        self._params = load_model()
        if self._params:
            logger.info(
                "Confidence calibrator loaded (a=%.3f, b=%.3f, n=%d samples)",
                self._params["a"], self._params["b"], self._params.get("n_samples", 0),
            )
        else:
            logger.debug("No calibration model found — using identity (pass-through)")

    @property
    def is_calibrated(self) -> bool:
        return self._params is not None

    def calibrate(self, raw_confidence: float) -> float:
        """
        Apply Platt scaling calibration.
        Returns raw_confidence unchanged if no calibration model is loaded.
        """
        if not self._params:
            return raw_confidence
        a = self._params["a"]
        b = self._params["b"]
        calibrated = _sigmoid(a * raw_confidence + b)
        return round(max(0.0, min(1.0, calibrated)), 3)

    def calibrate_dict(self, triage_dict: dict) -> dict:
        """Calibrate the 'confidence' field in a triage output dict."""
        if "confidence" in triage_dict:
            triage_dict["confidence"] = self.calibrate(float(triage_dict["confidence"]))
        return triage_dict


# Module-level singleton
_calibrator: ConfidenceCalibrator | None = None


def get_calibrator() -> ConfidenceCalibrator:
    global _calibrator
    if _calibrator is None:
        _calibrator = ConfidenceCalibrator()
    return _calibrator


# ---------------------------------------------------------------------------
# CLI entry point for fitting the calibration model
# ---------------------------------------------------------------------------

def _cli() -> None:
    logging.basicConfig(level=logging.INFO, format="%(levelname)s %(message)s")

    parser = argparse.ArgumentParser(description="Fit Platt scaling confidence calibration model")
    parser.add_argument(
        "--input",
        default="eval/calibration_data.json",
        help="Path to calibration data JSON (list of {score, correct} objects)",
    )
    parser.add_argument(
        "--output",
        default=str(_MODEL_PATH),
        help="Path to save the calibration model JSON",
    )
    args = parser.parse_args()

    data_path = Path(args.input)
    if not data_path.exists():
        # Generate sample calibration data from synthetic tickets if no real data
        logger.warning(
            "Calibration data not found at %s — generating synthetic calibration data", data_path
        )
        import random
        random.seed(42)
        # Simulate typical LLM calibration pattern: overconfident
        samples = []
        for _ in range(200):
            true_acc = random.uniform(0.3, 0.9)
            raw_score = min(1.0, true_acc + random.gauss(0.1, 0.15))  # LLM slightly overconfident
            is_correct = 1 if random.random() < true_acc else 0
            samples.append({"score": round(raw_score, 3), "correct": is_correct})
        data_path.parent.mkdir(parents=True, exist_ok=True)
        with open(data_path, "w") as f:
            json.dump(samples, f, indent=2)
        logger.info("Generated %d synthetic calibration samples", len(samples))

    with open(data_path, encoding="utf-8") as f:
        data = json.load(f)

    raw_scores = [float(d["score"]) for d in data]
    labels = [int(d["correct"]) for d in data]

    params = fit_platt_scaling(raw_scores, labels)
    save_model(params, Path(args.output))

    # Evaluate calibration quality
    preds_before = [max(1e-7, min(1 - 1e-7, x)) for x in raw_scores]
    preds_after = [_sigmoid(params["a"] * x + params["b"]) for x in raw_scores]
    loss_before = _log_loss(preds_before, labels)
    loss_after = _log_loss(preds_after, labels)
    print(f"\nCalibration results:")
    print(f"  Log-loss before calibration: {loss_before:.4f}")
    print(f"  Log-loss after calibration:  {loss_after:.4f}")
    print(f"  Improvement: {(loss_before - loss_after) / loss_before * 100:.1f}%")
    print(f"  Model: sigmoid({params['a']:.4f} * x + {params['b']:.4f})")
    print(f"  Saved to: {args.output}")


if __name__ == "__main__":
    _cli()
