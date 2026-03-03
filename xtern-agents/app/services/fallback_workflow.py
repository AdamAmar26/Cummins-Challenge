from __future__ import annotations

from app.schemas.agent_outputs import EvidenceOutput, EscalationOutput, KnowledgeAgentOutput, TriageOutput
from app.schemas.ticket import Ticket


HIGH_RISK_CODES = {"111", "115", "143", "151", "212"}
MEDIUM_RISK_CODES = {"125", "146", "195", "196", "415"}


def _fault_codes(ticket: Ticket) -> list[str]:
    if not isinstance(ticket.evidence, dict):
        return []
    raw = ticket.evidence.get("fault_codes", [])
    if isinstance(raw, list):
        return [str(x).strip() for x in raw if str(x).strip()]
    if isinstance(raw, str):
        return [x.strip() for x in raw.split(",") if x.strip()]
    return []


def build_fallback_evidence(ticket: Ticket) -> EvidenceOutput:
    missing: list[str] = []
    for key in ("fault_codes", "coolant_temp_c", "oil_level", "technician_notes"):
        if not isinstance(ticket.evidence, dict) or key not in ticket.evidence:
            missing.append(key)
    return EvidenceOutput(
        missing_evidence=missing,
        steps=[
            "Capture full ECM fault code snapshot.",
            "Inspect coolant system for visible leaks and fluid level.",
            "Verify oil level/condition and record abnormalities.",
            "Document engine bay photos before further intervention.",
        ],
        stop_and_escalate_if=[
            "Active steam or smoke is visible",
            "Fault code set includes critical engine protection alarms",
            "Temperature rises after restart attempt",
        ],
    )


def build_fallback_triage(ticket: Ticket, knowledge: KnowledgeAgentOutput, evidence: EvidenceOutput) -> TriageOutput:
    codes = _fault_codes(ticket)
    risk = "low"
    if any(code in HIGH_RISK_CODES for code in codes):
        risk = "high"
    elif any(code in MEDIUM_RISK_CODES for code in codes):
        risk = "medium"

    coolant_temp = None
    if isinstance(ticket.evidence, dict):
        raw_temp = ticket.evidence.get("coolant_temp_c")
        try:
            coolant_temp = float(raw_temp) if raw_temp is not None else None
        except (TypeError, ValueError):
            coolant_temp = None
    if coolant_temp is not None and coolant_temp > 104:
        risk = "high"

    confidence = 0.78
    if risk == "high":
        confidence = 0.66
    if evidence.missing_evidence:
        confidence -= min(0.28, len(evidence.missing_evidence) * 0.05)
    confidence = max(0.35, min(0.9, confidence))

    root_causes = []
    if codes:
        root_causes.append(f"Fault-code-driven diagnosis from {', '.join(codes[:4])}.")
    else:
        root_causes.append("No fault codes supplied; diagnosis based on symptom pattern.")
    if coolant_temp is not None and coolant_temp > 104:
        root_causes.append("Coolant temperature indicates active thermal overload.")
    if knowledge.unmatched_codes:
        root_causes.append(f"Unknown codes detected: {', '.join(knowledge.unmatched_codes[:3])}.")

    safety_notes = [
        "Do not remove radiator cap while engine remains hot.",
        "Escalate immediately if overheating persists after cooldown checks.",
    ]
    if risk == "high":
        safety_notes.append("High-risk condition: supervisor confirmation required before restart under load.")

    recommended_next_steps = [
        "Execute evidence checklist and verify cooling system integrity.",
        "Reassess alarms after cooldown and controlled idle test.",
        "Document all readings for supervisor visibility.",
    ]
    if risk == "high":
        recommended_next_steps.insert(0, "Hold operation pending supervisor review.")

    return TriageOutput(
        suspected_root_causes=root_causes,
        risk_level=risk,
        recommended_next_steps=recommended_next_steps,
        confidence=confidence,
        safety_notes=safety_notes,
    )


def build_fallback_escalation(triage: TriageOutput, escalation_from_rules: EscalationOutput) -> EscalationOutput:
    # Keep deterministic escalation rules as source of truth.
    return escalation_from_rules
