import logging
from .database import Base, engine
from . import models  # noqa: F401 — imports DecisionLog, ServiceTicket, ApprovalRecord

logger = logging.getLogger(__name__)


def init_db() -> None:
    try:
        Base.metadata.create_all(bind=engine)
        logger.info("Database tables created / verified OK.")
    except Exception as exc:
        logger.warning(
            "Could not initialise DB tables (backend will still start): %s", exc
        )
