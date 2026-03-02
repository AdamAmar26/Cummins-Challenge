import os

from dotenv import load_dotenv

from app.schemas.agent_outputs import EscalationOutput, TriageOutput

load_dotenv()

AGENT_VERSION = "v2"
CONF_THRESHOLD = float(os.getenv("ESCALATION_CONF_THRESHOLD", "0.80"))

SAFETY_CRITICAL_ACTIONS = [
    "restart engine",
    "run engine under load",
    "bypass safety",
    "replace major component",
    "replace engine",
    "rebuild",
    "disassemble",
    "remove cylinder head",
]


def run_escalation_agent(triage: TriageOutput) -> EscalationOutput:
    """
    Rule-based escalation decision.

    Escalation is required when ANY of the following conditions are met:
      1. Model confidence is below the configured threshold (default 80%).
      2. Triage risk level is 'high'.
      3. Recommended next steps contain safety-critical phrasing.

    This agent is intentionally rule-based (no LLM) so that escalation
    logic is deterministic, auditable, and cannot be "reasoned away" by
    a language model.
    """
    reasons: list[str] = []
    approval_actions: list[str] = []

    if triage.confidence < CONF_THRESHOLD:
        reasons.append("LOW_CONFIDENCE")

    if triage.risk_level == "high":
        reasons.append("HIGH_RISK")

    for step in triage.recommended_next_steps:
        s = step.lower()
        if any(key in s for key in SAFETY_CRITICAL_ACTIONS):
            approval_actions.append(step)

    if approval_actions and "SAFETY_ACTION" not in reasons:
        reasons.append("SAFETY_ACTION")

    escalation_required = len(reasons) > 0

    return EscalationOutput(
        escalation_required=escalation_required,
        reason_codes=reasons,
        required_role="supervisor" if escalation_required else "none",
        approval_required_for_actions=approval_actions,
    )
