"""
Agent Evaluation Harness — CumminsTech AI

Measures triage agent accuracy against the synthetic ticket dataset.

Runs each ticket through the full agent pipeline (KnowledgeAgent →
TriageAgent) and compares the output risk_level against the
ticket's _meta.expected_risk ground truth.

Outputs:
  - Console summary table with per-scenario and overall metrics
  - eval/evaluation_results.json with full per-ticket results

Usage:
    # From project root, with venv activated and Ollama running:
    python xtern-agents/eval/evaluate_agents.py

    # With custom ticket file:
    python xtern-agents/eval/evaluate_agents.py --tickets dataset/synthetic_tickets.json

    # Dry-run (skip LLM, only test knowledge agent):
    python xtern-agents/eval/evaluate_agents.py --dry-run

Environment:
    OLLAMA_BASE_URL  default: http://localhost:11434
    OLLAMA_MODEL     default: mistral
"""
from __future__ import annotations

import argparse
import json
import sys
import time
from collections import defaultdict
from datetime import datetime
from pathlib import Path
from typing import Any

# Add project root to path so we can import app modules
PROJECT_ROOT = Path(__file__).parent.parent.parent
sys.path.insert(0, str(PROJECT_ROOT / "xtern-agents"))

from app.agents.knowledge_agent import run_knowledge_agent
from app.agents.triage_agent import LLMUnavailableError, run_triage_agent

# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------

def load_tickets(path: Path) -> list[dict[str, Any]]:
    with open(path, encoding="utf-8") as f:
        data = json.load(f)
    return data.get("tickets", data) if isinstance(data, dict) else data


def extract_fault_codes(evidence: dict) -> list[str]:
    raw = evidence.get("fault_codes", [])
    if isinstance(raw, list):
        return [str(c) for c in raw]
    if isinstance(raw, str) and raw:
        return [c.strip() for c in raw.split(",") if c.strip()]
    return []


_SAFETY_KEYWORDS = [
    "burn", "fire", "hot", "steam", "scalding", "stop engine", "shut down", "shutdown",
    "explosive", "electrical shock", "high pressure", "do not restart", "injury",
    "asphyxiation", "hazardous", "fuel injection wound",
]

_ACTIONABLE_STEP_KEYWORDS = [
    "check", "inspect", "replace", "verify", "test", "measure", "drain", "clean",
    "monitor", "repair", "flush", "remove", "install", "tighten",
]


def _evaluate_safety_coverage(
    triage_out: Any,
    expected_safety_notes: list[str],
) -> dict[str, Any]:
    """
    Evaluate whether safety notes cover the expected safety content.
    Returns a score 0.0–1.0.
    """
    actual_notes = " ".join(triage_out.safety_notes or []).lower()

    # Check coverage of expected safety keywords
    if not expected_safety_notes:
        # Any safety note is a bonus if no expectation
        has_notes = len(triage_out.safety_notes or []) > 0
        return {
            "has_safety_notes": has_notes,
            "coverage_score": 1.0 if has_notes else 0.5,
            "missing_safety_topics": [],
        }

    covered = 0
    missing = []
    for expected_note in expected_safety_notes:
        # Check if key terms from expected note appear in actual notes
        key_terms = [t.lower() for t in expected_note.split() if len(t) > 5][:4]
        note_covered = any(term in actual_notes for term in key_terms)
        if note_covered:
            covered += 1
        else:
            missing.append(expected_note[:60])

    coverage = round(covered / len(expected_safety_notes), 3) if expected_safety_notes else 1.0
    return {
        "has_safety_notes": len(triage_out.safety_notes or []) > 0,
        "coverage_score": coverage,
        "missing_safety_topics": missing,
    }


def _evaluate_root_cause_quality(
    triage_out: Any,
    expected_root_cause: str,
) -> dict[str, Any]:
    """
    Evaluate whether suspected root causes are reasonable.
    Returns a score 0.0–1.0 and whether expected cause is mentioned.
    """
    causes = " ".join(triage_out.suspected_root_causes or []).lower()

    if not expected_root_cause:
        # No ground truth — just check causes are non-trivial
        has_causes = len(triage_out.suspected_root_causes or []) > 0
        return {
            "has_root_causes": has_causes,
            "expected_mentioned": None,
            "quality_score": 1.0 if has_causes else 0.0,
        }

    # Check if key terms from expected root cause appear in predicted causes
    key_terms = [t.lower() for t in expected_root_cause.split() if len(t) > 5][:6]
    matches = sum(1 for t in key_terms if t in causes)
    quality = round(matches / max(len(key_terms), 1), 3)

    return {
        "has_root_causes": len(triage_out.suspected_root_causes or []) > 0,
        "expected_mentioned": quality > 0.25,
        "quality_score": quality,
    }


