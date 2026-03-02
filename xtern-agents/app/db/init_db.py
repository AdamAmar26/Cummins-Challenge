from .database import Base, engine
from . import models  # noqa: F401 — imports DecisionLog, ServiceTicket, ApprovalRecord


def init_db() -> None:
    Base.metadata.create_all(bind=engine)
