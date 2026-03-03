from __future__ import annotations

from datetime import datetime

from pydantic import BaseModel


class HealthDetailedResponse(BaseModel):
    status: str
    version: str
    db_ok: bool
    ollama_ok: bool
    kb_loaded: bool
    ws_connected_clients: int
    last_workflow_at: datetime | None = None
    avg_workflow_duration_ms_10: float | None = None
    fallback_mode_enabled: bool


class WarmupResponse(BaseModel):
    status: str
    fallback_mode_enabled: bool
    ollama_ok: bool
    kb_loaded: bool
    warmup_ms: int
