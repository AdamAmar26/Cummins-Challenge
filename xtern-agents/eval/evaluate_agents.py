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


def run_pipeline(ticket: dict[str, Any], dry_run: bool = False) -> dict[str, Any]:
    """Run Knowledge + Triage agents for a single ticket."""
    fault_codes = extract_fault_codes(ticket.get("evidence", {}))
    knowledge_out = run_knowledge_agent(fault_codes)

    if dry_run:
        return {
            "ticket_id": ticket["ticket_id"],
            "scenario": ticket.get("scenario", "unknown"),
            "expected_risk": ticket.get("_meta", {}).get("expected_risk", "unknown"),
            "predicted_risk": "N/A (dry-run)",
            "confidence": None,
            "knowledge_matched": len(knowledge_out.matched_codes),
            "knowledge_highest_risk": knowledge_out.highest_implied_risk,
            "correct": None,
            "error": None,
            "elapsed_s": 0.0,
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
        expected = ticket.get("_meta", {}).get("expected_risk", "unknown")
        predicted = triage_out.risk_level
        correct = predicted == expected if expected != "unknown" else None

        return {
            "ticket_id": ticket["ticket_id"],
            "scenario": ticket.get("scenario", "unknown"),
            "expected_risk": expected,
            "predicted_risk": predicted,
            "confidence": triage_out.confidence,
            "knowledge_matched": len(knowledge_out.matched_codes),
            "knowledge_highest_risk": knowledge_out.highest_implied_risk,
            "correct": correct,
            "error": None,
            "elapsed_s": elapsed,
        }
    except LLMUnavailableError as e:
        return {
            "ticket_id": ticket["ticket_id"],
            "scenario": ticket.get("scenario", "unknown"),
            "expected_risk": ticket.get("_meta", {}).get("expected_risk", "unknown"),
            "predicted_risk": "ERROR",
            "confidence": None,
            "knowledge_matched": len(knowledge_out.matched_codes),
            "knowledge_highest_risk": knowledge_out.highest_implied_risk,
            "correct": False,
            "error": f"LLM_UNAVAILABLE: {e}",
            "elapsed_s": round(time.time() - t0, 2),
        }
    except Exception as e:
        return {
            "ticket_id": ticket["ticket_id"],
            "scenario": ticket.get("scenario", "unknown"),
            "expected_risk": ticket.get("_meta", {}).get("expected_risk", "unknown"),
            "predicted_risk": "ERROR",
            "confidence": None,
            "knowledge_matched": len(knowledge_out.matched_codes),
            "knowledge_highest_risk": knowledge_out.highest_implied_risk,
            "correct": False,
            "error": str(e),
            "elapsed_s": round(time.time() - t0, 2),
        }


# ---------------------------------------------------------------------------
# Metrics computation
# ---------------------------------------------------------------------------

def compute_metrics(results: list[dict]) -> dict[str, Any]:
    """Compute accuracy, precision, recall per risk level and overall."""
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
            "precision": precision,
            "recall": recall,
            "f1": f1,
            "support": support,
            "tp": tp,
            "fp": fp,
            "fn": fn,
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

    # Latency stats
    latencies = [r["elapsed_s"] for r in evaluable]
    avg_latency = round(sum(latencies) / len(latencies), 2) if latencies else 0.0
    p95_latency = round(sorted(latencies)[int(len(latencies) * 0.95)], 2) if latencies else 0.0

    # Error count
    errors = [r for r in results if r.get("error")]

    return {
        "overall_accuracy": overall_accuracy,
        "overall_accuracy_pct": f"{overall_accuracy * 100:.1f}%",
        "evaluated": len(evaluable),
        "correct": overall_correct,
        "errors": len(errors),
        "avg_confidence": avg_confidence,
        "avg_latency_s": avg_latency,
        "p95_latency_s": p95_latency,
        "per_risk_level": per_level,
        "per_scenario": scenario_accuracy,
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
    print(f"  Avg Latency:        {metrics['avg_latency_s']}s  |  p95: {metrics['p95_latency_s']}s")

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
    with open(output_path, "w", encoding="utf-8") as f:
        json.dump(
            {
                "evaluated_at": datetime.utcnow().isoformat() + "Z",
                "tickets_file": str(tickets_path),
                "total_tickets": total,
                "dry_run": args.dry_run,
                "metrics": metrics,
                "results": results,
            },
            f,
            indent=2,
        )
    print(f"\n  Full results saved to: {output_path}")


if __name__ == "__main__":
    main()
