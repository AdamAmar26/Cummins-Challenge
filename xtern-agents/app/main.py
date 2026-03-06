import asyncio
import csv
import functools
import io
import json
import os
import uuid
from contextlib import asynccontextmanager
from datetime import datetime, timezone
from typing import Optional

from fastapi import Body, Depends, FastAPI, HTTPException, Query, Request, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import Response, StreamingResponse
from starlette.middleware.base import BaseHTTPMiddleware
from pydantic import BaseModel
from sqlalchemy import desc, func
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.agents.escalation_agent import make_llm_unavailable_escalation, run_escalation_agent
from app.agents.evidence_agent import run_evidence_agent
from app.agents.knowledge_agent import get_knowledge_base_stats, run_knowledge_agent
from app.agents.triage_agent import LLMUnavailableError, run_triage_agent
from app.db.database import SessionLocal
from app.db.init_db import init_db
from app.db.models import ApprovalRecord, DecisionLog, ServiceTicket, WorkflowEvent
from app.schemas.agent_outputs import (
    EscalationOutput,
    EvidenceOutput,
    KnowledgeAgentOutput,
    TriageOutput,
    WorkflowRunOutput,
)
from app.schemas.analytics import (
    AgentPerformanceResponse,
    AnalyticsOverviewResponse,
    ApprovalSlaResponse,
    EscalationHotspotsResponse,
)
from app.schemas.approval import (
    ApprovalRequest,
    ReconcileRequest,
    TicketCreate,
    TicketUpdate,
)
from app.schemas.demo_mode import DemoFallbackStatus, DemoFallbackToggleResponse
from app.schemas.events import WorkflowEventView, WorkflowStatusResponse, WorkflowTimelineResponse
from app.schemas.health import HealthDetailedResponse, WarmupResponse
from app.schemas.intel import PendingApprovalIntelView
from app.schemas.story import TicketStoryResponse
from app.schemas.ticket import Ticket
from app.schemas.views import (
    ApprovalSummary,
    PendingApprovalView,
    SourceLogIds,
    WorkflowAgentOutputs,
    WorkflowLatestView,
)
from app.services.analytics_service import (
    build_agent_performance,
    build_approval_sla,
    build_escalation_hotspots,
    build_overview,
)
from app.services.event_service import (
    emit_workflow_event,
    get_workflow_events,
    get_workflow_status,
    latest_workflow_id_for_ticket,
    recent_workflow_completion_metrics,
    row_to_event_view,
)
from app.services.fallback_workflow import build_fallback_evidence, build_fallback_triage
from app.services.logger import log_decision
from app.services.ollama_client import is_ollama_ready, warmup_ollama, generate_vision, OllamaError
from app.services.priority_service import compute_pending_intel
from app.services.story_service import build_ticket_story
from app.services.sync_service import reconcile_mutations
from app.services.ws_manager import ws_manager
from app.services.auth import get_current_user, require_supervisor


AGENT_TO_OUTPUT_KEY = {
    "KnowledgeAgent": "knowledge",
    "EvidenceAgent": "evidence",
    "TriageAgent": "triage",
    "EscalationAgent": "escalation",
}

OUTPUT_KEY_TO_MODEL: dict[str, type[BaseModel]] = {
    "knowledge": KnowledgeAgentOutput,
    "evidence": EvidenceOutput,
    "triage": TriageOutput,
    "escalation": EscalationOutput,
}

FALLBACK_MODE_ENABLED = os.getenv("DEMO_FALLBACK_MODE", "false").lower() == "true"


@asynccontextmanager
async def lifespan(application: FastAPI):
    init_db()
    yield


app = FastAPI(title="Xtern Service Engineering Agents", version="0.2.0", lifespan=lifespan)

# CORS — allow all Vercel preview URLs and any explicitly listed origins.
# If ALLOWED_ORIGINS is not set, allow everything (good for demos/dev).
_raw_origins = os.getenv("ALLOWED_ORIGINS", "")
_explicit_origins: list[str] = [o.strip() for o in _raw_origins.split(",") if o.strip()]

# Always allow these domains regardless of ALLOWED_ORIGINS setting
_always_allow_patterns = [
    "https://xtern-cummins-challenge.vercel.app",
    ".vercel.app",       # all *.vercel.app previews
    "localhost",         # local dev
    "127.0.0.1",
]

def _is_allowed_origin(origin: str) -> bool:
    if not origin:
        return False
    if not _explicit_origins:
        return True  # No restrictions: allow all
    for pattern in _always_allow_patterns:
        if pattern.startswith(".") and origin.endswith(pattern):
            return True
        if origin == pattern or origin.startswith("http://localhost") or origin.startswith("http://127.0.0.1"):
            return True
    return origin in _explicit_origins

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
    allow_private_network=True,
)


# Allowed public origins that may access this local backend (PNA requires exact origin, not *).
PNA_ALLOWED_ORIGINS = [
    "https://xtern-cummins-challenge.vercel.app",
    "http://localhost:5173",
    "http://127.0.0.1:5173",
]


def _pna_allow_origin(origin: str | None) -> str | None:
    if not origin:
        return None
    origin_clean = origin.rstrip("/")
    for allowed in PNA_ALLOWED_ORIGINS:
        if origin_clean == allowed.rstrip("/"):
            return origin
    if ".vercel.app" in origin_clean:
        return origin
    return None


class PrivateNetworkAccessMiddleware(BaseHTTPMiddleware):
    """Handle Chrome's Private Network Access (PNA) preflight for loopback.

    When an HTTPS page (e.g. Vercel) fetches http://localhost, Chrome sends an
    OPTIONS preflight. The response MUST use 204, exact Origin (not *), and
    Access-Control-Allow-Private-Network: true. We handle ALL OPTIONS from
    allowed origins so we respond before CORSMiddleware (which would return * or 400).
    """

    async def dispatch(self, request: Request, call_next):
        origin = request.headers.get("origin")
        # Treat any OPTIONS from an allowed origin as CORS/PNA preflight (Chrome sends
        # access-control-request-private-network; some clients send only request-method).
        is_preflight = (
            request.method == "OPTIONS"
            and origin
            and _pna_allow_origin(origin)
        )

        if is_preflight:
            requested_headers = request.headers.get(
                "access-control-request-headers", "content-type,authorization"
            )
            allow_origin = origin
            return Response(
                status_code=204,
                headers={
                    "Access-Control-Allow-Origin": allow_origin,
                    "Access-Control-Allow-Methods": "GET, POST, PUT, PATCH, DELETE, OPTIONS",
                    "Access-Control-Allow-Headers": requested_headers,
                    "Access-Control-Allow-Private-Network": "true",
                    "Access-Control-Max-Age": "86400",
                },
            )

        response = await call_next(request)
        if origin and _pna_allow_origin(origin):
            response.headers["Access-Control-Allow-Origin"] = origin
        response.headers["Access-Control-Allow-Private-Network"] = "true"
        return response


app.add_middleware(PrivateNetworkAccessMiddleware)


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def _row_to_dict(row) -> dict:
    return {c.name: getattr(row, c.name) for c in row.__table__.columns}


def _safe_parse_json(raw: str | None):
    if not raw:
        return None
    try:
        return json.loads(raw)
    except json.JSONDecodeError:
        return None


def _parse_model_output(raw: str | None, model_cls: type[BaseModel]):
    data = _safe_parse_json(raw)
    if data is None:
        return None
    try:
        return model_cls.model_validate(data)
    except Exception:
        # Defensive: malformed historical log payloads should not break view endpoints
        return None


def _latest_agent_logs_for_tickets(db: Session, ticket_ids: list[str]) -> dict[str, dict[str, DecisionLog]]:
    if not ticket_ids:
        return {}

    logs = (
        db.query(DecisionLog)
        .filter(DecisionLog.ticket_id.in_(ticket_ids))
        .filter(DecisionLog.agent_name.in_(tuple(AGENT_TO_OUTPUT_KEY.keys())))
        .order_by(desc(DecisionLog.timestamp), desc(DecisionLog.id))
        .all()
    )

    latest_by_ticket: dict[str, dict[str, DecisionLog]] = {}
    for log in logs:
        per_ticket = latest_by_ticket.setdefault(log.ticket_id, {})
        if log.agent_name not in per_ticket:
            per_ticket[log.agent_name] = log
    return latest_by_ticket


def _build_outputs_and_source_ids(latest_logs: dict[str, DecisionLog]) -> tuple[WorkflowAgentOutputs, SourceLogIds]:
    outputs = WorkflowAgentOutputs()
    source_ids = SourceLogIds()

    for agent_name, output_key in AGENT_TO_OUTPUT_KEY.items():
        log = latest_logs.get(agent_name)
        if log is None:
            continue

        setattr(source_ids, output_key, log.id)
        parsed_output = _parse_model_output(log.output_json, OUTPUT_KEY_TO_MODEL[output_key])
        setattr(outputs, output_key, parsed_output)

    return outputs, source_ids