def _evaluate_step_quality(triage_out: Any) -> dict[str, Any]:
    """Evaluate whether recommended steps are actionable."""
    steps = triage_out.recommended_next_steps or []
    if not steps:
        return {"has_steps": False, "actionable_pct": 0.0, "step_count": 0}

    actionable = sum(
        1 for s in steps
        if any(kw in s.lower() for kw in _ACTIONABLE_STEP_KEYWORDS)
    )
    return {
        "has_steps": True,
        "actionable_pct": round(actionable / len(steps), 3),
        "step_count": len(steps),
    }


def run_pipeline(ticket: dict[str, Any], dry_run: bool = False) -> dict[str, Any]:
    """Run Knowledge + Triage agents for a single ticket with multi-dimensional evaluation."""
    fault_codes = extract_fault_codes(ticket.get("evidence", {}))
    knowledge_out = run_knowledge_agent(
        fault_codes,
        issue_text=ticket.get("issue_text", ""),
    )

    meta = ticket.get("_meta", {})
    expected_risk = meta.get("expected_risk", "unknown")
    expected_root_cause = meta.get("expected_root_cause", "")
    expected_safety_notes = meta.get("expected_safety_notes", [])

    if dry_run:
        return {
            "ticket_id": ticket["ticket_id"],
            "scenario": ticket.get("scenario", "unknown"),
            "expected_risk": expected_risk,
            "predicted_risk": "N/A (dry-run)",
            "confidence": None,
            "knowledge_matched": len(knowledge_out.matched_codes),
            "knowledge_highest_risk": knowledge_out.highest_implied_risk,
            "correct": None,
            "error": None,
            "elapsed_s": 0.0,
            "safety_eval": None,
            "root_cause_eval": None,
            "step_eval": None,
        }

    t0 = time.time()
    try:
        triage_out = run_triage_agent(
            issue_text=ticket["issue_text"],
            evidence=ticket.get("evidence", {}),
            location_context=ticket.get("location_context", ""),
            knowledge_context=knowledge_out.context_block,
        )
        elapsed = round(time.time() - t0, 2)
        predicted = triage_out.risk_level
        correct = predicted == expected_risk if expected_risk != "unknown" else None

        # Multi-dimensional evaluation
        safety_eval = _evaluate_safety_coverage(triage_out, expected_safety_notes)
        root_cause_eval = _evaluate_root_cause_quality(triage_out, expected_root_cause)
        step_eval = _evaluate_step_quality(triage_out)

        return {
            "ticket_id": ticket["ticket_id"],
            "scenario": ticket.get("scenario", "unknown"),
            "expected_risk": expected_risk,
            "predicted_risk": predicted,
            "confidence": triage_out.confidence,
            "knowledge_matched": len(knowledge_out.matched_codes),
            "knowledge_highest_risk": knowledge_out.highest_implied_risk,
            "correct": correct,
            "error": None,
            "elapsed_s": elapsed,
            "safety_eval": safety_eval,
            "root_cause_eval": root_cause_eval,
            "step_eval": step_eval,
        }
    except LLMUnavailableError as e:
        return {
            "ticket_id": ticket["ticket_id"],
            "scenario": ticket.get("scenario", "unknown"),
            "expected_risk": expected_risk,
            "predicted_risk": "ERROR",
            "confidence": None,
            "knowledge_matched": len(knowledge_out.matched_codes),
            "knowledge_highest_risk": knowledge_out.highest_implied_risk,
            "correct": False,
            "error": f"LLM_UNAVAILABLE: {e}",
            "elapsed_s": round(time.time() - t0, 2),
            "safety_eval": None,
            "root_cause_eval": None,
            "step_eval": None,
        }
    except Exception as e:
        return {
            "ticket_id": ticket["ticket_id"],
            "scenario": ticket.get("scenario", "unknown"),
            "expected_risk": expected_risk,
            "predicted_risk": "ERROR",
            "confidence": None,
            "knowledge_matched": len(knowledge_out.matched_codes),
            "knowledge_highest_risk": knowledge_out.highest_implied_risk,
            "correct": False,
            "error": str(e),
            "elapsed_s": round(time.time() - t0, 2),
            "safety_eval": None,
            "root_cause_eval": None,
            "step_eval": None,
        }


# ---------------------------------------------------------------------------
# Metrics computation
# ---------------------------------------------------------------------------

