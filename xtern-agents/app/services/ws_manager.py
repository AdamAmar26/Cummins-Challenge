import json
from typing import Dict
from fastapi import WebSocket


class ConnectionManager:
    """
    Tracks active WebSocket connections keyed by client_id.
    Each connection carries a role tag ('tech' or 'supervisor') enabling
    targeted broadcasts without polling.
    """

    def __init__(self) -> None:
        self._connections: Dict[str, WebSocket] = {}
        self._roles: Dict[str, str] = {}

    async def connect(self, websocket: WebSocket, client_id: str, role: str = "tech") -> None:
        await websocket.accept()
        self._connections[client_id] = websocket
        self._roles[client_id] = role

    def disconnect(self, client_id: str) -> None:
        self._connections.pop(client_id, None)
        self._roles.pop(client_id, None)

    async def send_to(self, client_id: str, message: dict) -> None:
        ws = self._connections.get(client_id)
        if ws:
            try:
                await ws.send_text(json.dumps(message))
            except Exception:
                self.disconnect(client_id)

    async def broadcast_to_role(self, role: str, message: dict) -> None:
        targets = [cid for cid, r in self._roles.items() if r == role]
        for client_id in targets:
            await self.send_to(client_id, message)

    async def broadcast_all(self, message: dict) -> None:
        for client_id in list(self._connections.keys()):
            await self.send_to(client_id, message)

    @property
    def connected_count(self) -> int:
        return len(self._connections)


# Module-level singleton shared across all FastAPI routes
ws_manager = ConnectionManager()
