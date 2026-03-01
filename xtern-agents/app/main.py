from fastapi import FastAPI, Depends
from sqlalchemy.orm import Session
from app.db.database import SessionLocal
from app.db.init_db import init_db
from app.schemas.ticket import Ticket
from app.schemas.agent_outputs import WorkflowRunOutput
from app.agents.evidence_agent import run_evidence_agent
from app.agents.triage_agent import run_triage_agent
from app.agents.escalation_agent import run_escalation_agent
from app.services.logger import log_decision

app = FastAPI(title="Xtern Service Engineering Agents", version="0.1.0")

def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()

@app.on_event("startup")
def startup():
    init_db()

@app.get("/health")
def health():
    return {"status": "ok"}

@app.post("/agent/evidence")
def evidence(ticket: Ticket, db: Session = Depends(get_db)):
    out = run_evidence_agent(ticket.issue_text, ticket.evidence)
    log_decision(
        db=db,
        workflow_id=ticket.workflow_id,
        ticket_id=ticket.ticket_id,
        agent_name="EvidenceAgent",
        input_obj=ticket.model_dump(),
        output_obj=out.model_dump(),
        confidence=None,
        escalation_required=False,
    )
    return out

@app.post("/agent/triage")
def triage(ticket: Ticket, db: Session = Depends(get_db)):
    out = run_triage_agent(ticket.issue_text, ticket.evidence)
    log_decision(
        db=db,
        workflow_id=ticket.workflow_id,
        ticket_id=ticket.ticket_id,
        agent_name="TriageAgent",
        input_obj=ticket.model_dump(),
        output_obj=out.model_dump(),
        confidence=out.confidence,
        escalation_required=False,  # escalation decision logged separately
    )
    return out

@app.post("/agent/escalate")
def escalate(ticket: Ticket, db: Session = Depends(get_db)):
    triage_out = run_triage_agent(ticket.issue_text, ticket.evidence)
    esc = run_escalation_agent(triage_out)

    log_decision(
        db=db,
        workflow_id=ticket.workflow_id,
        ticket_id=ticket.ticket_id,
        agent_name="EscalationAgent",
        input_obj={"triage": triage_out.model_dump()},
        output_obj=esc.model_dump(),
        confidence=triage_out.confidence,
        escalation_required=esc.escalation_required,
        status="pending_approval" if esc.escalation_required else "logged",
    )
    return {"triage": triage_out, "escalation": esc}

@app.post("/workflow/run", response_model=WorkflowRunOutput)
def run_workflow(ticket: Ticket, db: Session = Depends(get_db)):
    # 1) Evidence suggestions (optional for demo, but good to show)
    evidence_out = run_evidence_agent(ticket.issue_text, ticket.evidence)
    log_decision(
        db=db,
        workflow_id=ticket.workflow_id,
        ticket_id=ticket.ticket_id,
        agent_name="EvidenceAgent",
        input_obj=ticket.model_dump(),
        output_obj=evidence_out.model_dump(),
    )

    # 2) Triage
    triage_out = run_triage_agent(ticket.issue_text, ticket.evidence)
    log_decision(
        db=db,
        workflow_id=ticket.workflow_id,
        ticket_id=ticket.ticket_id,
        agent_name="TriageAgent",
        input_obj=ticket.model_dump(),
        output_obj=triage_out.model_dump(),
        confidence=triage_out.confidence,
    )

    # 3) Escalation decision
    esc = run_escalation_agent(triage_out)
    log_decision(
        db=db,
        workflow_id=ticket.workflow_id,
        ticket_id=ticket.ticket_id,
        agent_name="EscalationAgent",
        input_obj={"triage": triage_out.model_dump()},
        output_obj=esc.model_dump(),
        confidence=triage_out.confidence,
        escalation_required=esc.escalation_required,
        status="pending_approval" if esc.escalation_required else "logged",
    )

    if esc.escalation_required:
        return WorkflowRunOutput(
            evidence=evidence_out,
            triage=triage_out,
            escalation=esc,
            status="PENDING_APPROVAL",
            next_action="Back-office supervisor review required",
        )

    return WorkflowRunOutput(
        evidence=evidence_out,
        triage=triage_out,
        escalation=esc,
        status="READY",
        next_action="Proceed with recommended next steps",
    )