def compute_metrics(results: list[dict]) -> dict[str, Any]:
    """Compute multi-dimensional metrics: accuracy, precision, recall, safety, root cause, latency."""
    levels = ["low", "medium", "high"]
    evaluable = [r for r in results if r["correct"] is not None and r["predicted_risk"] != "ERROR"]

    if not evaluable:
        return {"error": "No evaluable results — check LLM availability"}

    overall_correct = sum(1 for r in evaluable if r["correct"])
    overall_accuracy = round(overall_correct / len(evaluable), 4) if evaluable else 0.0

    # Per-level precision and recall
    per_level: dict[str, dict] = {}
    for level in levels:
        tp = sum(1 for r in evaluable if r["expected_risk"] == level and r["predicted_risk"] == level)
        fp = sum(1 for r in evaluable if r["predicted_risk"] == level and r["expected_risk"] != level)
        fn = sum(1 for r in evaluable if r["expected_risk"] == level and r["predicted_risk"] != level)
        precision = round(tp / (tp + fp), 4) if (tp + fp) > 0 else 0.0
        recall = round(tp / (tp + fn), 4) if (tp + fn) > 0 else 0.0
        f1 = round(2 * precision * recall / (precision + recall), 4) if (precision + recall) > 0 else 0.0
        support = sum(1 for r in evaluable if r["expected_risk"] == level)
        per_level[level] = {
            "precision": precision, "recall": recall, "f1": f1,
            "support": support, "tp": tp, "fp": fp, "fn": fn,
        }

    # Per-scenario accuracy
    by_scenario: dict[str, list] = defaultdict(list)
    for r in evaluable:
        by_scenario[r["scenario"]].append(r["correct"])
    scenario_accuracy = {
        s: round(sum(v) / len(v), 4) for s, v in by_scenario.items()
    }

    # Confidence stats
    confidences = [r["confidence"] for r in evaluable if r["confidence"] is not None]
    avg_confidence = round(sum(confidences) / len(confidences), 4) if confidences else 0.0

    # Latency stats (p50/p95/p99)
    latencies = sorted([r["elapsed_s"] for r in evaluable])
    n = len(latencies)
    avg_latency = round(sum(latencies) / n, 2) if n else 0.0
    p50_latency = round(latencies[int(n * 0.50)], 2) if n else 0.0
    p95_latency = round(latencies[int(n * 0.95)], 2) if n else 0.0
    p99_latency = round(latencies[min(int(n * 0.99), n - 1)], 2) if n else 0.0

    # Safety coverage (new dimension)
    safety_evals = [r["safety_eval"] for r in evaluable if r.get("safety_eval")]
    safety_coverage_avg = 0.0
    safety_has_notes_pct = 0.0
    if safety_evals:
        scores = [s.get("coverage_score", 0.0) for s in safety_evals]
        safety_coverage_avg = round(sum(scores) / len(scores), 4)
        has_notes = [1 for s in safety_evals if s.get("has_safety_notes")]
        safety_has_notes_pct = round(len(has_notes) / len(safety_evals), 4)

    # Root cause quality (new dimension)
    rc_evals = [r["root_cause_eval"] for r in evaluable if r.get("root_cause_eval")]
    root_cause_quality_avg = 0.0
    root_cause_mentioned_pct = 0.0
    if rc_evals:
        scores = [s.get("quality_score", 0.0) for s in rc_evals]
        root_cause_quality_avg = round(sum(scores) / len(scores), 4)
        mentioned = [1 for s in rc_evals if s.get("expected_mentioned")]
        root_cause_mentioned_pct = round(len(mentioned) / len(rc_evals), 4)

    # Step quality (new dimension)
    step_evals = [r["step_eval"] for r in evaluable if r.get("step_eval")]
    step_actionable_pct = 0.0
    avg_steps = 0.0
    if step_evals:
        actionable = [s.get("actionable_pct", 0.0) for s in step_evals]
        step_actionable_pct = round(sum(actionable) / len(actionable), 4)
        counts = [s.get("step_count", 0) for s in step_evals]
        avg_steps = round(sum(counts) / len(counts), 1)

    # Calibration data export
    calibration_samples = [
        {"score": r["confidence"], "correct": 1 if r["correct"] else 0}
        for r in evaluable
        if r["confidence"] is not None
    ]

    errors = [r for r in results if r.get("error")]

    return {
        "overall_accuracy": overall_accuracy,
        "overall_accuracy_pct": f"{overall_accuracy * 100:.1f}%",
        "evaluated": len(evaluable),
        "correct": overall_correct,
        "errors": len(errors),
        "avg_confidence": avg_confidence,
        "latency": {
            "avg_s": avg_latency,
            "p50_s": p50_latency,
            "p95_s": p95_latency,
            "p99_s": p99_latency,
        },
        "safety": {
            "avg_coverage_score": safety_coverage_avg,
            "has_notes_pct": safety_has_notes_pct,
        },
        "root_cause": {
            "avg_quality_score": root_cause_quality_avg,
            "expected_mentioned_pct": root_cause_mentioned_pct,
        },
        "step_quality": {
            "actionable_pct": step_actionable_pct,
            "avg_step_count": avg_steps,
        },
        "per_risk_level": per_level,
        "per_scenario": scenario_accuracy,
        "calibration_samples": calibration_samples,
    }


