from pydantic import BaseModel, Field
from typing import Dict, Any, Optional

class Ticket(BaseModel):
    workflow_id: str = Field(..., description="Unique workflow run id")
    ticket_id: str = Field(..., description="Service ticket id")
    issue_text: str = Field(..., description="Technician-reported issue")
    evidence: Dict[str, Any] = Field(default_factory=dict, description="Collected evidence (temps, codes, etc.)")
    location_context: Optional[str] = Field(None, description="Optional context (remote site, low connectivity, etc.)")
