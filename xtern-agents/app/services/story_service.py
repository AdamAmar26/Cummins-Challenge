from __future__ import annotations

from app.schemas.agent_outputs import EscalationOutput, EvidenceOutput, TriageOutput
from app.schemas.story import TicketStoryResponse


def build_ticket_story(
    *,
    ticket_id: str,
    workflow_id: str,
    issue_text: str,
    ticket_status: str,
    triage: TriageOutput | None,
    evidence: EvidenceOutput | None,
    escalation: EscalationOutput | None,
    approvals: list[dict],
) -> TicketStoryResponse:
    is_escalated = bool(escalation and escalation.escalation_required)
    risk = (triage.risk_level if triage else "unknown").upper()

    if is_escalated:
        headline = f"{risk} risk escalation routed for supervisor review"
    elif ticket_status == "RESOLVED":
        headline = "Ticket resolved after AI-guided triage"
    else:
        headline = f"{risk} risk triage completed"

    key_findings: list[str] = []
    if triage and triage.suspected_root_causes:
        key_findings.extend(triage.suspected_root_causes[:3])
    if evidence and evidence.missing_evidence:
        key_findings.append(
            "Additional evidence requested: " + ", ".join(evidence.missing_evidence[:3]).replace("_", " ")
        )
    if escalation and escalation.reason_codes:
        key_findings.append("Escalation reasons: " + ", ".join(escalation.reason_codes))
    if not key_findings:
        key_findings.append("Limited evidence available; conservative safety posture applied.")

    safety_posture = "Conservative"
    if triage and triage.risk_level == "high":
        safety_posture = "Critical safeguards active"
    elif triage and triage.risk_level == "medium":
        safety_posture = "Elevated caution"

    decision_trace: list[str] = []
    decision_trace.append("Issue captured by field technician.")
    decision_trace.append("Evidence and triage agents generated structured recommendations.")
    if escalation and escalation.escalation_required:
        decision_trace.append("Rule-based escalation triggered supervisor gate.")
    else:
        decision_trace.append("No escalation gate required by deterministic policy.")

    if approvals:
        latest = approvals[0]
        ts = latest.get("created_at")
        decision_trace.append(
            f"Supervisor {latest.get('supervisor_name', 'unknown')} marked {latest.get('action', 'unknown')}"
            + (f" at {ts}" if ts else "")
            + "."
        )

    recommended_next_action = "Proceed with AI-recommended next steps and monitor safety signals."
    if escalation and escalation.escalation_required and not approvals:
        recommended_next_action = "Await supervisor decision before continuing any potentially unsafe actions."
    elif approvals:
        latest_action = approvals[0].get("action")
        if latest_action == "approved":
            recommended_next_action = "Proceed under supervisor-approved guidance."
        elif latest_action == "denied":
            recommended_next_action = "Hold action and reassess evidence before retry."
        elif latest_action == "info_requested":
            recommended_next_action = "Collect requested evidence and resubmit for approval."

    if triage and triage.confidence is not None:
        confidence_statement = f"AI confidence is {round(triage.confidence * 100)}% under current evidence."
    else:
        confidence_statement = "AI confidence unavailable; escalation safeguards used."

    summary = (
        f"Ticket {ticket_id} reports: {issue_text}. "
        f"Current status is {ticket_status}. "
        f"Risk is {risk} with {'escalation active' if is_escalated else 'no active escalation'}."
    )

    return TicketStoryResponse(
        ticket_id=ticket_id,
        workflow_id=workflow_id,
        headline=headline,
        summary=summary,
        key_findings=key_findings,
        safety_posture=safety_posture,
        decision_trace=decision_trace,
        recommended_next_action=recommended_next_action,
        confidence_statement=confidence_statement,
    )
