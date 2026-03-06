"""
cost_agent.py — Parts & Cost Estimation Agent

Rule-based agent (no LLM required) that maps fault codes and suspected
root causes to likely replacement parts and provides cost/labor estimates.

This enables:
- Technicians to pre-order parts before the engine arrives
- Supervisors to approve costs before work starts
- Fleet managers to plan maintenance budgets

Data source: dataset/parts_catalog.json
"""
from __future__ import annotations

import json
import logging
import os
from pathlib import Path
from typing import Any, Optional

from pydantic import BaseModel

logger = logging.getLogger(__name__)

# ---------------------------------------------------------------------------
# Parts catalog loading
# ---------------------------------------------------------------------------

_CATALOG_PATH_CANDIDATES = [
    Path(__file__).parent.parent.parent.parent / "dataset" / "parts_catalog.json",
    Path(os.getenv("PARTS_CATALOG_PATH", "dataset/parts_catalog.json")),
]


def _load_catalog() -> dict[str, Any]:
    for path in _CATALOG_PATH_CANDIDATES:
        if path.exists():
            with open(path, encoding="utf-8") as f:
                return json.load(f)
    logger.warning("Parts catalog not found; cost estimation unavailable")
    return {}


_CATALOG: dict[str, Any] = _load_catalog()

# Build inverted index: fault_code → list of parts
_CODE_TO_PARTS: dict[str, list[dict]] = {}

if _CATALOG:
    labor_rate = _CATALOG.get("_meta", {}).get("labor_rate_per_hour", 125)
    for system, parts in _CATALOG.get("parts_by_system", {}).items():
        for part in parts:
            for code in part.get("applicable_codes", []):
                if code not in _CODE_TO_PARTS:
                    _CODE_TO_PARTS[code] = []
                _CODE_TO_PARTS[code].append({**part, "_system": system})
else:
    labor_rate = 125


# ---------------------------------------------------------------------------
# Output schema
# ---------------------------------------------------------------------------

class EstimatedPart(BaseModel):
    part_name: str
    part_numbers: list[str] = []
    unit_cost_usd: float
    quantity: int = 1
    labor_hours: float
    system: str
    notes: Optional[str] = None
    applicable_codes: list[str] = []


class CostEstimationOutput(BaseModel):
    fault_codes_analyzed: list[str] = []
    matched_parts: list[EstimatedPart] = []
    unmatched_codes: list[str] = []
    labor_hours_total: float = 0.0
    parts_cost_usd: float = 0.0
    labor_cost_usd: float = 0.0
    total_estimated_cost_usd: float = 0.0
    labor_rate_per_hour: float = 125.0
    confidence: str = "low"  # low | medium | high
    notes: list[str] = []
    catalog_available: bool = False


# ---------------------------------------------------------------------------
# Agent
# ---------------------------------------------------------------------------

def run_cost_agent(
    fault_codes: list[str],
    suspected_root_causes: Optional[list[str]] = None,
    risk_level: str = "medium",
) -> CostEstimationOutput:
    """
    Estimate repair parts and costs based on fault codes.

    Args:
        fault_codes: List of active fault codes
        suspected_root_causes: Optional root cause descriptions from triage agent
        risk_level: Triage risk level (affects confidence)

    Returns:
        CostEstimationOutput with parts list and cost breakdown
    """
    if not _CATALOG:
        return CostEstimationOutput(catalog_available=False)

    seen_part_names: set[str] = set()
    parts: list[EstimatedPart] = []

    matched_code_set: set[str] = set()
    for code in fault_codes:
        code_str = str(code).strip()
        catalog_parts = _CODE_TO_PARTS.get(code_str, [])
        if catalog_parts:
            matched_code_set.add(code_str)
        for part in catalog_parts:
            name = part["part_name"]
            if name in seen_part_names:
                continue
            seen_part_names.add(name)
            parts.append(EstimatedPart(
                part_name=name,
                part_numbers=part.get("part_numbers", []),
                unit_cost_usd=round(part.get("unit_cost_usd", 0), 2),
                quantity=1,
                labor_hours=part.get("labor_hours", 0),
                system=part.get("_system", "unknown"),
                notes=part.get("notes"),
                applicable_codes=part.get("applicable_codes", []),
            ))

    unmatched = [str(c) for c in fault_codes if str(c).strip() not in matched_code_set]

    if not parts:
        return CostEstimationOutput(
            fault_codes_analyzed=fault_codes,
            unmatched_codes=unmatched,
            catalog_available=True,
            confidence="low",
            notes=["No catalog entries found for the provided fault codes. Consult dealer for pricing."],
        )

    # Sort by unit cost descending (most expensive first)
    parts.sort(key=lambda p: p.unit_cost_usd, reverse=True)

    # For high-risk, cap list at 6 most critical parts
    if risk_level == "high" and len(parts) > 6:
        parts = parts[:6]

    total_labor_hours = round(sum(p.labor_hours for p in parts), 1)
    total_parts_cost = round(sum(p.unit_cost_usd * p.quantity for p in parts), 2)
    total_labor_cost = round(total_labor_hours * labor_rate, 2)
    total_cost = round(total_parts_cost + total_labor_cost, 2)

    # Confidence based on match rate
    match_rate = len(matched_code_set) / max(len(fault_codes), 1)
    if match_rate >= 0.8 and risk_level in ("high", "medium"):
        confidence = "high"
    elif match_rate >= 0.5:
        confidence = "medium"
    else:
        confidence = "low"

    cost_notes = [
        "Estimates based on typical list prices. Actual costs may vary by region and dealer.",
        "Always obtain a formal quote from a certified Cummins dealer before ordering.",
    ]
    if unmatched:
        cost_notes.append(f"Fault codes without catalog match: {', '.join(unmatched)}")

    return CostEstimationOutput(
        fault_codes_analyzed=list(fault_codes),
        matched_parts=parts,
        unmatched_codes=unmatched,
        labor_hours_total=total_labor_hours,
        parts_cost_usd=total_parts_cost,
        labor_cost_usd=total_labor_cost,
        total_estimated_cost_usd=total_cost,
        labor_rate_per_hour=float(labor_rate),
        confidence=confidence,
        notes=cost_notes,
        catalog_available=True,
    )


def format_cost_context_block(output: CostEstimationOutput) -> str:
    """Format cost estimation as a compact context block for prompt injection."""
    if not output.catalog_available or not output.matched_parts:
        return ""

    lines = ["\nPARTS & COST ESTIMATE (informational):"]
    for p in output.matched_parts[:4]:  # Top 4 most expensive
        lines.append(
            f"  • {p.part_name} ({p.system}): "
            f"${p.unit_cost_usd:.0f} parts + {p.labor_hours}h labor"
        )
    lines.append(
        f"  Total estimate: ${output.total_estimated_cost_usd:.0f} "
        f"({output.labor_hours_total}h labor @ ${output.labor_rate_per_hour:.0f}/hr, confidence: {output.confidence})"
    )
    return "\n".join(lines)
