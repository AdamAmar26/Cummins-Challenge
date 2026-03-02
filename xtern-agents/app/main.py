import csv
import io
import json
import uuid
from contextlib import asynccontextmanager
from datetime import datetime
from typing import Optional

from fastapi import Depends, FastAPI, HTTPException, Query, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import StreamingResponse
from sqlalchemy import desc, func
from sqlalchemy.orm import Session

from app.agents.escalation_agent import run_escalation_agent
from app.agents.evidence_agent import run_evidence_agent
from app.agents.triage_agent import run_triage_agent
from app.db.database import SessionLocal
from app.db.init_db import init_db
from app.db.models import ApprovalRecord, DecisionLog, ServiceTicket
from app.schemas.agent_outputs import WorkflowRunOutput
from app.schemas.approval import (
    ApprovalRequest,
    ReconcileRequest,
    TicketCreate,
    TicketUpdate,
)
from app.schemas.ticket import Ticket
from app.services.logger import log_decision
from app.services.sync_service import reconcile_mutations
from app.services.ws_manager import ws_manager

@asynccontextmanager
async def lifespan(application: FastAPI):
    init_db()
    yield


app = FastAPI(title="Xtern Service Engineering Agents", version="0.2.0", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def _row_to_dict(row) -> dict:
    return {c.name: getattr(row, c.name) for c in row.__table__.columns}


# ---------------------------------------------------------------------------
# Health
# ---------------------------------------------------------------------------

@app.get("/health")
def health():
    return {
        "status": "ok",
        "version": "0.2.0",
        "connected_ws_clients": ws_manager.connected_count,
    }


# ---------------------------------------------------------------------------
# WebSocket  /ws/{client_id}?role=tech|supervisor
# ---------------------------------------------------------------------------

@app.websocket("/ws/{client_id}")
async def websocket_endpoint(
    websocket: WebSocket,
    client_id: str,
    role: str = "tech",
):
    await ws_manager.connect(websocket, client_id, role)
    try:
        while True:
            data = await websocket.receive_text()
            if data == "ping":
                await websocket.send_text("pong")
    except WebSocketDisconnect:
        ws_manager.disconnect(client_id)


# ---------------------------------------------------------------------------
# Tickets  CRUD
# ---------------------------------------------------------------------------

@app.get("/tickets")
def list_tickets(
    status: Optional[str] = Query(None),
    priority: Optional[str] = Query(None),
    limit: int = Query(50, le=200),
    db: Session = Depends(get_db),
):
    query = db.query(ServiceTicket).order_by(desc(ServiceTicket.created_at))
    if status:
        query = query.filter(ServiceTicket.status == status)
    if priority:
        query = query.filter(ServiceTicket.priority == priority)
    return [_row_to_dict(t) for t in query.limit(limit).all()]


@app.post("/tickets", status_code=201)
def create_ticket(ticket: TicketCreate, db: Session = Depends(get_db)):
    db_ticket = ServiceTicket(
        ticket_id=ticket.ticket_id or str(uuid.uuid4()),
        workflow_id=ticket.workflow_id or str(uuid.uuid4()),
        status="DRAFT",
        priority=ticket.priority,
        issue_text=ticket.issue_text,
        location_context=ticket.location_context,
        assigned_tech=ticket.assigned_tech,
        evidence_json=json.dumps(ticket.evidence),
        offline_created=ticket.offline_created,
    )
    db.add(db_ticket)
    db.commit()
    db.refresh(db_ticket)
    return _row_to_dict(db_ticket)


@app.get("/tickets/{ticket_id}")
def get_ticket(ticket_id: str, db: Session = Depends(get_db)):
    ticket = db.query(ServiceTicket).filter(ServiceTicket.ticket_id == ticket_id).first()
    if not ticket:
        raise HTTPException(status_code=404, detail="Ticket not found")
    logs = db.query(DecisionLog).filter(DecisionLog.ticket_id == ticket_id).all()
    approvals = db.query(ApprovalRecord).filter(ApprovalRecord.ticket_id == ticket_id).all()
    return {
        "ticket": _row_to_dict(ticket),
        "decision_logs": [_row_to_dict(l) for l in logs],
        "approvals": [_row_to_dict(a) for a in approvals],
    }


@app.patch("/tickets/{ticket_id}")
def update_ticket(ticket_id: str, update: TicketUpdate, db: Session = Depends(get_db)):
    ticket = db.query(ServiceTicket).filter(ServiceTicket.ticket_id == ticket_id).first()
    if not ticket:
        raise HTTPException(status_code=404, detail="Ticket not found")
    if update.status is not None:
        ticket.status = update.status
    if update.evidence is not None:
        ticket.evidence_json = json.dumps(update.evidence)
    if update.assigned_supervisor is not None:
        ticket.assigned_supervisor = update.assigned_supervisor
    if update.priority is not None:
        ticket.priority = update.priority
    ticket.updated_at = datetime.utcnow()
    db.commit()
    db.refresh(ticket)
    return _row_to_dict(ticket)


# ---------------------------------------------------------------------------
# Approval
# ---------------------------------------------------------------------------

@app.get("/approval/pending")
def get_pending_approvals(db: Session = Depends(get_db)):
    pending_logs = (
        db.query(DecisionLog)
        .filter(DecisionLog.status == "pending_approval")
        .order_by(desc(DecisionLog.timestamp))
        .all()
    )
    result = []
    for log in pending_logs:
        ticket = (
            db.query(ServiceTicket)
            .filter(ServiceTicket.ticket_id == log.ticket_id)
            .first()
        )
        result.append(
            {
                "log": _row_to_dict(log),
                "ticket": _row_to_dict(ticket) if ticket else None,
            }
        )
    return result


@app.post("/approval/{log_id}")
async def approve_decision(
    log_id: int,
    approval: ApprovalRequest,
    db: Session = Depends(get_db),
):
    log_entry = db.query(DecisionLog).filter(DecisionLog.id == log_id).first()
    if not log_entry:
        raise HTTPException(status_code=404, detail="Decision log not found")

    log_entry.status = approval.action
    log_entry.human_approver = approval.supervisor_name
    log_entry.notes = approval.notes

    approval_record = ApprovalRecord(
        decision_log_id=log_id,
        ticket_id=log_entry.ticket_id,
        supervisor_id=approval.supervisor_id,
        supervisor_name=approval.supervisor_name,
        action=approval.action,
        notes=approval.notes,
    )
    db.add(approval_record)

    ticket = (
        db.query(ServiceTicket)
        .filter(ServiceTicket.ticket_id == log_entry.ticket_id)
        .first()
    )
    if ticket:
        if approval.action == "approved":
            ticket.status = "APPROVED"
        elif approval.action == "denied":
            ticket.status = "IN_PROGRESS"
        elif approval.action == "info_requested":
            ticket.status = "COLLECTING_EVIDENCE"
        ticket.assigned_supervisor = approval.supervisor_name
        ticket.updated_at = datetime.utcnow()

    db.commit()

    await ws_manager.broadcast_to_role(
        "tech",
        {
            "type": "APPROVAL_UPDATE",
            "ticket_id": log_entry.ticket_id,
            "action": approval.action,
            "supervisor": approval.supervisor_name,
            "notes": approval.notes,
            "timestamp": datetime.utcnow().isoformat(),
        },
    )

    return {
        "status": "ok",
        "action": approval.action,
        "ticket_id": log_entry.ticket_id,
        "supervisor": approval.supervisor_name,
    }


# ---------------------------------------------------------------------------
# Audit logs
# ---------------------------------------------------------------------------

@app.get("/logs")
def get_logs(
    agent_name: Optional[str] = Query(None),
    ticket_id: Optional[str] = Query(None),
    status: Optional[str] = Query(None),
    limit: int = Query(100, le=500),
    offset: int = Query(0),
    db: Session = Depends(get_db),
):
    query = db.query(DecisionLog).order_by(desc(DecisionLog.timestamp))
    if agent_name:
        query = query.filter(DecisionLog.agent_name == agent_name)
    if ticket_id:
        query = query.filter(DecisionLog.ticket_id == ticket_id)
    if status:
        query = query.filter(DecisionLog.status == status)
    total = query.count()
    logs = query.offset(offset).limit(limit).all()
    return {"total": total, "logs": [_row_to_dict(l) for l in logs]}


@app.get("/logs/export")
def export_logs_csv(db: Session = Depends(get_db)):
    logs = db.query(DecisionLog).order_by(desc(DecisionLog.timestamp)).all()
    output = io.StringIO()
    fieldnames = [
        "id", "timestamp", "workflow_id", "ticket_id",
        "agent_name", "agent_version", "confidence",
        "escalation_required", "status", "human_approver", "notes",
    ]
    writer = csv.DictWriter(output, fieldnames=fieldnames)
    writer.writeheader()
    for log in logs:
        writer.writerow({
            "id": log.id,
            "timestamp": str(log.timestamp),
            "workflow_id": log.workflow_id,
            "ticket_id": log.ticket_id,
            "agent_name": log.agent_name,
            "agent_version": log.agent_version,
            "confidence": log.confidence,
            "escalation_required": log.escalation_required,
            "status": log.status,
            "human_approver": log.human_approver,
            "notes": log.notes,
        })
    output.seek(0)
    return StreamingResponse(
        iter([output.getvalue()]),
        media_type="text/csv",
        headers={"Content-Disposition": "attachment; filename=decision_logs.csv"},
    )


# ---------------------------------------------------------------------------
# KPIs
# ---------------------------------------------------------------------------

@app.get("/kpis")
def get_kpis(db: Session = Depends(get_db)):
    total_tickets = db.query(ServiceTicket).count()
    resolved = db.query(ServiceTicket).filter(ServiceTicket.status == "RESOLVED").count()
    pending = db.query(DecisionLog).filter(DecisionLog.status == "pending_approval").count()
    total_logs = db.query(DecisionLog).count()
    escalated_logs = (
        db.query(DecisionLog).filter(DecisionLog.escalation_required.is_(True)).count()
    )
    avg_conf = (
        db.query(func.avg(DecisionLog.confidence))
        .filter(DecisionLog.confidence.isnot(None))
        .scalar()
    )
    return {
        "total_tickets": total_tickets,
        "resolved_tickets": resolved,
        "pending_approvals": pending,
        "total_decision_logs": total_logs,
        "escalation_rate_pct": round(
            (escalated_logs / total_logs * 100) if total_logs > 0 else 0, 1
        ),
        "avg_confidence_pct": round(avg_conf * 100 if avg_conf else 0, 1),
        "ftfr_estimate_pct": round(
            (resolved / total_tickets * 100) if total_tickets > 0 else 0, 1
        ),
    }


# ---------------------------------------------------------------------------
# Offline Reconciliation
# ---------------------------------------------------------------------------

@app.post("/sync/reconcile")
def reconcile(request: ReconcileRequest, db: Session = Depends(get_db)):
    return reconcile_mutations(db, request.mutations, request.device_id)


# ---------------------------------------------------------------------------
# Individual agent endpoints (kept for direct testing / debugging)
# ---------------------------------------------------------------------------

@app.post("/agent/evidence")
def evidence(ticket: Ticket, db: Session = Depends(get_db)):
    out = run_evidence_agent(ticket.issue_text, ticket.evidence, ticket.location_context or "")
    log_decision(
        db=db,
        workflow_id=ticket.workflow_id,
        ticket_id=ticket.ticket_id,
        agent_name="EvidenceAgent",
        input_obj=ticket.model_dump(),
        output_obj=out.model_dump(),
    )
    return out


@app.post("/agent/triage")
def triage(ticket: Ticket, db: Session = Depends(get_db)):
    out = run_triage_agent(ticket.issue_text, ticket.evidence, ticket.location_context or "")
    log_decision(
        db=db,
        workflow_id=ticket.workflow_id,
        ticket_id=ticket.ticket_id,
        agent_name="TriageAgent",
        input_obj=ticket.model_dump(),
        output_obj=out.model_dump(),
        confidence=out.confidence,
    )
    return out


@app.post("/agent/escalate")
def escalate(ticket: Ticket, db: Session = Depends(get_db)):
    triage_out = run_triage_agent(ticket.issue_text, ticket.evidence, ticket.location_context or "")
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


# ---------------------------------------------------------------------------
# Full orchestrated workflow  POST /workflow/run
# ---------------------------------------------------------------------------

@app.post("/workflow/run", response_model=WorkflowRunOutput)
async def run_workflow(ticket: Ticket, db: Session = Depends(get_db)):
    # Upsert service ticket record
    db_ticket = (
        db.query(ServiceTicket)
        .filter(ServiceTicket.ticket_id == ticket.ticket_id)
        .first()
    )
    if db_ticket:
        db_ticket.status = "TRIAGING"
        db_ticket.updated_at = datetime.utcnow()
        db.commit()
    else:
        db_ticket = ServiceTicket(
            ticket_id=ticket.ticket_id,
            workflow_id=ticket.workflow_id,
            status="TRIAGING",
            issue_text=ticket.issue_text,
            location_context=ticket.location_context,
            evidence_json=json.dumps(ticket.evidence),
        )
        db.add(db_ticket)
        db.commit()

    # 1) Evidence Agent
    evidence_out = run_evidence_agent(
        ticket.issue_text, ticket.evidence, ticket.location_context or ""
    )
    log_decision(
        db=db,
        workflow_id=ticket.workflow_id,
        ticket_id=ticket.ticket_id,
        agent_name="EvidenceAgent",
        input_obj=ticket.model_dump(),
        output_obj=evidence_out.model_dump(),
    )

    # 2) Triage Agent
    triage_out = run_triage_agent(
        ticket.issue_text, ticket.evidence, ticket.location_context or ""
    )
    log_decision(
        db=db,
        workflow_id=ticket.workflow_id,
        ticket_id=ticket.ticket_id,
        agent_name="TriageAgent",
        input_obj=ticket.model_dump(),
        output_obj=triage_out.model_dump(),
        confidence=triage_out.confidence,
    )

    # 3) Escalation Agent
    esc = run_escalation_agent(triage_out)
    esc_log = log_decision(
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
        db_ticket.status = "PENDING_APPROVAL"
        db.commit()

        await ws_manager.broadcast_to_role(
            "supervisor",
            {
                "type": "ESCALATION_REQUIRED",
                "ticket_id": ticket.ticket_id,
                "workflow_id": ticket.workflow_id,
                "log_id": esc_log.id,
                "risk_level": triage_out.risk_level,
                "confidence": round(triage_out.confidence * 100, 1),
                "reason_codes": esc.reason_codes,
                "issue_text": ticket.issue_text,
                "location": ticket.location_context,
                "timestamp": datetime.utcnow().isoformat(),
            },
        )

        return WorkflowRunOutput(
            evidence=evidence_out,
            triage=triage_out,
            escalation=esc,
            status="PENDING_APPROVAL",
            next_action="Back-office supervisor review required. Await approval before proceeding.",
        )

    db_ticket.status = "IN_PROGRESS"
    db.commit()

    return WorkflowRunOutput(
        evidence=evidence_out,
        triage=triage_out,
        escalation=esc,
        status="READY",
        next_action="Proceed with recommended next steps.",
    )
