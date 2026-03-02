from pydantic import BaseModel, Field
from typing import Dict, Any, List, Optional


class ApprovalRequest(BaseModel):
    supervisor_id: str = Field(..., description="Supervisor unique identifier")
    supervisor_name: str = Field(..., description="Supervisor display name")
    action: str = Field(..., description="approved | denied | info_requested")
    notes: Optional[str] = Field(None, description="Approval notes visible to field tech")


class TicketCreate(BaseModel):
    ticket_id: Optional[str] = Field(None, description="Client-supplied ID; server generates one if absent")
    workflow_id: Optional[str] = Field(None)
    issue_text: str = Field(..., description="Technician-reported issue description")
    evidence: Dict[str, Any] = Field(default_factory=dict)
    location_context: Optional[str] = None
    priority: str = Field("medium", description="low | medium | high")
    assigned_tech: Optional[str] = None
    offline_created: bool = Field(False, description="True when ticket was created while offline")


class TicketUpdate(BaseModel):
    status: Optional[str] = None
    evidence: Optional[Dict[str, Any]] = None
    assigned_supervisor: Optional[str] = None
    priority: Optional[str] = None


class OfflineMutation(BaseModel):
    operation: str = Field(..., description="create_ticket | update_ticket | add_evidence")
    payload: Dict[str, Any]
    client_timestamp: str = Field(..., description="ISO-8601 timestamp from the device clock")
    local_id: str = Field(..., description="Client-side UUID for tracking reconciliation result")


class ReconcileRequest(BaseModel):
    mutations: List[OfflineMutation]
    device_id: str = Field("unknown", description="Device identifier for conflict tracking")
