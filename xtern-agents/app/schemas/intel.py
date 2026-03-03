from __future__ import annotations

from datetime import datetime

from pydantic import BaseModel, Field

from app.schemas.views import PendingApprovalView


class PendingApprovalIntelView(PendingApprovalView):
    priority_score: float
    urgency_tier: str
    sla_due_at: datetime | None = None
    sla_minutes_remaining: int | None = None
    ranking_reasons: list[str] = Field(default_factory=list)
    age_minutes: int = 0
