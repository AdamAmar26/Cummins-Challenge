from pydantic import BaseModel, Field
from typing import List, Dict, Any, Optional

class EvidenceOutput(BaseModel):
    missing_evidence: List[str] = Field(default_factory=list)
    steps: List[str] = Field(default_factory=list)
    stop_and_escalate_if: List[str] = Field(default_factory=list)

class TriageOutput(BaseModel):
    suspected_root_causes: List[str] = Field(default_factory=list)
    risk_level: str = Field(..., pattern="^(low|medium|high)$")
    recommended_next_steps: List[str] = Field(default_factory=list)
    confidence: float = Field(..., ge=0.0, le=1.0)
    safety_notes: List[str] = Field(default_factory=list)

class EscalationOutput(BaseModel):
    escalation_required: bool
    reason_codes: List[str] = Field(default_factory=list)
    required_role: str = Field("none")
    approval_required_for_actions: List[str] = Field(default_factory=list)

class WorkflowRunOutput(BaseModel):
    evidence: Optional[EvidenceOutput] = None
    triage: Optional[TriageOutput] = None
    escalation: EscalationOutput
    status: str
    next_action: str