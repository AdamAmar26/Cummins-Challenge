from sqlalchemy import Column, Integer, String, Float, Boolean, DateTime, Text, ForeignKey
from sqlalchemy.sql import func
from .database import Base


class DecisionLog(Base):
    __tablename__ = "decision_logs"

    id = Column(Integer, primary_key=True, index=True)
    timestamp = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)

    workflow_id = Column(String, index=True, nullable=False)
    ticket_id = Column(String, index=True, nullable=False)

    agent_name = Column(String, index=True, nullable=False)
    agent_version = Column(String, nullable=True)

    input_json = Column(Text, nullable=False)
    output_json = Column(Text, nullable=False)

    confidence = Column(Float, nullable=True)
    escalation_required = Column(Boolean, default=False)

    # logged / pending_approval / approved / denied / info_requested
    status = Column(String, default="logged")
    human_approver = Column(String, nullable=True)
    notes = Column(Text, nullable=True)


class ServiceTicket(Base):
    """Persistent service ticket record created for every field workflow."""
    __tablename__ = "service_tickets"

    id = Column(Integer, primary_key=True, index=True)
    ticket_id = Column(String, unique=True, index=True, nullable=False)
    workflow_id = Column(String, index=True, nullable=False)

    # DRAFT | COLLECTING_EVIDENCE | TRIAGING | PENDING_APPROVAL | APPROVED | IN_PROGRESS | RESOLVED
    status = Column(String, default="DRAFT", index=True)
    priority = Column(String, default="medium")   # low | medium | high

    issue_text = Column(Text, nullable=False)
    location_context = Column(String, nullable=True)

    assigned_tech = Column(String, nullable=True)
    assigned_supervisor = Column(String, nullable=True)

    evidence_json = Column(Text, default="{}")

    offline_created = Column(Boolean, default=False)
    connectivity_status = Column(String, nullable=True)

    # Extended fields for telematics and predictive maintenance
    equipment_id = Column(String, index=True, nullable=True)
    source = Column(String, default="manual", nullable=True)  # manual | telematics | api

    # Triage outputs cached for analytics and memory service
    triage_risk_level = Column(String, nullable=True)
    triage_confidence = Column(Float, nullable=True)

    created_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    updated_at = Column(DateTime(timezone=True), nullable=True)
    synced_at = Column(DateTime(timezone=True), nullable=True)


class ApprovalRecord(Base):
    """Immutable record of every human approval / denial action."""
    __tablename__ = "approval_records"

    id = Column(Integer, primary_key=True, index=True)
    decision_log_id = Column(Integer, ForeignKey("decision_logs.id"), nullable=False)
    ticket_id = Column(String, index=True, nullable=False)

    supervisor_id = Column(String, nullable=False)
    supervisor_name = Column(String, nullable=False)

    # approved | denied | info_requested
    action = Column(String, nullable=False)
    notes = Column(Text, nullable=True)

    created_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)


class WorkflowEvent(Base):
    """Persisted workflow telemetry events for replay and analytics."""
    __tablename__ = "workflow_events"

    id = Column(Integer, primary_key=True, index=True)
    timestamp = Column(DateTime(timezone=True), server_default=func.now(), nullable=False, index=True)

    workflow_id = Column(String, index=True, nullable=False)
    ticket_id = Column(String, index=True, nullable=False)

    event_type = Column(String, index=True, nullable=False)
    agent_name = Column(String, index=True, nullable=True)
    stage = Column(String, index=True, nullable=False)

    started_at = Column(DateTime(timezone=True), nullable=True)
    ended_at = Column(DateTime(timezone=True), nullable=True)
    duration_ms = Column(Integer, nullable=True)

    confidence = Column(Float, nullable=True)
    risk_level = Column(String, nullable=True)
    reason_codes_json = Column(Text, default="[]", nullable=False)
    payload_json = Column(Text, default="{}", nullable=False)
