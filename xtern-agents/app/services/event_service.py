from __future__ import annotations

import json
from datetime import datetime, timezone
from typing import Any

from sqlalchemy import desc
from sqlalchemy.orm import Session

from app.db.models import WorkflowEvent
from app.schemas.events import WorkflowEventView, WorkflowStatusResponse


def emit_workflow_event(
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
    payload: dict[str, Any] | None = None,
) -> WorkflowEvent:
    ts = started_at or datetime.now(timezone.utc)
    entry = WorkflowEvent(
        workflow_id=workflow_id,
        ticket_id=ticket_id,
        timestamp=ts,
        event_type=event_type,
        agent_name=agent_name,
        stage=stage,
        started_at=started_at,
        ended_at=ended_at,
        duration_ms=duration_ms,
        confidence=confidence,
        risk_level=risk_level,
        reason_codes_json=json.dumps(reason_codes or [], ensure_ascii=False),
        payload_json=json.dumps(payload or {}, ensure_ascii=False),
    )
    db.add(entry)
    db.commit()
    db.refresh(entry)
    return entry


def _safe_json(raw: str, default):
    try:
        return json.loads(raw) if raw else default
    except json.JSONDecodeError:
        return default


def row_to_event_view(row: WorkflowEvent) -> WorkflowEventView:
    return WorkflowEventView(
        event_id=row.id,
        workflow_id=row.workflow_id,
        ticket_id=row.ticket_id,
        event_type=row.event_type,
        agent_name=row.agent_name,
        stage=row.stage,
        timestamp=row.timestamp,
        started_at=row.started_at,
        ended_at=row.ended_at,
        duration_ms=row.duration_ms,
        confidence=row.confidence,
        risk_level=row.risk_level,
        reason_codes=_safe_json(row.reason_codes_json, []),
        payload=_safe_json(row.payload_json, {}),
    )


def get_workflow_events(db: Session, workflow_id: str) -> list[WorkflowEventView]:
    rows = (
        db.query(WorkflowEvent)
        .filter(WorkflowEvent.workflow_id == workflow_id)
        .order_by(WorkflowEvent.timestamp.asc(), WorkflowEvent.id.asc())
        .all()
    )
    return [row_to_event_view(r) for r in rows]


def latest_workflow_id_for_ticket(db: Session, ticket_id: str) -> str | None:
    row = (
        db.query(WorkflowEvent.workflow_id)
        .filter(WorkflowEvent.ticket_id == ticket_id)
        .order_by(desc(WorkflowEvent.timestamp), desc(WorkflowEvent.id))
        .first()
    )
    if row:
        return row[0]
    return None


def get_workflow_status(db: Session, workflow_id: str) -> WorkflowStatusResponse | None:
    rows = (
        db.query(WorkflowEvent)
        .filter(WorkflowEvent.workflow_id == workflow_id)
        .order_by(WorkflowEvent.timestamp.asc(), WorkflowEvent.id.asc())
        .all()
    )
    if not rows:
        return None

    first = rows[0]
    last = rows[-1]
    state = "running"
    if last.event_type == "WORKFLOW_COMPLETED":
        state = "completed"
    elif last.event_type == "AGENT_FAILED":
        state = "failed"

    duration_ms = None
    if first.started_at and last.ended_at:
        duration_ms = int((last.ended_at - first.started_at).total_seconds() * 1000)
    elif first.started_at:
        duration_ms = int((datetime.now(timezone.utc) - first.started_at).total_seconds() * 1000)

    return WorkflowStatusResponse(
        workflow_id=workflow_id,
        ticket_id=last.ticket_id,
        current_stage=last.stage,
        last_event_type=last.event_type,
        state=state,
        started_at=first.started_at or first.timestamp,
        updated_at=last.ended_at or last.timestamp,
        duration_ms=duration_ms,
        eta_seconds=None,
    )


def recent_workflow_completion_metrics(db: Session, limit: int = 10) -> tuple[datetime | None, float | None]:
    rows = (
        db.query(WorkflowEvent)
        .filter(WorkflowEvent.event_type == "WORKFLOW_COMPLETED")
        .order_by(desc(WorkflowEvent.timestamp), desc(WorkflowEvent.id))
        .limit(limit)
        .all()
    )
    if not rows:
        return None, None

    last_at = rows[0].timestamp
    durations = [r.duration_ms for r in rows if r.duration_ms is not None]
    avg_duration = (sum(durations) / len(durations)) if durations else None
    return last_at, avg_duration
