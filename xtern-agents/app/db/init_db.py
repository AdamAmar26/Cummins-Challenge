from .database import engine, Base
from . import models  # noqa: F401

def init_db() -> None:
    Base.metadata.create_all(bind=engine)