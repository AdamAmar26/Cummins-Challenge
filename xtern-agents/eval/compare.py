"""
compare.py — Evaluation Run Comparison Tool

Diffs two evaluation runs to show metric improvements/regressions.

Usage:
    python eval/compare.py --a eval/history/eval_20260301_120000.json \
                           --b eval/history/eval_20260305_140000.json

    # Compare latest two runs automatically:
    python eval/compare.py --latest
"""
from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path


_EVAL_DIR = Path(__file__).parent


def load_history(path: Path) -> dict:
    with open(path, encoding="utf-8") as f:
        return json.load(f)


def _pct(v: float) -> str:
    return f"{v * 100:.1f}%"


def _delta(a: float, b: float, higher_is_better: bool = True) -> str:
    diff = b - a
    symbol = "▲" if diff > 0 else ("▼" if diff < 0 else "→")
    if not higher_is_better:
        symbol = "▲" if diff < 0 else ("▼" if diff > 0 else "→")
    return f"{symbol} {abs(diff) * 100:.1f}%"


def compare(a: dict, b: dict) -> None:
    a_m = a["metrics"]
    b_m = b["metrics"]

    print("\n" + "=" * 72)
    print("  CumminsTech AI — Evaluation Comparison")
    print(f"  A: {a.get('evaluated_at', '?')}")
    print(f"  B: {b.get('evaluated_at', '?')}")
    print("=" * 72)

    # Overall accuracy
    a_acc = a_m.get("overall_accuracy", 0)
    b_acc = b_m.get("overall_accuracy", 0)
    print(f"\n  Overall Accuracy:    {_pct(a_acc)} → {_pct(b_acc)}  {_delta(a_acc, b_acc)}")

    # Confidence
    a_conf = a_m.get("avg_confidence", 0)
    b_conf = b_m.get("avg_confidence", 0)
    print(f"  Avg Confidence:      {_pct(a_conf)} → {_pct(b_conf)}  {_delta(a_conf, b_conf)}")

    # Latency
    a_lat = a_m.get("latency", {})
    b_lat = b_m.get("latency", {})
    a_p95 = a_lat.get("p95_s", 0)
    b_p95 = b_lat.get("p95_s", 0)
    lat_symbol = "▼ improved" if b_p95 < a_p95 else ("▲ regressed" if b_p95 > a_p95 else "→ same")
    print(f"  Latency p95:         {a_p95}s → {b_p95}s  ({lat_symbol})")

    # Safety coverage
    a_saf = a_m.get("safety", {}).get("avg_coverage_score", 0)
    b_saf = b_m.get("safety", {}).get("avg_coverage_score", 0)
    print(f"  Safety Coverage:     {_pct(a_saf)} → {_pct(b_saf)}  {_delta(a_saf, b_saf)}")

    # Root cause quality
    a_rc = a_m.get("root_cause", {}).get("avg_quality_score", 0)
    b_rc = b_m.get("root_cause", {}).get("avg_quality_score", 0)
    print(f"  Root Cause Quality:  {_pct(a_rc)} → {_pct(b_rc)}  {_delta(a_rc, b_rc)}")

    # Step quality
    a_sq = a_m.get("step_quality", {}).get("actionable_pct", 0)
    b_sq = b_m.get("step_quality", {}).get("actionable_pct", 0)
    print(f"  Step Actionability:  {_pct(a_sq)} → {_pct(b_sq)}  {_delta(a_sq, b_sq)}")

    # Per-risk F1
    print("\n  Per-Risk-Level F1:")
    print(f"  {'Level':<10} {'A F1':>10} {'B F1':>10} {'Delta':>12}")
    print(f"  {'-'*10} {'-'*10} {'-'*10} {'-'*12}")
    for level in ["low", "medium", "high"]:
        a_f1 = a_m.get("per_risk_level", {}).get(level, {}).get("f1", 0)
        b_f1 = b_m.get("per_risk_level", {}).get(level, {}).get("f1", 0)
        print(
            f"  {level:<10} {_pct(a_f1):>10} {_pct(b_f1):>10} {_delta(a_f1, b_f1):>12}"
        )

    # Macro F1 comparison
    def macro_f1(m: dict) -> float:
        scores = [v.get("f1", 0) for v in m.get("per_risk_level", {}).values()]
        return sum(scores) / len(scores) if scores else 0.0

    a_macro = macro_f1(a_m)
    b_macro = macro_f1(b_m)
    drop = a_macro - b_macro
    print(f"\n  Macro F1:            {_pct(a_macro)} → {_pct(b_macro)}  {_delta(a_macro, b_macro)}")

    if drop > 0.02:
        print(f"\n  🚨 REGRESSION: Macro F1 dropped by {drop * 100:.1f} points (>2.0% threshold)")
    elif b_macro > a_macro:
        print(f"\n  ✅ IMPROVEMENT: Macro F1 improved by {(b_macro - a_macro) * 100:.1f} points")
    else:
        print(f"\n  → No significant change in macro F1")

    print("\n" + "=" * 72)


def main() -> None:
    parser = argparse.ArgumentParser(description="Compare two evaluation runs")
    parser.add_argument("--a", help="Path to baseline evaluation JSON")
    parser.add_argument("--b", help="Path to comparison evaluation JSON")
    parser.add_argument(
        "--latest",
        action="store_true",
        help="Compare the two most recent evaluation runs in eval/history/",
    )
    args = parser.parse_args()

    if args.latest:
        history_dir = _EVAL_DIR / "history"
        files = sorted(history_dir.glob("eval_*.json"), reverse=True)
        if len(files) < 2:
            print("Need at least 2 evaluation runs to compare.")
            sys.exit(1)
        path_a, path_b = files[1], files[0]
    elif args.a and args.b:
        path_a, path_b = Path(args.a), Path(args.b)
    else:
        parser.print_help()
        sys.exit(1)

    a_data = load_history(path_a)
    b_data = load_history(path_b)
    compare(a_data, b_data)


if __name__ == "__main__":
    main()
