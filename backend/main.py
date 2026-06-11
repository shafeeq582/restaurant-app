from fastapi import FastAPI, WebSocket, WebSocketDisconnect, Query
from fastapi.middleware.cors import CORSMiddleware
from database import settings, engine, Base
from routers import auth, restaurants, tables, menu, orders, accounting, staff, alerts, customer, admin
from websocket import manager
from auth import verify_token

app = FastAPI(title="TableFlow API", version="1.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=[settings.FRONTEND_URL, "http://localhost:3000"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Include all routers
app.include_router(auth.router)
app.include_router(restaurants.router)
app.include_router(tables.router)
app.include_router(menu.router)
app.include_router(orders.router)
app.include_router(accounting.router)
app.include_router(staff.router)
app.include_router(alerts.router)
app.include_router(customer.router)
app.include_router(admin.router)


@app.on_event("startup")
async def startup():
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)


@app.get("/health")
async def health():
    return {"status": "ok"}


@app.websocket("/ws/{restaurant_id}")
async def websocket_endpoint(
    websocket: WebSocket,
    restaurant_id: str,
    token: str = Query(None),
):
    # Verify token before accepting connection
    if token:
        payload = verify_token(token, "access")
        if not payload or str(payload.get("restaurant_id")) != restaurant_id:
            await websocket.close(code=4001)
            return

    await manager.connect(websocket, restaurant_id)
    try:
        while True:
            # Keep connection alive; client sends pings
            data = await websocket.receive_text()
            if data == "ping":
                await websocket.send_text("pong")
    except WebSocketDisconnect:
        manager.disconnect(websocket, restaurant_id)