def _build_approval_summary(approvals: list[ApprovalRecord]) -> ApprovalSummary:
    if not approvals:
        return ApprovalSummary(total=0)
    latest = approvals[0]
    return ApprovalSummary(
        total=len(approvals),
        latest_action=latest.action,
        latest_supervisor=latest.supervisor_name,
        latest_at=latest.created_at,
    )


def _as_utc(dt: datetime | None) -> datetime | None:
    if dt is None:
        return None
    if dt.tzinfo is None:
        return dt.replace(tzinfo=timezone.utc)
    return dt.astimezone(timezone.utc)


def _build_pending_approval_views(db: Session) -> list[PendingApprovalView]:
    pending_logs = (
        db.query(DecisionLog)
        .filter(DecisionLog.status == "pending_approval")
        .order_by(desc(DecisionLog.timestamp))
        .all()
    )
    if not pending_logs:
        return []

    ticket_ids = [log.ticket_id for log in pending_logs if log.ticket_id]
    tickets_by_id = {
        t.ticket_id: t
        for t in db.query(ServiceTicket)
        .filter(ServiceTicket.ticket_id.in_(ticket_ids))
        .all()
    }

    latest_by_ticket = _latest_agent_logs_for_tickets(db, ticket_ids)
    response: list[PendingApprovalView] = []
    for log in pending_logs:
        outputs, source_ids = _build_outputs_and_source_ids(
            latest_by_ticket.get(log.ticket_id, {})
        )
        response.append(
            PendingApprovalView(
                log=_row_to_dict(log),
                ticket=_row_to_dict(tickets_by_id[log.ticket_id]) if log.ticket_id in tickets_by_id else None,
                knowledge=outputs.knowledge,
                evidence=outputs.evidence,
                triage=outputs.triage,
                escalation=outputs.escalation,
                source_log_ids=source_ids,
            )
        )
    return response


def _duration_ms(start: datetime, end: datetime) -> int:
    return max(0, int((end - start).total_seconds() * 1000))


def _workflow_state_from_event(event_type: str) -> str:
    if event_type == "WORKFLOW_COMPLETED":
        return "completed"
    if event_type == "AGENT_FAILED":
        return "failed"
    return "running"


def _resolve_source_mode(
    payload: dict | None,
    event_type: str,
) -> str:
    if payload:
        raw_mode = payload.get("source_mode")
        if raw_mode in {"llm", "fallback"}:
            return str(raw_mode)
    if event_type == "FALLBACK_ENGAGED":
        return "fallback"
    return "fallback" if FALLBACK_MODE_ENABLED else "llm"


async def emit_and_broadcast_workflow_event(
    db: Session,
    *,
    workflow_id: str,
    ticket_id: str,
    event_type: str,
    stage: str,
    agent_name: str | None = None,
    started_at: datetime | None = None,
    ended_at: datetime | None = None,
    duration_ms: int | None = None,
    confidence: float | None = None,
    risk_level: str | None = None,
    reason_codes: list[str] | None = None,
    payload: dict | None = None,
):
    row = emit_workflow_event(
        db,
        workflow_id=workflow_id,
        ticket_id=ticket_id,
        event_type=event_type,
        stage=stage,
        agent_name=agent_name,
        started_at=started_at,
        ended_at=ended_at,
        duration_ms=duration_ms,
        confidence=confidence,
        risk_level=risk_level,
        reason_codes=reason_codes,
        payload=payload,
    )
    event = row_to_event_view(row)
    source_mode = _resolve_source_mode(event.payload, event_type)
    frame = {
        "type": "WORKFLOW_EVENT",
        "event": event.model_dump(mode="json"),
        "source_mode": source_mode,
        "workflow_state": _workflow_state_from_event(event_type),
    }
    await ws_manager.broadcast_to_role("supervisor", frame)
    await ws_manager.broadcast_to_role("tech", frame)
    return row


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


@app.get("/health/detailed", response_model=HealthDetailedResponse)
def health_detailed(db: Session = Depends(get_db)):
    db_ok = True
    try:
        db.query(ServiceTicket).limit(1).all()
    except Exception:
        db_ok = False

    kb_stats = get_knowledge_base_stats()
    kb_loaded = bool(kb_stats.get("loaded", False))
    ollama_ok = is_ollama_ready()
    last_workflow_at, avg_duration = recent_workflow_completion_metrics(db, limit=10)

    return HealthDetailedResponse(
        status="ok" if db_ok else "degraded",
        version="0.2.0",
        db_ok=db_ok,
        ollama_ok=ollama_ok,
        kb_loaded=kb_loaded,
        ws_connected_clients=ws_manager.connected_count,
        last_workflow_at=last_workflow_at,
        avg_workflow_duration_ms_10=avg_duration,
        fallback_mode_enabled=FALLBACK_MODE_ENABLED,
    )


@app.post("/admin/warmup", response_model=WarmupResponse)
def admin_warmup():
    kb_stats = get_knowledge_base_stats()
    kb_loaded = bool(kb_stats.get("loaded", False))
    ollama_ok, warmup_ms = warmup_ollama()
    return WarmupResponse(
        status="ok" if kb_loaded and (ollama_ok or FALLBACK_MODE_ENABLED) else "degraded",
        fallback_mode_enabled=FALLBACK_MODE_ENABLED,
        ollama_ok=ollama_ok,
        kb_loaded=kb_loaded,
        warmup_ms=warmup_ms,
    )


# ---------------------------------------------------------------------------
# Frontend error reporting
# ---------------------------------------------------------------------------

import logging as _logging  # noqa: E402

_fe_logger = _logging.getLogger("frontend_errors")


@app.post("/frontend-errors", status_code=204)
async def report_frontend_error(payload: dict = Body(...)):
    _fe_logger.warning(
        "FRONTEND_ERROR url=%s message=%s",
        payload.get("url", "unknown"),
        (payload.get("message") or "unknown")[:500],
    )
    return None


# ---------------------------------------------------------------------------
# SSE streaming workflow
# ---------------------------------------------------------------------------


@app.post("/workflow/run/stream")
async def workflow_run_stream(
    ticket: Ticket,
    db: Session = Depends(get_db),
    _user=Depends(get_current_user),
):
    """Server-Sent Events stream of workflow progress per agent stage."""

    from starlette.responses import StreamingResponse as _SSEResponse

    async def _event_stream():
        import time as _time

        def _sse(data: dict) -> str:
            return f"data: {json.dumps(data)}\n\n"

        yield _sse({"stage": "workflow", "status": "started", "ticket_id": ticket.ticket_id})

        # --- Knowledge Agent ---
        yield _sse({"stage": "knowledge", "status": "running"})
        t0 = _time.monotonic()
        fault_codes = []
        evidence = ticket.evidence or {}
        if isinstance(evidence, dict):
            raw_codes = evidence.get("fault_codes", [])
            fault_codes = [str(c) for c in raw_codes] if isinstance(raw_codes, list) else []
        knowledge_out = run_knowledge_agent(fault_codes, issue_text=ticket.issue_text or "")
        yield _sse({
            "stage": "knowledge",
            "status": "complete",
            "duration_ms": round((_time.monotonic() - t0) * 1000),
            "matched_codes": len(knowledge_out.matched_codes),
        })

        # --- Evidence Agent ---
        yield _sse({"stage": "evidence", "status": "running"})
        t0 = _time.monotonic()
        try:
            evidence_out = run_evidence_agent(
                ticket.issue_text,
                evidence,
                ticket.location_context or "",
            )
            source_mode = "llm"
        except Exception:
            evidence_out = build_fallback_evidence(evidence)
            source_mode = "fallback"
        yield _sse({
            "stage": "evidence",
            "status": "complete",
            "duration_ms": round((_time.monotonic() - t0) * 1000),
            "source_mode": source_mode,
        })

        # --- Triage Agent ---
        yield _sse({"stage": "triage", "status": "running"})
        t0 = _time.monotonic()
        try:
            triage_out = run_triage_agent(
                ticket.issue_text,
                evidence,
                ticket.location_context or "",
                knowledge_out.context_block,
            )
        except Exception:
            triage_out = build_fallback_triage(evidence, knowledge_out.highest_implied_risk)
            source_mode = "fallback"
        yield _sse({
            "stage": "triage",
            "status": "complete",
            "duration_ms": round((_time.monotonic() - t0) * 1000),
            "confidence": triage_out.confidence,
            "risk_level": triage_out.risk_level,
        })

        # --- Escalation Agent ---
        yield _sse({"stage": "escalation", "status": "running"})
        t0 = _time.monotonic()
        esc = run_escalation_agent(triage_out)
        yield _sse({
            "stage": "escalation",
            "status": "complete",
            "duration_ms": round((_time.monotonic() - t0) * 1000),
            "escalation_required": esc.escalation_required,
            "reason_codes": esc.reason_codes,
        })

        # --- Final result ---
        final_status = "PENDING_APPROVAL" if esc.escalation_required else "READY"
        yield _sse({
            "stage": "workflow",
            "status": "complete",
            "final_status": final_status,
            "source_mode": source_mode,
            "result": WorkflowRunOutput(
                knowledge=knowledge_out,
                evidence=evidence_out,
                triage=triage_out,
                escalation=esc,
                status=final_status,
                next_action="Back-office supervisor review required." if esc.escalation_required else "Proceed with recommended steps.",
                source_mode=source_mode,
            ).model_dump(),
        })

    return _SSEResponse(
        _event_stream(),
        media_type="text/event-stream",
        headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"},
    )


