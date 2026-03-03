from __future__ import annotations

from pydantic import BaseModel, Field


class TicketStoryResponse(BaseModel):
    ticket_id: str
    workflow_id: str
    headline: str
    summary: str
    key_findings: list[str] = Field(default_factory=list)
    safety_posture: str
    decision_trace: list[str] = Field(default_factory=list)
    recommended_next_action: str
    confidence_statement: str
