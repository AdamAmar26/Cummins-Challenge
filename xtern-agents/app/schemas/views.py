from __future__ import annotations

from datetime import datetime
from typing import Any, Optional

from pydantic import BaseModel, Field

from app.schemas.agent_outputs import (
    EscalationOutput,
    EvidenceOutput,
    KnowledgeAgentOutput,
    TriageOutput,
)


class SourceLogIds(BaseModel):
    knowledge: Optional[int] = None
    evidence: Optional[int] = None
    triage: Optional[int] = None
    escalation: Optional[int] = None


class WorkflowAgentOutputs(BaseModel):
    knowledge: Optional[KnowledgeAgentOutput] = None
    evidence: Optional[EvidenceOutput] = None
    triage: Optional[TriageOutput] = None
    escalation: Optional[EscalationOutput] = None


class ApprovalSummary(BaseModel):
    total: int = 0
    latest_action: Optional[str] = None
    latest_supervisor: Optional[str] = None
    latest_at: Optional[datetime] = None


class PendingApprovalView(BaseModel):
    log: dict[str, Any]
    ticket: Optional[dict[str, Any]] = None
    knowledge: Optional[KnowledgeAgentOutput] = None
    evidence: Optional[EvidenceOutput] = None
    triage: Optional[TriageOutput] = None
    escalation: Optional[EscalationOutput] = None
    source_log_ids: SourceLogIds = Field(default_factory=SourceLogIds)


class WorkflowLatestView(BaseModel):
    ticket: dict[str, Any]
    outputs: WorkflowAgentOutputs = Field(default_factory=WorkflowAgentOutputs)
    source_log_ids: SourceLogIds = Field(default_factory=SourceLogIds)
    last_decision_timestamp: Optional[datetime] = None
    approvals_summary: ApprovalSummary = Field(default_factory=ApprovalSummary)
    approvals: list[dict[str, Any]] = Field(default_factory=list)