@app.get("/demo/fallback/status", response_model=DemoFallbackStatus)
def fallback_status():
    return DemoFallbackStatus(fallback_mode_enabled=FALLBACK_MODE_ENABLED)


@app.post("/demo/fallback/enable", response_model=DemoFallbackToggleResponse)
def fallback_enable():
    global FALLBACK_MODE_ENABLED
    FALLBACK_MODE_ENABLED = True
    return DemoFallbackToggleResponse(status="ok", fallback_mode_enabled=FALLBACK_MODE_ENABLED)


@app.post("/demo/fallback/disable", response_model=DemoFallbackToggleResponse)
def fallback_disable():
    global FALLBACK_MODE_ENABLED
    FALLBACK_MODE_ENABLED = False
    return DemoFallbackToggleResponse(status="ok", fallback_mode_enabled=FALLBACK_MODE_ENABLED)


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
    _user=Depends(get_current_user),
):
    query = db.query(ServiceTicket).order_by(
        desc(func.coalesce(ServiceTicket.updated_at, ServiceTicket.created_at)),
        desc(ServiceTicket.created_at),
    )
    if status:
        query = query.filter(ServiceTicket.status == status)
    if priority:
        query = query.filter(ServiceTicket.priority == priority)
    return [_row_to_dict(t) for t in query.limit(limit).all()]


@app.post("/tickets", status_code=201)
def create_ticket(ticket: TicketCreate, db: Session = Depends(get_db), _user=Depends(get_current_user)):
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
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(
            status_code=409,
            detail={
                "error": "TICKET_ID_EXISTS",
                "ticket_id": db_ticket.ticket_id,
            },
        ) from None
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
        "decision_logs": [_row_to_dict(log) for log in logs],
        "approvals": [_row_to_dict(a) for a in approvals],
    }


@app.get("/tickets/{ticket_id}/workflow/latest", response_model=WorkflowLatestView)
def get_ticket_workflow_latest(ticket_id: str, db: Session = Depends(get_db), _user=Depends(get_current_user)):
    ticket = db.query(ServiceTicket).filter(ServiceTicket.ticket_id == ticket_id).first()
    if not ticket:
        raise HTTPException(status_code=404, detail="Ticket not found")

    latest_by_ticket = _latest_agent_logs_for_tickets(db, [ticket_id])
    outputs, source_ids = _build_outputs_and_source_ids(latest_by_ticket.get(ticket_id, {}))

    latest_decision = (
        db.query(DecisionLog)
        .filter(DecisionLog.ticket_id == ticket_id)
        .order_by(desc(DecisionLog.timestamp), desc(DecisionLog.id))
        .first()
    )
    approvals = (
        db.query(ApprovalRecord)
        .filter(ApprovalRecord.ticket_id == ticket_id)
        .order_by(desc(ApprovalRecord.created_at), desc(ApprovalRecord.id))
        .all()
    )

    return WorkflowLatestView(
        ticket=_row_to_dict(ticket),
        outputs=outputs,
        source_log_ids=source_ids,
        last_decision_timestamp=latest_decision.timestamp if latest_decision else None,
        approvals_summary=_build_approval_summary(approvals),
        approvals=[_row_to_dict(a) for a in approvals],
    )


@app.get("/workflows/{workflow_id}/events", response_model=list[WorkflowEventView])
def workflow_events(
    workflow_id: str,
    after_event_id: int | None = Query(None, ge=1),
    limit: int = Query(200, ge=1, le=1000),
    db: Session = Depends(get_db),
    _user=Depends(get_current_user),
):
    events = get_workflow_events(db, workflow_id, after_event_id=after_event_id, limit=limit)
    if not events:
        exists = db.query(WorkflowEvent.id).filter(WorkflowEvent.workflow_id == workflow_id).first()
        if exists:
            return []
        raise HTTPException(status_code=404, detail="Workflow not found")
    return events


@app.get("/tickets/{ticket_id}/workflow/timeline", response_model=WorkflowTimelineResponse)
def ticket_workflow_timeline(ticket_id: str, db: Session = Depends(get_db), _user=Depends(get_current_user)):
    workflow_id = latest_workflow_id_for_ticket(db, ticket_id)
    if not workflow_id:
        raise HTTPException(status_code=404, detail="Workflow timeline not found")
    events = get_workflow_events(db, workflow_id)
    return WorkflowTimelineResponse(workflow_id=workflow_id, ticket_id=ticket_id, events=events)


@app.get("/workflows/{workflow_id}/status", response_model=WorkflowStatusResponse)
def workflow_status(workflow_id: str, db: Session = Depends(get_db), _user=Depends(get_current_user)):
    status = get_workflow_status(db, workflow_id)
    if status is None:
        raise HTTPException(status_code=404, detail="Workflow not found")
    return status


@app.get("/tickets/{ticket_id}/story", response_model=TicketStoryResponse)
def ticket_story(ticket_id: str, db: Session = Depends(get_db), _user=Depends(get_current_user)):
    ticket = db.query(ServiceTicket).filter(ServiceTicket.ticket_id == ticket_id).first()
    if not ticket:
        raise HTTPException(status_code=404, detail="Ticket not found")

    latest_by_ticket = _latest_agent_logs_for_tickets(db, [ticket_id])
    outputs, _ = _build_outputs_and_source_ids(latest_by_ticket.get(ticket_id, {}))
    approvals = (
        db.query(ApprovalRecord)
        .filter(ApprovalRecord.ticket_id == ticket_id)
        .order_by(desc(ApprovalRecord.created_at), desc(ApprovalRecord.id))
        .all()
    )

    return build_ticket_story(
        ticket_id=ticket.ticket_id,
        workflow_id=ticket.workflow_id,
        issue_text=ticket.issue_text,
        ticket_status=ticket.status,
        triage=outputs.triage,
        evidence=outputs.evidence,
        escalation=outputs.escalation,
        approvals=[_row_to_dict(a) for a in approvals],
    )


@app.patch("/tickets/{ticket_id}")
def update_ticket(ticket_id: str, update: TicketUpdate, db: Session = Depends(get_db), _user=Depends(get_current_user)):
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
    ticket.updated_at = datetime.now(timezone.utc)
    db.commit()
    db.refresh(ticket)
    return _row_to_dict(ticket)


# ---------------------------------------------------------------------------
# Approval
# ---------------------------------------------------------------------------

@app.get("/approval/pending", response_model=list[PendingApprovalView])
def get_pending_approvals(db: Session = Depends(get_db), _user=Depends(get_current_user)):
    return _build_pending_approval_views(db)


@app.get("/approval/pending/intel", response_model=list[PendingApprovalIntelView])
def get_pending_approvals_intel(
    limit: int = Query(50, ge=1, le=200),
    sort: str = Query("priority_score"),
    db: Session = Depends(get_db),
    _user=Depends(get_current_user),
):
    items = _build_pending_approval_views(db)
    intel_items = [compute_pending_intel(item) for item in items]
    if sort == "priority_score":
        intel_items.sort(key=lambda i: (i.priority_score, i.age_minutes), reverse=True)
    return intel_items[:limit]