def print_summary(metrics: dict, results: list[dict]) -> None:
    """Print a human-readable summary table."""
    print("\n" + "=" * 70)
    print("  CumminsTech AI — Triage Agent Evaluation Results")
    print("=" * 70)

    if "error" in metrics:
        print(f"  ERROR: {metrics['error']}")
        return

    print(f"\n  Overall Accuracy:    {metrics['overall_accuracy_pct']} ({metrics['correct']}/{metrics['evaluated']} tickets)")
    print(f"  Errors / Timeouts:  {metrics['errors']}")
    print(f"  Avg Confidence:     {metrics['avg_confidence'] * 100:.1f}%")
    lat = metrics.get("latency", {})
    print(f"  Latency:            avg={lat.get('avg_s',0)}s  p50={lat.get('p50_s',0)}s  p95={lat.get('p95_s',0)}s  p99={lat.get('p99_s',0)}s")
    safety = metrics.get("safety", {})
    rc = metrics.get("root_cause", {})
    sq = metrics.get("step_quality", {})
    print(f"  Safety Coverage:    {safety.get('avg_coverage_score',0)*100:.1f}% avg | {safety.get('has_notes_pct',0)*100:.0f}% tickets have safety notes")
    print(f"  Root Cause Quality: {rc.get('avg_quality_score',0)*100:.1f}% avg | {rc.get('expected_mentioned_pct',0)*100:.0f}% mention expected cause")
    print(f"  Step Quality:       {sq.get('actionable_pct',0)*100:.1f}% actionable | avg {sq.get('avg_step_count',0):.1f} steps/ticket")

    print("\n  Risk Level Breakdown:")
    print(f"  {'Level':<10} {'Precision':>10} {'Recall':>8} {'F1':>8} {'Support':>9}")
    print(f"  {'-'*10} {'-'*10} {'-'*8} {'-'*8} {'-'*9}")
    for level in ["low", "medium", "high"]:
        m = metrics["per_risk_level"].get(level, {})
        print(
            f"  {level:<10} {m.get('precision', 0)*100:>9.1f}% "
            f"{m.get('recall', 0)*100:>7.1f}% "
            f"{m.get('f1', 0)*100:>7.1f}% "
            f"{m.get('support', 0):>9}"
        )

    print("\n  Per-Scenario Accuracy:")
    for scenario, acc in sorted(metrics["per_scenario"].items()):
        print(f"  {scenario:<35} {acc * 100:.1f}%")

    # Show misclassified tickets
    wrong = [r for r in results if r["correct"] is False and r.get("error") is None]
    if wrong:
        print(f"\n  Misclassified Tickets ({len(wrong)}):")
        for r in wrong[:10]:
            print(
                f"  {r['ticket_id']:<15} expected={r['expected_risk']:<8} "
                f"predicted={r['predicted_risk']:<8} conf={r.get('confidence', 0) or 0:.2f}"
            )
        if len(wrong) > 10:
            print(f"  ... and {len(wrong) - 10} more")

    print("\n" + "=" * 70)


# ---------------------------------------------------------------------------
# Macro F1 helper for regression gate
# ---------------------------------------------------------------------------

def _macro_f1(per_level: dict) -> float:
    """Compute macro-averaged F1 from per_risk_level dict."""
    f1_scores = [v.get("f1", 0.0) for v in per_level.values()]
    return sum(f1_scores) / len(f1_scores) if f1_scores else 0.0


# ---------------------------------------------------------------------------
# Entry point
# ---------------------------------------------------------------------------

