from __future__ import annotations

from pydantic import BaseModel


class DemoFallbackStatus(BaseModel):
    fallback_mode_enabled: bool


class DemoFallbackToggleResponse(BaseModel):
    status: str
    fallback_mode_enabled: bool
