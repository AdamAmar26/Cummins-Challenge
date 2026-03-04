import json
from sqlalchemy.orm import Session
from app.db.models import DecisionLog

def log_decision(
    db: Session,
    workflow_id: str,
    ticket_id: str,
    agent_name: str,
    input_obj,
    output_obj,
    confidence: float | None = None,
    escalation_required: bool = False,
    status: str = "logged",
    agent_version: str | None = "v1",
    notes: str | None = None,
):
    entry = DecisionLog(
        workflow_id=workflow_id,
        ticket_id=ticket_id,
        agent_name=agent_name,
        agent_version=agent_version,
        input_json=json.dumps(input_obj, ensure_ascii=False),
        output_json=json.dumps(output_obj, ensure_ascii=False),
        confidence=confidence,
        escalation_required=escalation_required,
        status=status,
        notes=notes,
    )
    db.add(entry)
    db.commit()
    db.refresh(entry)
    return entry
