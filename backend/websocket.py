import json
import asyncio
from typing import Dict, List
from fastapi import WebSocket
from auth import verify_token


class ConnectionManager:
    def __init__(self):
        # restaurant_id (str) -> list of WebSocket connections
        self._connections: Dict[str, List[WebSocket]] = {}

    def _key(self, restaurant_id: str) -> str:
        return str(restaurant_id)

    async def connect(self, websocket: WebSocket, restaurant_id: str):
        await websocket.accept()
        key = self._key(restaurant_id)
        if key not in self._connections:
            self._connections[key] = []
        self._connections[key].append(websocket)

    def disconnect(self, websocket: WebSocket, restaurant_id: str):
        key = self._key(restaurant_id)
        if key in self._connections:
            try:
                self._connections[key].remove(websocket)
            except ValueError:
                pass
            if not self._connections[key]:
                del self._connections[key]

    async def broadcast(self, restaurant_id: str, event: str, data: dict):
        key = self._key(restaurant_id)
        if key not in self._connections:
            return
        message = json.dumps({"event": event, "data": data})
        dead = []
        for ws in self._connections[key]:
            try:
                await ws.send_text(message)
            except Exception:
                dead.append(ws)
        for ws in dead:
            self.disconnect(ws, restaurant_id)


manager = ConnectionManager()