@app.post("/approval/{log_id}")
async def approve_decision(
    log_id: int,
    approval: ApprovalRequest,
    db: Session = Depends(get_db),
    _user=Depends(require_supervisor),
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
            # Denied: send back to draft so the technician can re-evaluate or escalate manually
            ticket.status = "DRAFT"
        elif approval.action == "info_requested":
            ticket.status = "COLLECTING_EVIDENCE"
        ticket.assigned_supervisor = approval.supervisor_name
        ticket.updated_at = datetime.now(timezone.utc)

    db.commit()

    await ws_manager.broadcast_to_role(
        "tech",
        {
            "type": "APPROVAL_UPDATE",
            "ticket_id": log_entry.ticket_id,
            "action": approval.action,
            "supervisor": approval.supervisor_name,
            "notes": approval.notes,
            "timestamp": datetime.now(timezone.utc).isoformat(),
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
    _user=Depends(get_current_user),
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
    return {"total": total, "logs": [_row_to_dict(log) for log in logs]}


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
def get_kpis(db: Session = Depends(get_db), _user=Depends(get_current_user)):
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
    # MTTR: avg hours from created_at to updated_at for RESOLVED tickets
    resolved_with_updated = (
        db.query(ServiceTicket)
        .filter(
            ServiceTicket.status == "RESOLVED",
            ServiceTicket.updated_at.isnot(None),
        )
        .all()
    )
    if resolved_with_updated:
        total_seconds = sum(
            (t.updated_at - t.created_at).total_seconds()
            for t in resolved_with_updated
        )
        avg_resolution_hours = round(total_seconds / len(resolved_with_updated) / 3600, 1)
    else:
        avg_resolution_hours = 0.0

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
        "avg_resolution_hours": avg_resolution_hours,
    }


@app.get("/analytics/overview", response_model=AnalyticsOverviewResponse)
def analytics_overview(
    window: str = Query("24h", pattern="^(24h|7d|30d)$"),
    bucket: str = Query("hour", pattern="^(hour|day)$"),
    db: Session = Depends(get_db),
    _user=Depends(get_current_user),
):
    return build_overview(db, window=window, bucket=bucket)


@app.get("/analytics/escalation-hotspots", response_model=EscalationHotspotsResponse)
def analytics_escalation_hotspots(
    window: str = Query("7d", pattern="^(24h|7d|30d)$"),
    db: Session = Depends(get_db),
    _user=Depends(get_current_user),
):
    return build_escalation_hotspots(db, window=window)


@app.get("/analytics/agent-performance", response_model=AgentPerformanceResponse)
def analytics_agent_performance(
    window: str = Query("24h", pattern="^(24h|7d|30d)$"),
    db: Session = Depends(get_db),
    _user=Depends(get_current_user),
):
    return build_agent_performance(db, window=window)


@app.get("/analytics/approval-sla", response_model=ApprovalSlaResponse)
def analytics_approval_sla(
    window: str = Query("24h", pattern="^(24h|7d|30d)$"),
    bucket: str = Query("hour", pattern="^(hour|day)$"),
    db: Session = Depends(get_db),
    _user=Depends(get_current_user),
):
    return build_approval_sla(db, window=window, bucket=bucket)


@app.get("/analytics/tech-leaderboard")
def get_tech_leaderboard(db: Session = Depends(get_db), _user=Depends(get_current_user)):
    """
    Returns per-tech counts: submitted (tickets filed) and resolved (tickets resolved).
    Grouped by assigned_tech.
    """
    submitted_rows = (
        db.query(ServiceTicket.assigned_tech, func.count(ServiceTicket.id).label("count"))
        .filter(ServiceTicket.assigned_tech.isnot(None), ServiceTicket.assigned_tech != "")
        .group_by(ServiceTicket.assigned_tech)
        .order_by(func.count(ServiceTicket.id).desc())
        .limit(10)
        .all()
    )
    resolved_rows = (
        db.query(ServiceTicket.assigned_tech, func.count(ServiceTicket.id).label("count"))
        .filter(
            ServiceTicket.status == "RESOLVED",
            ServiceTicket.assigned_tech.isnot(None),
            ServiceTicket.assigned_tech != "",
        )
        .group_by(ServiceTicket.assigned_tech)
        .order_by(func.count(ServiceTicket.id).desc())
        .limit(10)
        .all()
    )
    return {
        "submitted": [{"tech_name": r[0], "count": r[1]} for r in submitted_rows],
        "resolved": [{"tech_name": r[0], "count": r[1]} for r in resolved_rows],
    }


# ---------------------------------------------------------------------------
# Offline Reconciliation
# ---------------------------------------------------------------------------

@app.post("/sync/reconcile")
async def reconcile(request: ReconcileRequest, db: Session = Depends(get_db), _user=Depends(get_current_user)):
    """
    Reconcile offline mutations from a field device.

    After reconciliation, newly created tickets are automatically run through
    the AI workflow (KnowledgeAgent → EvidenceAgent → TriageAgent →
    EscalationAgent) so that offline-created tickets get full AI analysis
    as soon as the device reconnects.
    """
    result = reconcile_mutations(db, request.mutations, request.device_id)

    workflow_results: dict[str, dict] = {}
    for ticket_id in result.get("new_ticket_ids", []):
        db_ticket = (
            db.query(ServiceTicket)
            .filter(ServiceTicket.ticket_id == ticket_id)
            .first()
        )
        if not db_ticket:
            continue

        workflow_started = datetime.now(timezone.utc)
        source_mode = "fallback" if FALLBACK_MODE_ENABLED else "llm"
        await emit_and_broadcast_workflow_event(
            db,
            workflow_id=db_ticket.workflow_id,
            ticket_id=ticket_id,
            event_type="WORKFLOW_STARTED",
            stage="workflow",
            started_at=workflow_started,
            payload={"source_mode": source_mode, "offline_synced": True},
        )
        if FALLBACK_MODE_ENABLED:
            await emit_and_broadcast_workflow_event(
                db,
                workflow_id=db_ticket.workflow_id,
                ticket_id=ticket_id,
                event_type="FALLBACK_ENGAGED",
                stage="workflow",
                payload={
                    "source_mode": "fallback",
                    "reason": "DEMO_FALLBACK_MODE_ENABLED",
                    "offline_synced": True,
                },
            )

        try:
            synthetic_ticket = Ticket(
                ticket_id=db_ticket.ticket_id,
                workflow_id=db_ticket.workflow_id,
                issue_text=db_ticket.issue_text,
                evidence=json.loads(db_ticket.evidence_json or "{}"),
                location_context=db_ticket.location_context or "",
            )

            fault_codes_in_evidence = []
            if isinstance(synthetic_ticket.evidence, dict):
                raw_codes = synthetic_ticket.evidence.get("fault_codes", [])
                if isinstance(raw_codes, list):
                    fault_codes_in_evidence = [str(c) for c in raw_codes]

            k_start = datetime.now(timezone.utc)
            await emit_and_broadcast_workflow_event(
                db,
                workflow_id=db_ticket.workflow_id,
                ticket_id=ticket_id,
                event_type="AGENT_STARTED",
                stage="knowledge",
                agent_name="KnowledgeAgent",
                started_at=k_start,
            )
            knowledge_out = run_knowledge_agent(
                fault_codes_in_evidence,
                issue_text=synthetic_ticket.issue_text or "",
            )
            k_end = datetime.now(timezone.utc)
            log_decision(
                db=db,
                workflow_id=db_ticket.workflow_id,
                ticket_id=ticket_id,
                agent_name="KnowledgeAgent",
                input_obj={"fault_codes": fault_codes_in_evidence},
                output_obj=knowledge_out.model_dump(),
            )
            await emit_and_broadcast_workflow_event(
                db,
                workflow_id=db_ticket.workflow_id,
                ticket_id=ticket_id,
                event_type="AGENT_COMPLETED",
                stage="knowledge",
                agent_name="KnowledgeAgent",
                started_at=k_start,
                ended_at=k_end,
                duration_ms=_duration_ms(k_start, k_end),
                payload={"source_mode": source_mode},
            )

            e_start = datetime.now(timezone.utc)
            await emit_and_broadcast_workflow_event(
                db,
                workflow_id=db_ticket.workflow_id,
                ticket_id=ticket_id,
                event_type="AGENT_STARTED",
                stage="evidence",
                agent_name="EvidenceAgent",
                started_at=e_start,
            )
            if FALLBACK_MODE_ENABLED:
                evidence_out = build_fallback_evidence(synthetic_ticket)
            else:
                sync_loop = asyncio.get_running_loop()
                evidence_out = await sync_loop.run_in_executor(
                    None,
                    functools.partial(
                        run_evidence_agent,
                        synthetic_ticket.issue_text,
                        synthetic_ticket.evidence,
                        synthetic_ticket.location_context or "",
                    ),
                )
            e_end = datetime.now(timezone.utc)
            log_decision(
                db=db,
                workflow_id=db_ticket.workflow_id,
                ticket_id=ticket_id,
                agent_name="EvidenceAgent",
                input_obj=synthetic_ticket.model_dump(),
                output_obj=evidence_out.model_dump(),
            )
            await emit_and_broadcast_workflow_event(
                db,
                workflow_id=db_ticket.workflow_id,
                ticket_id=ticket_id,
                event_type="AGENT_COMPLETED",
                stage="evidence",
                agent_name="EvidenceAgent",
                started_at=e_start,
                ended_at=e_end,
                duration_ms=_duration_ms(e_start, e_end),
                payload={"source_mode": source_mode},
            )

            t_start = datetime.now(timezone.utc)
            await emit_and_broadcast_workflow_event(
                db,
                workflow_id=db_ticket.workflow_id,
                ticket_id=ticket_id,
                event_type="AGENT_STARTED",
                stage="triage",
                agent_name="TriageAgent",
                started_at=t_start,
            )
            llm_failed = False
            if FALLBACK_MODE_ENABLED:
                triage_out = build_fallback_triage(synthetic_ticket, knowledge_out, evidence_out)
            else:
                try:
                    sync_loop = asyncio.get_running_loop()
                    triage_out = await sync_loop.run_in_executor(
                        None,
                        functools.partial(
                            run_triage_agent,
                            synthetic_ticket.issue_text,
                            synthetic_ticket.evidence,
                            synthetic_ticket.location_context or "",
                            knowledge_context=knowledge_out.context_block,
                        ),
                    )
                except LLMUnavailableError:
                    llm_failed = True
                    triage_out = None  # type: ignore[assignment]

            if llm_failed:
                t_fail = datetime.now(timezone.utc)
                await emit_and_broadcast_workflow_event(
                    db,
                    workflow_id=db_ticket.workflow_id,
                    ticket_id=ticket_id,
                    event_type="FALLBACK_ENGAGED",
                    stage="triage",
                    agent_name="TriageAgent",
                    started_at=t_fail,
                    payload={
                        "source_mode": "fallback",
                        "reason": "LLM_UNAVAILABLE",
                        "offline_synced": True,
                    },
                )
                await emit_and_broadcast_workflow_event(
                    db,
                    workflow_id=db_ticket.workflow_id,
                    ticket_id=ticket_id,
                    event_type="AGENT_FAILED",
                    stage="triage",
                    agent_name="TriageAgent",
                    started_at=t_start,
                    ended_at=t_fail,
                    duration_ms=_duration_ms(t_start, t_fail),
                    payload={
                        "error_code": "LLM_UNAVAILABLE",
                        "error": "Ollama triage call failed",
                        "source_mode": "fallback",
                    },
                )
                esc = make_llm_unavailable_escalation()
                esc_log = log_decision(
                    db=db,
                    workflow_id=db_ticket.workflow_id,
                    ticket_id=ticket_id,
                    agent_name="EscalationAgent",
                    input_obj={"error": "LLM_UNAVAILABLE"},
                    output_obj=esc.model_dump(),
                    confidence=0.0,
                    escalation_required=True,
                    status="pending_approval",
                )
                await emit_and_broadcast_workflow_event(
                    db,
                    workflow_id=db_ticket.workflow_id,
                    ticket_id=ticket_id,
                    event_type="ESCALATION_RAISED",
                    stage="escalation",
                    agent_name="EscalationAgent",
                    confidence=0.0,
                    risk_level="unknown",
                    reason_codes=["LLM_UNAVAILABLE"],
                    payload={"log_id": esc_log.id, "offline_synced": True},
                )
                db_ticket.status = "PENDING_APPROVAL"
                db.commit()
                await ws_manager.broadcast_to_role("supervisor", {
                    "type": "ESCALATION_REQUIRED",
                    "ticket_id": ticket_id,
                    "workflow_id": db_ticket.workflow_id,
                    "log_id": esc_log.id,
                    "risk_level": "unknown",
                    "confidence": 0.0,
                    "reason_codes": ["LLM_UNAVAILABLE"],
                    "issue_text": db_ticket.issue_text,
                    "location": db_ticket.location_context,
                    "timestamp": datetime.now(timezone.utc).isoformat(),
                    "offline_synced": True,
                })
                ended = datetime.now(timezone.utc)
                await emit_and_broadcast_workflow_event(
                    db,
                    workflow_id=db_ticket.workflow_id,
                    ticket_id=ticket_id,
                    event_type="WORKFLOW_COMPLETED",
                    stage="workflow",
                    started_at=workflow_started,
                    ended_at=ended,
                    duration_ms=_duration_ms(workflow_started, ended),
                    payload={"status": "PENDING_APPROVAL", "source_mode": "fallback", "reason": "LLM_UNAVAILABLE"},
                )
                workflow_results[ticket_id] = {
                    "status": "PENDING_APPROVAL",
                    "reason": "LLM_UNAVAILABLE",
                    "source_mode": "fallback",
                }
                continue

            t_end = datetime.now(timezone.utc)
            log_decision(
                db=db,
                workflow_id=db_ticket.workflow_id,
                ticket_id=ticket_id,
                agent_name="TriageAgent",
                input_obj=synthetic_ticket.model_dump(),
                output_obj=triage_out.model_dump(),
                confidence=triage_out.confidence,
            )
            await emit_and_broadcast_workflow_event(
                db,
                workflow_id=db_ticket.workflow_id,
                ticket_id=ticket_id,
                event_type="AGENT_COMPLETED",
                stage="triage",
                agent_name="TriageAgent",
                started_at=t_start,
                ended_at=t_end,
                duration_ms=_duration_ms(t_start, t_end),
                confidence=triage_out.confidence,
                risk_level=triage_out.risk_level,
                payload={"source_mode": source_mode},
            )

            esc = run_escalation_agent(triage_out)
            esc_log = log_decision(
                db=db,
                workflow_id=db_ticket.workflow_id,
                ticket_id=ticket_id,
                agent_name="EscalationAgent",
                input_obj={"triage": triage_out.model_dump()},
                output_obj=esc.model_dump(),
                confidence=triage_out.confidence,
                escalation_required=esc.escalation_required,
                status="pending_approval" if esc.escalation_required else "logged",
            )

            if esc.escalation_required:
                await emit_and_broadcast_workflow_event(
                    db,
                    workflow_id=db_ticket.workflow_id,
                    ticket_id=ticket_id,
                    event_type="ESCALATION_RAISED",
                    stage="escalation",
                    agent_name="EscalationAgent",
                    confidence=triage_out.confidence,
                    risk_level=triage_out.risk_level,
                    reason_codes=esc.reason_codes,
                    payload={"log_id": esc_log.id, "offline_synced": True},
                )
                db_ticket.status = "PENDING_APPROVAL"
                db.commit()
                await ws_manager.broadcast_to_role("supervisor", {
                    "type": "ESCALATION_REQUIRED",
                    "ticket_id": ticket_id,
                    "workflow_id": db_ticket.workflow_id,
                    "log_id": esc_log.id,
                    "risk_level": triage_out.risk_level,
                    "confidence": round(triage_out.confidence * 100, 1),
                    "reason_codes": esc.reason_codes,
                    "issue_text": db_ticket.issue_text,
                    "location": db_ticket.location_context,
                    "timestamp": datetime.now(timezone.utc).isoformat(),
                    "offline_synced": True,
                })
                workflow_status = "PENDING_APPROVAL"
            else:
                db_ticket.status = "IN_PROGRESS"
                db.commit()
                workflow_status = "IN_PROGRESS"

            ended = datetime.now(timezone.utc)
            completion_payload = {"status": workflow_status, "source_mode": source_mode}
            if source_mode == "fallback":
                completion_payload["reason"] = "DEMO_FALLBACK_MODE_ENABLED"
            await emit_and_broadcast_workflow_event(
                db,
                workflow_id=db_ticket.workflow_id,
                ticket_id=ticket_id,
                event_type="WORKFLOW_COMPLETED",
                stage="workflow",
                started_at=workflow_started,
                ended_at=ended,
                duration_ms=_duration_ms(workflow_started, ended),
                confidence=triage_out.confidence,
                risk_level=triage_out.risk_level,
                reason_codes=esc.reason_codes,
                payload=completion_payload,
            )
            workflow_results[ticket_id] = {
                "status": workflow_status,
                "risk_level": triage_out.risk_level,
                "confidence": round(triage_out.confidence * 100, 1),
                "source_mode": source_mode,
            }

        except Exception as exc:
            failed_at = datetime.now(timezone.utc)
            await emit_and_broadcast_workflow_event(
                db,
                workflow_id=db_ticket.workflow_id,
                ticket_id=ticket_id,
                event_type="AGENT_FAILED",
                stage="workflow",
                agent_name=None,
                started_at=workflow_started,
                ended_at=failed_at,
                duration_ms=_duration_ms(workflow_started, failed_at),
                payload={"error_code": "WORKFLOW_ERROR", "error": str(exc)},
            )
            workflow_results[ticket_id] = {"status": "WORKFLOW_ERROR", "error": str(exc)}

    result["workflow_results"] = workflow_results
    return result


# ---------------------------------------------------------------------------
# Individual agent endpoints (kept for direct testing / debugging)
# ---------------------------------------------------------------------------

@app.post("/agent/knowledge")
def knowledge(
    fault_codes: list[str] = Body(..., description="List of fault code strings to look up"),
    _user=Depends(get_current_user),
):
    """Direct endpoint for the Knowledge Agent (RAG fault code retrieval)."""
    out = run_knowledge_agent(fault_codes)
    return out


@app.get("/knowledge/stats")
def knowledge_stats(_user=Depends(get_current_user)):
    """Returns statistics about the loaded fault code knowledge base."""
    return get_knowledge_base_stats()


@app.post("/agent/evidence")
def evidence(ticket: Ticket, db: Session = Depends(get_db), _user=Depends(get_current_user)):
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
def triage(ticket: Ticket, db: Session = Depends(get_db), _user=Depends(get_current_user)):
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
# Full orchestrated workflow  POST /workflow/run  and  POST /workflow/run/start (202)
# ---------------------------------------------------------------------------

async def _execute_workflow_agents(
    db: Session,
    ticket: Ticket,
    workflow_started: datetime,
) -> WorkflowRunOutput:
    """Run the agent pipeline (knowledge → evidence → triage → escalation). Caller owns db session."""
    db_ticket = (
        db.query(ServiceTicket)
        .filter(ServiceTicket.ticket_id == ticket.ticket_id)
        .first()
    )
    if not db_ticket:
        raise ValueError(f"Ticket {ticket.ticket_id} not found")

    source_mode = "fallback" if FALLBACK_MODE_ENABLED else "llm"

    # 0) Knowledge Agent
    fault_codes_in_evidence = []
    if isinstance(ticket.evidence, dict):
        raw_codes = ticket.evidence.get("fault_codes", [])
        if isinstance(raw_codes, list):
            fault_codes_in_evidence = [str(c) for c in raw_codes]
        elif isinstance(raw_codes, str) and raw_codes:
            fault_codes_in_evidence = [c.strip() for c in raw_codes.split(",") if c.strip()]

    k_start = datetime.now(timezone.utc)
    await emit_and_broadcast_workflow_event(
        db,
        workflow_id=ticket.workflow_id,
        ticket_id=ticket.ticket_id,
        event_type="AGENT_STARTED",
        stage="knowledge",
        agent_name="KnowledgeAgent",
        started_at=k_start,
    )
    knowledge_out = run_knowledge_agent(
        fault_codes_in_evidence,
        issue_text=ticket.issue_text or "",
    )
    k_end = datetime.now(timezone.utc)
    log_decision(
        db=db,
        workflow_id=ticket.workflow_id,
        ticket_id=ticket.ticket_id,
        agent_name="KnowledgeAgent",
        input_obj={"fault_codes": fault_codes_in_evidence},
        output_obj=knowledge_out.model_dump(),
    )
    await emit_and_broadcast_workflow_event(
        db,
        workflow_id=ticket.workflow_id,
        ticket_id=ticket.ticket_id,
        event_type="AGENT_COMPLETED",
        stage="knowledge",
        agent_name="KnowledgeAgent",
        started_at=k_start,
        ended_at=k_end,
        duration_ms=_duration_ms(k_start, k_end),
        payload={"source_mode": source_mode},
    )

    # 1) Evidence Agent
    e_start = datetime.now(timezone.utc)
    await emit_and_broadcast_workflow_event(
        db,
        workflow_id=ticket.workflow_id,
        ticket_id=ticket.ticket_id,
        event_type="AGENT_STARTED",
        stage="evidence",
        agent_name="EvidenceAgent",
        started_at=e_start,
    )
    if FALLBACK_MODE_ENABLED:
        evidence_out = build_fallback_evidence(ticket)
    else:
        loop = asyncio.get_running_loop()
        evidence_out = await loop.run_in_executor(
            None,
            functools.partial(
                run_evidence_agent,
                ticket.issue_text,
                ticket.evidence,
                ticket.location_context or "",
            ),
        )
    e_end = datetime.now(timezone.utc)
    log_decision(
        db=db,
        workflow_id=ticket.workflow_id,
        ticket_id=ticket.ticket_id,
        agent_name="EvidenceAgent",
        input_obj=ticket.model_dump(),
        output_obj=evidence_out.model_dump(),
    )
    await emit_and_broadcast_workflow_event(
        db,
        workflow_id=ticket.workflow_id,
        ticket_id=ticket.ticket_id,
        event_type="AGENT_COMPLETED",
        stage="evidence",
        agent_name="EvidenceAgent",
        started_at=e_start,
        ended_at=e_end,
        duration_ms=_duration_ms(e_start, e_end),
        payload={"source_mode": source_mode},
    )

    # 2) Triage Agent
    t_start = datetime.now(timezone.utc)
    await emit_and_broadcast_workflow_event(
        db,
        workflow_id=ticket.workflow_id,
        ticket_id=ticket.ticket_id,
        event_type="AGENT_STARTED",
        stage="triage",
        agent_name="TriageAgent",
        started_at=t_start,
    )
    llm_failed = False
    if FALLBACK_MODE_ENABLED:
        triage_out = build_fallback_triage(ticket, knowledge_out, evidence_out)
    else:
        try:
            loop = asyncio.get_running_loop()
            triage_out = await loop.run_in_executor(
                None,
                functools.partial(
                    run_triage_agent,
                    ticket.issue_text,
                    ticket.evidence,
                    ticket.location_context or "",
                    knowledge_context=knowledge_out.context_block,
                ),
            )
        except LLMUnavailableError:
            llm_failed = True
            triage_out = None  # type: ignore[assignment]

    if llm_failed:
        t_fail = datetime.now(timezone.utc)
        await emit_and_broadcast_workflow_event(
            db,
            workflow_id=ticket.workflow_id,
            ticket_id=ticket.ticket_id,
            event_type="FALLBACK_ENGAGED",
            stage="triage",
            agent_name="TriageAgent",
            started_at=t_fail,
            payload={"source_mode": "fallback", "reason": "LLM_UNAVAILABLE"},
        )
        await emit_and_broadcast_workflow_event(
            db,
            workflow_id=ticket.workflow_id,
            ticket_id=ticket.ticket_id,
            event_type="AGENT_FAILED",
            stage="triage",
            agent_name="TriageAgent",
            started_at=t_start,
            ended_at=t_fail,
            duration_ms=_duration_ms(t_start, t_fail),
            payload={
                "error_code": "LLM_UNAVAILABLE",
                "error": "Ollama triage call failed",
                "source_mode": "fallback",
            },
        )
        esc = make_llm_unavailable_escalation()
        esc_log = log_decision(
            db=db,
            workflow_id=ticket.workflow_id,
            ticket_id=ticket.ticket_id,
            agent_name="EscalationAgent",
            input_obj={"error": "LLM_UNAVAILABLE"},
            output_obj=esc.model_dump(),
            confidence=0.0,
            escalation_required=True,
            status="pending_approval",
        )
        await emit_and_broadcast_workflow_event(
            db,
            workflow_id=ticket.workflow_id,
            ticket_id=ticket.ticket_id,
            event_type="ESCALATION_RAISED",
            stage="escalation",
            agent_name="EscalationAgent",
            confidence=0.0,
            risk_level="unknown",
            reason_codes=["LLM_UNAVAILABLE"],
            payload={"log_id": esc_log.id},
        )
        db_ticket.status = "PENDING_APPROVAL"
        db.commit()
        await ws_manager.broadcast_to_role(
            "supervisor",
            {
                "type": "ESCALATION_REQUIRED",
                "ticket_id": ticket.ticket_id,
                "workflow_id": ticket.workflow_id,
                "log_id": esc_log.id,
                "risk_level": "unknown",
                "confidence": 0.0,
                "reason_codes": ["LLM_UNAVAILABLE"],
                "issue_text": ticket.issue_text,
                "location": ticket.location_context,
                "timestamp": datetime.now(timezone.utc).isoformat(),
            },
        )
        ended = datetime.now(timezone.utc)
        await emit_and_broadcast_workflow_event(
            db,
            workflow_id=ticket.workflow_id,
            ticket_id=ticket.ticket_id,
            event_type="WORKFLOW_COMPLETED",
            stage="workflow",
            started_at=workflow_started,
            ended_at=ended,
            duration_ms=_duration_ms(workflow_started, ended),
            payload={"status": "PENDING_APPROVAL", "source_mode": "fallback", "reason": "LLM_UNAVAILABLE"},
        )
        return WorkflowRunOutput(
            knowledge=knowledge_out,
            evidence=evidence_out,
            triage=None,
            escalation=esc,
            status="PENDING_APPROVAL",
            next_action="AI service unavailable — awaiting supervisor manual review.",
            source_mode="fallback",
        )

    t_end = datetime.now(timezone.utc)
    log_decision(
        db=db,
        workflow_id=ticket.workflow_id,
        ticket_id=ticket.ticket_id,
        agent_name="TriageAgent",
        input_obj=ticket.model_dump(),
        output_obj=triage_out.model_dump(),
        confidence=triage_out.confidence,
    )
    await emit_and_broadcast_workflow_event(
        db,
        workflow_id=ticket.workflow_id,
        ticket_id=ticket.ticket_id,
        event_type="AGENT_COMPLETED",
        stage="triage",
        agent_name="TriageAgent",
        started_at=t_start,
        ended_at=t_end,
        duration_ms=_duration_ms(t_start, t_end),
        confidence=triage_out.confidence,
        risk_level=triage_out.risk_level,
        payload={"source_mode": source_mode},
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
        await emit_and_broadcast_workflow_event(
            db,
            workflow_id=ticket.workflow_id,
            ticket_id=ticket.ticket_id,
            event_type="ESCALATION_RAISED",
            stage="escalation",
            agent_name="EscalationAgent",
            confidence=triage_out.confidence,
            risk_level=triage_out.risk_level,
            reason_codes=esc.reason_codes,
            payload={"log_id": esc_log.id},
        )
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
                "timestamp": datetime.now(timezone.utc).isoformat(),
            },
        )
        ended = datetime.now(timezone.utc)
        completion_payload = {"status": "PENDING_APPROVAL", "source_mode": source_mode}
        if source_mode == "fallback":
            completion_payload["reason"] = "DEMO_FALLBACK_MODE_ENABLED"
        await emit_and_broadcast_workflow_event(
            db,
            workflow_id=ticket.workflow_id,
            ticket_id=ticket.ticket_id,
            event_type="WORKFLOW_COMPLETED",
            stage="workflow",
            started_at=workflow_started,
            ended_at=ended,
            duration_ms=_duration_ms(workflow_started, ended),
            confidence=triage_out.confidence,
            risk_level=triage_out.risk_level,
            reason_codes=esc.reason_codes,
            payload=completion_payload,
        )
        return WorkflowRunOutput(
            knowledge=knowledge_out,
            evidence=evidence_out,
            triage=triage_out,
            escalation=esc,
            status="PENDING_APPROVAL",
            next_action="Back-office supervisor review required. Await approval before proceeding.",
            source_mode=source_mode,
        )

    db_ticket.status = "IN_PROGRESS"
    db.commit()
    ended = datetime.now(timezone.utc)
    completion_payload = {"status": "IN_PROGRESS", "source_mode": source_mode}
    if source_mode == "fallback":
        completion_payload["reason"] = "DEMO_FALLBACK_MODE_ENABLED"
    await emit_and_broadcast_workflow_event(
        db,
        workflow_id=ticket.workflow_id,
        ticket_id=ticket.ticket_id,
        event_type="WORKFLOW_COMPLETED",
        stage="workflow",
        started_at=workflow_started,
        ended_at=ended,
        duration_ms=_duration_ms(workflow_started, ended),
        confidence=triage_out.confidence,
        risk_level=triage_out.risk_level,
        reason_codes=esc.reason_codes,
        payload=completion_payload,
    )
    return WorkflowRunOutput(
        knowledge=knowledge_out,
        evidence=evidence_out,
        triage=triage_out,
        escalation=esc,
        status="READY",
        next_action="Proceed with recommended next steps.",
        source_mode=source_mode,
    )


async def _workflow_background(ticket_dict: dict, workflow_started_iso: str) -> None:
    """Run the full workflow in a background task so the request can return immediately."""
    db = SessionLocal()
    try:
        ticket = Ticket(**ticket_dict)
        workflow_started = datetime.fromisoformat(workflow_started_iso.replace("Z", "+00:00"))
        await _execute_workflow_agents(db, ticket, workflow_started)
    except Exception as exc:
        import traceback
        traceback.print_exc()
    finally:
        db.close()


@app.post("/workflow/run", response_model=WorkflowRunOutput)
async def run_workflow(ticket: Ticket, db: Session = Depends(get_db), _user=Depends(get_current_user)):
    """Run the full workflow and return the result (blocks until complete)."""
    workflow_started = datetime.now(timezone.utc)
    source_mode = "fallback" if FALLBACK_MODE_ENABLED else "llm"
    await emit_and_broadcast_workflow_event(
        db,
        workflow_id=ticket.workflow_id,
        ticket_id=ticket.ticket_id,
        event_type="WORKFLOW_STARTED",
        stage="workflow",
        started_at=workflow_started,
        payload={"source_mode": source_mode, "offline_synced": False},
    )
    if FALLBACK_MODE_ENABLED:
        await emit_and_broadcast_workflow_event(
            db,
            workflow_id=ticket.workflow_id,
            ticket_id=ticket.ticket_id,
            event_type="FALLBACK_ENGAGED",
            stage="workflow",
            payload={"source_mode": "fallback", "reason": "DEMO_FALLBACK_MODE_ENABLED"},
        )
    db_ticket = (
        db.query(ServiceTicket)
        .filter(ServiceTicket.ticket_id == ticket.ticket_id)
        .first()
    )
    if db_ticket:
        db_ticket.status = "TRIAGING"
        db_ticket.updated_at = datetime.now(timezone.utc)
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
    return await _execute_workflow_agents(db, ticket, workflow_started)


@app.post("/workflow/run/start", status_code=202)
async def run_workflow_start(ticket: Ticket, db: Session = Depends(get_db), _user=Depends(get_current_user)):
    """Start the workflow in the background and return immediately. Health and other requests stay responsive."""
    workflow_started = datetime.now(timezone.utc)
    source_mode = "fallback" if FALLBACK_MODE_ENABLED else "llm"
    await emit_and_broadcast_workflow_event(
        db,
        workflow_id=ticket.workflow_id,
        ticket_id=ticket.ticket_id,
        event_type="WORKFLOW_STARTED",
        stage="workflow",
        started_at=workflow_started,
        payload={"source_mode": source_mode, "offline_synced": False},
    )
    if FALLBACK_MODE_ENABLED:
        await emit_and_broadcast_workflow_event(
            db,
            workflow_id=ticket.workflow_id,
            ticket_id=ticket.ticket_id,
            event_type="FALLBACK_ENGAGED",
            stage="workflow",
            payload={"source_mode": "fallback", "reason": "DEMO_FALLBACK_MODE_ENABLED"},
        )
    db_ticket = (
        db.query(ServiceTicket)
        .filter(ServiceTicket.ticket_id == ticket.ticket_id)
        .first()
    )
    if db_ticket:
        db_ticket.status = "TRIAGING"
        db_ticket.updated_at = datetime.now(timezone.utc)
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
    asyncio.create_task(_workflow_background(ticket.model_dump(), workflow_started.isoformat()))
    return {
        "workflow_id": ticket.workflow_id,
        "ticket_id": ticket.ticket_id,
        "status": "started",
    }


# ---------------------------------------------------------------------------
# Telematics Ingestion Endpoint
# ---------------------------------------------------------------------------

class TelematicsPayload(BaseModel):
    equipment_id: Optional[str] = None
    equipment_type: Optional[str] = None
    engine_model: Optional[str] = None
    location_context: Optional[str] = None
    issue_text: Optional[str] = None
    sensor_readings: dict = {}
    fault_codes: list[str] = []
    source: str = "telematics"
    simulation_scenario: Optional[str] = None


@app.post("/ingest/telematics", status_code=201)
async def ingest_telematics(
    payload: TelematicsPayload,
    db: Session = Depends(lambda: SessionLocal()),
):
    """
    Accept engine telematics data and automatically create a service ticket
    when fault thresholds are breached. Simulates Cummins Connected Solutions
    or INSITE telematics integration.

    The created ticket is immediately queued for AI workflow processing.
    """
    ticket_id = f"TKT-TEL-{uuid.uuid4().hex[:6].upper()}"
    workflow_id = str(uuid.uuid4())

    # Build issue text if not provided
    issue_text = payload.issue_text or (
        f"Auto-generated telematics ticket from equipment {payload.equipment_id or 'unknown'}. "
        f"Fault codes: {', '.join(payload.fault_codes) if payload.fault_codes else 'none'}. "
        f"Source: {payload.source}"
    )

    # Merge sensor readings and fault codes into evidence
    evidence = dict(payload.sensor_readings)
    if payload.fault_codes:
        evidence["fault_codes"] = payload.fault_codes
    if payload.equipment_id:
        evidence["equipment_id"] = payload.equipment_id

    now = datetime.now(timezone.utc)

    try:
        db_ticket = ServiceTicket(
            ticket_id=ticket_id,
            workflow_id=workflow_id,
            issue_text=issue_text,
            location_context=payload.location_context or "Telematics auto-ingestion",
            connectivity_status="online",
            priority="high" if any(c in {"151", "415", "111"} for c in payload.fault_codes) else "medium",
            status="DRAFT",
            evidence_json=json.dumps(evidence),
            equipment_id=payload.equipment_id,
            source="telematics",
            created_at=now,
            updated_at=now,
        )
        db.add(db_ticket)
        db.commit()
        db.refresh(db_ticket)
    except Exception as exc:
        db.rollback()
        raise HTTPException(status_code=500, detail=f"Failed to create ticket: {exc}")
    finally:
        db.close()

    return {
        "ticket_id": ticket_id,
        "workflow_id": workflow_id,
        "status": "created",
        "message": f"Telematics ticket created from {payload.source}. AI workflow queued.",
        "equipment_id": payload.equipment_id,
        "fault_codes": payload.fault_codes,
    }


# ---------------------------------------------------------------------------
# Predictive Agent Endpoint
# ---------------------------------------------------------------------------

class PredictiveRequest(BaseModel):
    equipment_id: Optional[str] = None
    evidence: dict = {}
    fault_codes: list[str] = []


@app.post("/agent/predictive")
def run_predictive_endpoint(
    request: PredictiveRequest,
    db: Session = Depends(lambda: SessionLocal()),
    _user=Depends(get_current_user),
):
    """
    Run the Predictive Maintenance Agent for a given evidence set.
    Returns sensor threshold alerts, recurrence analysis, and PM schedule alerts.
    """
    from app.agents.predictive_agent import run_predictive_agent
    try:
        result = run_predictive_agent(
            evidence=request.evidence,
            equipment_id=request.equipment_id,
            db=db,
            fault_codes=request.fault_codes,
        )
        return result
    finally:
        db.close()


# ---------------------------------------------------------------------------
# Parts & Cost Estimation Endpoint
# ---------------------------------------------------------------------------

class CostEstimateRequest(BaseModel):
    fault_codes: list[str] = []
    suspected_root_causes: list[str] = []
    risk_level: str = "medium"


@app.post("/agent/cost-estimate")
def cost_estimate(
    request: CostEstimateRequest,
    _user=Depends(get_current_user),
):
    """
    Run the Parts & Cost Estimation Agent.
    Returns estimated parts, labor hours, and total repair cost for the given fault codes.
    """
    from app.agents.cost_agent import run_cost_agent
    return run_cost_agent(
        fault_codes=request.fault_codes,
        suspected_root_causes=request.suspected_root_causes,
        risk_level=request.risk_level,
    )


# ---------------------------------------------------------------------------
# System Stats (for frontend dashboard)
# ---------------------------------------------------------------------------

@app.get("/stats")
def system_stats():
    """
    Returns counts of fault codes, synthetic tickets, knowledge docs, and available agents.
    Used by the frontend to display system health/capability info.
    """
    import json as _json
    from pathlib import Path as _Path

    root = _Path(__file__).parent.parent.parent

    fault_code_count = 0
    fc_path = root / "dataset" / "fault_codes.json"
    if fc_path.exists():
        try:
            data = _json.loads(fc_path.read_text(encoding="utf-8"))
            codes = data.get("cummins_fault_codes") or data.get("cummins_isx_fault_codes", [])
            fault_code_count = len(codes)
        except Exception:
            pass

    synthetic_count = 0
    st_path = root / "dataset" / "synthetic_tickets.json"
    if st_path.exists():
        try:
            tickets = _json.loads(st_path.read_text(encoding="utf-8"))
            synthetic_count = len(tickets) if isinstance(tickets, list) else 0
        except Exception:
            pass

    kb_docs = 0
    kb_path = root / "knowledge_base"
    if kb_path.exists():
        kb_docs = sum(1 for f in kb_path.rglob("*.md"))

    return {
        "fault_code_count": fault_code_count,
        "synthetic_ticket_count": synthetic_count,
        "knowledge_docs": kb_docs,
        "agents": [
            "KnowledgeAgent",
            "EvidenceAgent",
            "TriageAgent",
            "EscalationAgent",
            "PredictiveAgent",
            "CostAgent",
        ],
        "capabilities": {
            "vector_rag": True,
            "memory_service": True,
            "confidence_calibration": True,
            "telematics_ingestion": True,
            "offline_support": True,
        },
    }


# ---------------------------------------------------------------------------
# Image Analysis (Vision) Endpoint
# ---------------------------------------------------------------------------

class ImageAnalysisRequest(BaseModel):
    image_base64: str
    context: str = ""

class ImageAnalysisResponse(BaseModel):
    description: str
    detected_codes: list[str]
    severity_hint: str
    is_mock: bool

MOCK_IMAGE_ANALYSIS = ImageAnalysisResponse(
    description=(
        "Dashboard photo detected: Engine temperature gauge reading in red zone "
        "(~108\u00b0C). Warning light active for coolant system. ECM display shows "
        "fault code 151 (Engine Coolant Temp HIGH \u2013 Critical)."
    ),
    detected_codes=["151"],
    severity_hint="critical",
    is_mock=True,
)

VISION_PROMPT = (
    "Look at this image carefully and describe exactly what you see.\n"
    "This is from a diesel engine technician in the field.\n\n"
    "Rules:\n"
    "- Describe the ACTUAL objects visible: sensor, gauge, hose, wiring, dashboard, error screen, etc.\n"
    "- ONLY list fault codes or error numbers if you can literally read them in the image. "
    "If no codes are visible, use an empty list [].\n"
    "- Assess severity based on what you actually see, not assumptions.\n"
    "- If unsure, say so. Do NOT make up information.\n\n"
    "Respond with ONLY a JSON object, no other text:\n"
    '{"description": "what you actually see", "detected_codes": [], "severity_hint": "low"}'
)

import re as _re

_FAULT_CODE_RE = _re.compile(r"\b(\d{2,4})\b")
_SEVERITY_KEYWORDS = {
    "critical": ["critical", "danger", "emergency", "red zone", "stop", "shut down", "overheating"],
    "high": ["high", "warning", "severe", "alarm", "exceed"],
    "medium": ["medium", "moderate", "caution", "elevated"],
    "low": ["low", "normal", "minor", "info"],
}


def _extract_severity(text: str) -> str:
    lower = text.lower()
    for level in ("critical", "high", "medium", "low"):
        if any(kw in lower for kw in _SEVERITY_KEYWORDS[level]):
            return level
    return "medium"


def _extract_codes_from_text(text: str) -> list[str]:
    """Pull plausible Cummins/J1939 fault codes (2-4 digit numbers) from freeform text."""
    candidates = _FAULT_CODE_RE.findall(text)
    # Filter to codes in ranges that Cummins/J1939 actually uses (roughly 100-9999)
    return [c for c in dict.fromkeys(candidates) if 100 <= int(c) <= 9999]


@app.post("/analyze-image", response_model=ImageAnalysisResponse)
def analyze_image(req: ImageAnalysisRequest):
    """
    Analyze a technician-submitted photo using a vision model (LLaVA via Ollama).
    Falls back to a realistic mock analysis when the vision model is unavailable.
    """
    import json as _json

    prompt = VISION_PROMPT
    if req.context:
        prompt += f"\n\nAdditional context from the technician: {req.context}"

    try:
        raw = generate_vision(prompt=prompt, image_base64=req.image_base64)

        try:
            cleaned = raw.strip()
            if cleaned.startswith("```"):
                cleaned = cleaned.split("\n", 1)[-1].rsplit("```", 1)[0].strip()
            parsed = _json.loads(cleaned)
            return ImageAnalysisResponse(
                description=parsed.get("description", raw[:800]),
                detected_codes=parsed.get("detected_codes", []),
                severity_hint=parsed.get("severity_hint", "medium"),
                is_mock=False,
            )
        except (_json.JSONDecodeError, ValueError):
            return ImageAnalysisResponse(
                description=raw[:800],
                detected_codes=_extract_codes_from_text(raw),
                severity_hint=_extract_severity(raw),
                is_mock=False,
            )
    except OllamaError:
        return MOCK_IMAGE_ANALYSIS
