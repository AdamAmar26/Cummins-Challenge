from sqlalchemy import Column, Integer, String, Float, Boolean, DateTime, Text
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

    status = Column(String, default="logged")  # logged/pending_approval/approved/denied
    human_approver = Column(String, nullable=True)
    notes = Column(Text, nullable=True)