"""
Fault Code Knowledge Agent — RAG-style retrieval from the fault code database.

This agent performs Retrieval-Augmented Generation (RAG) by:
1. Accepting a list of fault codes extracted from evidence
2. Looking up each code in the pre-loaded fault_codes.json knowledge base
3. Optionally running semantic search (ChromaDB / keyword fallback) on the
   issue text to retrieve relevant knowledge-base documents
4. Returning structured, enriched context for each matched code

This context is then injected into the Triage Agent prompt, replacing the
static in-prompt reference table with dynamic, evidence-specific retrieval.

Architecture note: This is Agent #1 in the pipeline (Knowledge → Evidence →
Triage → Escalation), demonstrating a retrieval preprocessing step before
LLM inference — a foundational RAG pattern.
"""
from __future__ import annotations

import json
import logging
import os
from pathlib import Path
from typing import Any

from app.schemas.agent_outputs import KnowledgeAgentOutput, RetrievedFaultCode

logger = logging.getLogger(__name__)

AGENT_VERSION = "v2"

# ---------------------------------------------------------------------------
# Knowledge base loading (loaded once at import time)
# ---------------------------------------------------------------------------

def _load_fault_codes() -> dict[str, dict[str, Any]]:
    """Load fault_codes.json into a dict keyed by code string."""
    candidates = [
        Path(__file__).parent.parent.parent.parent / "dataset" / "fault_codes.json",
        Path(os.getenv("FAULT_CODE_DB_PATH", "dataset/fault_codes.json")),
    ]
    for path in candidates:
        if path.exists():
            with open(path, encoding="utf-8") as f:
                data = json.load(f)
            # Support both old key (cummins_isx_fault_codes) and new key (cummins_fault_codes)
            codes = (
                data.get("cummins_fault_codes")
                or data.get("cummins_isx_fault_codes")
                or []
            )
            return {entry["code"]: entry for entry in codes}
    return {}


# Singleton knowledge base — loaded once, reused across all requests
_KNOWLEDGE_BASE: dict[str, dict[str, Any]] = _load_fault_codes()

# Severity → risk mapping (deterministic, no LLM needed)
_SEVERITY_RISK_MAP = {
    "critical": "high",
    "moderate": "medium",
    "low": "low",
}


# ---------------------------------------------------------------------------
# Agent interface
# ---------------------------------------------------------------------------

def run_knowledge_agent(
    fault_codes: list[str],
    issue_text: str = "",
    use_semantic_search: bool = True,
) -> KnowledgeAgentOutput:
    """
    Retrieve fault code knowledge for a list of codes extracted from evidence.

    Args:
        fault_codes: List of fault code strings (e.g. ["151", "146", "415"])
        issue_text: Free-text issue description for semantic search fallback
        use_semantic_search: If True and issue_text provided, augment with semantic results

    Returns:
        KnowledgeAgentOutput with matched codes, unmatched codes, and
        a pre-formatted context block ready for LLM prompt injection.
    """
    matched: list[RetrievedFaultCode] = []
    unmatched: list[str] = []
    highest_risk = "low"

    risk_order = {"low": 0, "medium": 1, "high": 2}

    for code in fault_codes:
        code = str(code).strip()
        if code in _KNOWLEDGE_BASE:
            entry = _KNOWLEDGE_BASE[code]
            risk = _SEVERITY_RISK_MAP.get(entry.get("severity", "low"), "low")
            matched.append(
                RetrievedFaultCode(
                    code=code,
                    description=entry.get("description", "Unknown"),
                    severity=entry.get("severity", "low"),
                    system=entry.get("system", "unknown"),
                    implied_risk=risk,
                    spn=entry.get("spn"),
                    fmi=entry.get("fmi"),
                    source_ref=entry.get("source_ref"),
                )
            )
            if risk_order.get(risk, 0) > risk_order.get(highest_risk, 0):
                highest_risk = risk
        else:
            unmatched.append(code)

    # Build a compact context block for LLM prompt injection
    if matched:
        lines = ["FAULT CODE KNOWLEDGE BASE CONTEXT (from RAG retrieval):"]
        for fc in matched:
            spn_info = f" | SPN: {fc.spn}" if fc.spn else ""
            fmi_info = f" | FMI: {fc.fmi}" if fc.fmi else ""
            lines.append(
                f"- Code {fc.code}: {fc.description} "
                f"[severity={fc.severity}, system={fc.system}, implied_risk={fc.implied_risk}"
                f"{spn_info}{fmi_info}]"
            )
        if unmatched:
            lines.append(f"- Codes NOT in database: {', '.join(unmatched)} — treat as unknown severity")
        context_block = "\n".join(lines)
    else:
        context_block = (
            "FAULT CODE KNOWLEDGE BASE: No matching codes found in database. "
            "Evaluate issue based on symptom description only."
        )

    # Augment with semantic search when issue text is available
    semantic_block = ""
    if use_semantic_search and issue_text:
        try:
            from app.services.vector_store import get_semantic_context_block
            semantic_block = get_semantic_context_block(issue_text, n_results=4)
        except Exception as exc:
            logger.debug("Semantic search skipped: %s", exc)

    if semantic_block:
        context_block = context_block + "\n" + semantic_block

    return KnowledgeAgentOutput(
        matched_codes=matched,
        unmatched_codes=unmatched,
        highest_implied_risk=highest_risk,
        context_block=context_block,
        knowledge_base_size=len(_KNOWLEDGE_BASE),
    )


def get_knowledge_base_stats() -> dict[str, Any]:
    """Return statistics about the loaded knowledge base (for health checks)."""
    if not _KNOWLEDGE_BASE:
        return {"loaded": False, "count": 0}
    severity_counts: dict[str, int] = {}
    system_counts: dict[str, int] = {}
    for entry in _KNOWLEDGE_BASE.values():
        sev = entry.get("severity", "unknown")
        sys = entry.get("system", "unknown")
        severity_counts[sev] = severity_counts.get(sev, 0) + 1
        system_counts[sys] = system_counts.get(sys, 0) + 1
    return {
        "loaded": True,
        "count": len(_KNOWLEDGE_BASE),
        "severity_distribution": severity_counts,
        "system_distribution": system_counts,
    }
