import os
from dotenv import load_dotenv
from app.schemas.agent_outputs import EscalationOutput, TriageOutput

load_dotenv()
CONF_THRESHOLD = float(os.getenv("ESCALATION_CONF_THRESHOLD", "0.80"))

SAFETY_CRITICAL_ACTIONS = [
    "restart engine",
    "run engine under load",
    "bypass safety",
    "replace major component",
]

def run_escalation_agent(triage: TriageOutput) -> EscalationOutput:
    reasons = []
    approval_actions = []

    if triage.confidence < CONF_THRESHOLD:
        reasons.append("LOW_CONFIDENCE")

    if triage.risk_level == "high":
        reasons.append("HIGH_RISK")

    # If recommended next steps contain safety-critical actions, require approval
    for step in triage.recommended_next_steps:
        s = step.lower()
        if any(key in s for key in SAFETY_CRITICAL_ACTIONS):
            approval_actions.append(step)

    escalation_required = len(reasons) > 0 or len(approval_actions) > 0

    required_role = "supervisor" if escalation_required else "none"
    if approval_actions and "SAFETY_ACTION" not in reasons:
        reasons.append("SAFETY_ACTION")

    return EscalationOutput(
        escalation_required=escalation_required,
        reason_codes=reasons,
        required_role=required_role,
        approval_required_for_actions=approval_actions,
    )