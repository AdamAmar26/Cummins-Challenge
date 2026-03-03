from __future__ import annotations

from datetime import datetime
from pydantic import BaseModel, Field


class TimeSeriesPoint(BaseModel):
    bucket_start: datetime
    value: float


class ConfidenceBin(BaseModel):
    label: str
    count: int


class NamedCount(BaseModel):
    name: str
    count: int


class AgentPerformanceRow(BaseModel):
    agent_name: str
    runs: int
    p50_duration_ms: int | None = None
    p95_duration_ms: int | None = None


class WorkflowModeStats(BaseModel):
    source_mode: str
    runs: int


class AnalyticsOverviewResponse(BaseModel):
    window: str
    bucket: str
    escalations: list[TimeSeriesPoint] = Field(default_factory=list)
    approval_turnaround_minutes: list[TimeSeriesPoint] = Field(default_factory=list)
    confidence_pct: list[TimeSeriesPoint] = Field(default_factory=list)
    resolved_tickets: list[TimeSeriesPoint] = Field(default_factory=list)
    confidence_histogram: list[ConfidenceBin] = Field(default_factory=list)
    risk_distribution: list[NamedCount] = Field(default_factory=list)
    reason_code_frequency: list[NamedCount] = Field(default_factory=list)
    agent_performance: list[AgentPerformanceRow] = Field(default_factory=list)
    workflow_mode_stats: list[WorkflowModeStats] = Field(default_factory=list)


class EscalationHotspotsResponse(BaseModel):
    window: str
    top_reason_codes: list[NamedCount] = Field(default_factory=list)
    top_locations: list[NamedCount] = Field(default_factory=list)


class AgentPerformanceResponse(BaseModel):
    window: str
    agents: list[AgentPerformanceRow] = Field(default_factory=list)


class ApprovalSlaPoint(BaseModel):
    bucket_start: datetime
    avg_minutes: float
    breaches: int
    approvals: int


class ApprovalSlaResponse(BaseModel):
    window: str
    bucket: str
    points: list[ApprovalSlaPoint] = Field(default_factory=list)