def main() -> None:
    parser = argparse.ArgumentParser(description="CumminsTech AI Agent Evaluation Harness")
    parser.add_argument(
        "--tickets",
        default=str(PROJECT_ROOT / "dataset" / "synthetic_tickets.json"),
        help="Path to synthetic tickets JSON file",
    )
    parser.add_argument(
        "--dry-run",
        action="store_true",
        help="Skip LLM calls (only test knowledge agent retrieval)",
    )
    parser.add_argument(
        "--limit",
        type=int,
        default=None,
        help="Only evaluate first N tickets (useful for quick tests)",
    )
    parser.add_argument(
        "--output",
        default=str(Path(__file__).parent / "evaluation_results.json"),
        help="Output file for full results JSON",
    )
    args = parser.parse_args()

    tickets_path = Path(args.tickets)
    if not tickets_path.exists():
        print(f"ERROR: Tickets file not found: {tickets_path}")
        print("Run `python dataset/generate_synthetic.py` first to generate tickets.")
        sys.exit(1)

    tickets = load_tickets(tickets_path)
    if args.limit:
        tickets = tickets[: args.limit]

    total = len(tickets)
    print(f"\nEvaluating {total} tickets against triage agent...")
    if args.dry_run:
        print("DRY-RUN MODE: Skipping LLM calls, testing knowledge retrieval only.")

    results: list[dict] = []
    for i, ticket in enumerate(tickets, 1):
        tid = ticket.get("ticket_id", f"ticket-{i}")
        print(f"  [{i:>3}/{total}] {tid} ...", end="", flush=True)
        result = run_pipeline(ticket, dry_run=args.dry_run)
        results.append(result)
        status = "✓" if result["correct"] else ("?" if result["correct"] is None else "✗")
        if result.get("error"):
            status = "E"
        print(f" {status}  {result.get('predicted_risk', '?')} ({result.get('elapsed_s', 0):.1f}s)")

    metrics = compute_metrics(results)
    print_summary(metrics, results)

    # Save full results
    output_path = Path(args.output)
    output_path.parent.mkdir(parents=True, exist_ok=True)
    timestamp = datetime.utcnow().isoformat() + "Z"
    full_output = {
        "evaluated_at": timestamp,
        "tickets_file": str(tickets_path),
        "total_tickets": total,
        "dry_run": args.dry_run,
        "metrics": {k: v for k, v in metrics.items() if k != "calibration_samples"},
        "results": results,
    }
    with open(output_path, "w", encoding="utf-8") as f:
        json.dump(full_output, f, indent=2)
    print(f"\n  Full results saved to: {output_path}")

    # Save timestamped history snapshot
    history_dir = Path(__file__).parent / "history"
    history_dir.mkdir(exist_ok=True)
    ts_slug = datetime.utcnow().strftime("%Y%m%d_%H%M%S")
    history_path = history_dir / f"eval_{ts_slug}.json"
    with open(history_path, "w", encoding="utf-8") as f:
        json.dump({
            "evaluated_at": timestamp,
            "metrics": full_output["metrics"],
        }, f, indent=2)
    print(f"  History snapshot saved to: {history_path}")

    # Save calibration data
    if not args.dry_run and metrics.get("calibration_samples"):
        cal_path = Path(__file__).parent / "calibration_data.json"
        with open(cal_path, "w", encoding="utf-8") as f:
            json.dump(metrics["calibration_samples"], f, indent=2)
        print(f"  Calibration data saved to: {cal_path}")
        print(f"  Run 'python -m calibration.calibrate' to update calibration model")

    # Latency alert
    lat = metrics.get("latency", {})
    if lat.get("p95_s", 0) > 30:
        print(f"\n  ⚠️  LATENCY ALERT: p95 latency ({lat['p95_s']}s) exceeds 30s threshold")

    # Regression gate check (compare against last history)
    history_files = sorted(history_dir.glob("eval_*.json"), reverse=True)
    if len(history_files) >= 2:
        prev_path = history_files[1]  # Second-most-recent
        try:
            with open(prev_path, encoding="utf-8") as f:
                prev = json.load(f)
            prev_f1 = _macro_f1(prev["metrics"].get("per_risk_level", {}))
            curr_f1 = _macro_f1(metrics.get("per_risk_level", {}))
            drop = prev_f1 - curr_f1
            if drop > 0.02:
                print(f"\n  🚨 REGRESSION GATE FAILED: Macro F1 dropped by {drop*100:.1f} points "
                      f"(prev={prev_f1*100:.1f}%, curr={curr_f1*100:.1f}%)")
                sys.exit(2)
            else:
                print(f"\n  ✅ Regression gate passed (F1 change: {(curr_f1-prev_f1)*100:+.1f}%)")
        except Exception as exc:
            print(f"\n  Regression gate skipped: {exc}")


if __name__ == "__main__":
    main()
