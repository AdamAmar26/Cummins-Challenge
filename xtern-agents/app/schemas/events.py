from __future__ import annotations

from datetime import datetime
from typing import Any

from pydantic import BaseModel, Field


class WorkflowEventView(BaseModel):
    event_id: int
    workflow_id: str
    ticket_id: str
    event_type: str
    agent_name: str | None = None
    stage: str
    timestamp: datetime
    started_at: datetime | None = None
    ended_at: datetime | None = None
    duration_ms: int | None = None
    confidence: float | None = None
    risk_level: str | None = None
    reason_codes: list[str] = Field(default_factory=list)
    payload: dict[str, Any] = Field(default_factory=dict)


class WorkflowTimelineResponse(BaseModel):
    workflow_id: str
    ticket_id: str
    events: list[WorkflowEventView] = Field(default_factory=list)


class WorkflowStatusResponse(BaseModel):
    workflow_id: str
    ticket_id: str
    current_stage: str
    last_event_type: str
    state: str
    started_at: datetime | None = None
    updated_at: datetime | None = None
    duration_ms: int | None = None
    eta_seconds: int | None = None
