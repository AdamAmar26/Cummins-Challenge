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
    labor_cost_usd: float
    total_cost_usd: float
    system: str
    notes: Optional[str] = None
    applicable_fault_codes: list[str] = []


class CostEstimationOutput(BaseModel):
    fault_codes_analyzed: list[str] = []
    estimated_parts: list[EstimatedPart] = []
    estimated_labor_hours: float = 0.0
    estimated_parts_cost_usd: float = 0.0
    estimated_labor_cost_usd: float = 0.0
    estimated_total_usd: float = 0.0
    confidence: str = "low"  # low | medium | high
    disclaimer: str = (
        "Cost estimates are approximate and based on typical list prices. "
        "Actual costs depend on specific failure mode, vehicle age, regional dealer pricing, "
        "and whether additional damage is discovered during repair. "
        "Always get a formal quote from a certified Cummins dealer."
    )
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

    for code in fault_codes:
        code = str(code).strip()
        matched_parts = _CODE_TO_PARTS.get(code, [])
        for part in matched_parts:
            name = part["part_name"]
            if name in seen_part_names:
                continue
            seen_part_names.add(name)

            labor_cost = round(part.get("labor_hours", 0) * labor_rate, 2)
            parts_cost = round(part.get("unit_cost_usd", 0), 2)
            total = round(parts_cost + labor_cost, 2)

            parts.append(EstimatedPart(
                part_name=name,
                part_numbers=part.get("part_numbers", []),
                unit_cost_usd=parts_cost,
                quantity=1,
                labor_hours=part.get("labor_hours", 0),
                labor_cost_usd=labor_cost,
                total_cost_usd=total,
                system=part.get("_system", "unknown"),
                notes=part.get("notes"),
                applicable_fault_codes=part.get("applicable_codes", []),
            ))

    if not parts:
        return CostEstimationOutput(
            fault_codes_analyzed=fault_codes,
            catalog_available=True,
            confidence="low",
        )

    # Sort by total cost descending (most expensive first)
    parts.sort(key=lambda p: p.total_cost_usd, reverse=True)

    # For high-risk codes, only show parts most directly applicable
    if risk_level == "high" and len(parts) > 6:
        parts = parts[:6]

    total_labor_hours = sum(p.labor_hours for p in parts)
    total_parts_cost = sum(p.unit_cost_usd for p in parts)
    total_labor_cost = sum(p.labor_cost_usd for p in parts)
    total_cost = round(total_parts_cost + total_labor_cost, 2)

    # Confidence based on evidence quality
    if len(fault_codes) >= 2 and risk_level == "high":
        confidence = "medium"
    elif len(fault_codes) == 1:
        confidence = "medium"
    else:
        confidence = "low"

    return CostEstimationOutput(
        fault_codes_analyzed=fault_codes,
        estimated_parts=parts,
        estimated_labor_hours=round(total_labor_hours, 1),
        estimated_parts_cost_usd=round(total_parts_cost, 2),
        estimated_labor_cost_usd=round(total_labor_cost, 2),
        estimated_total_usd=total_cost,
        confidence=confidence,
        catalog_available=True,
    )


def format_cost_context_block(output: CostEstimationOutput) -> str:
    """Format cost estimation as a compact context block for prompt injection."""
    if not output.catalog_available or not output.estimated_parts:
        return ""

    lines = ["\nPARTS & COST ESTIMATE (informational):"]
    for p in output.estimated_parts[:4]:  # Top 4 most expensive
        lines.append(
            f"  • {p.part_name} ({p.system}): "
            f"${p.unit_cost_usd:.0f} parts + {p.labor_hours}h labor = ${p.total_cost_usd:.0f}"
        )
    lines.append(
        f"  Total estimate range: ${output.estimated_total_usd:.0f} "
        f"({output.estimated_labor_hours}h labor, confidence: {output.confidence})"
    )
    return "\n".join(lines)
