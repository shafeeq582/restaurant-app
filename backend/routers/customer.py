from decimal import Decimal
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from sqlalchemy.orm import selectinload
from database import get_db
from models import Table, MenuItem, Order, OrderItem, Alert, Restaurant
from schemas import (
    MenuItemOut, CustomerOrderCreate, CustomerAlertCreate, OrderOut
)
from websocket import manager

router = APIRouter(prefix="/customer", tags=["customer"])


async def _get_table(qr_token: str, db: AsyncSession) -> Table:
    result = await db.execute(
        select(Table).where(Table.qr_token == qr_token)
    )
    table = result.scalar_one_or_none()
    if not table:
        raise HTTPException(status_code=404, detail="Invalid QR code")
    return table


@router.get("/{qr_token}/menu")
async def get_menu_by_qr(qr_token: str, db: AsyncSession = Depends(get_db)):
    table = await _get_table(qr_token, db)

    # Get restaurant info
    rest_result = await db.execute(
        select(Restaurant).where(Restaurant.id == table.restaurant_id)
    )
    restaurant = rest_result.scalar_one_or_none()

    items_result = await db.execute(
        select(MenuItem)
        .where(
            MenuItem.restaurant_id == table.restaurant_id,
            MenuItem.available == True,
        )
        .order_by(MenuItem.category, MenuItem.name)
    )
    items = items_result.scalars().all()

    return {
        "restaurant": {
            "id": str(restaurant.id),
            "name": restaurant.name,
            "logo_url": restaurant.logo_url,
        },
        "table": {
            "id": str(table.id),
            "number": table.number,
            "capacity": table.capacity,
        },
        "menu": [
            {
                "id": str(i.id),
                "name": i.name,
                "category": i.category,
                "price": float(i.price),
                "description": i.description,
                "image_url": i.image_url,
            }
            for i in items
        ],
    }


@router.post("/{qr_token}/order", status_code=201)
async def place_order_by_qr(
    qr_token: str,
    data: CustomerOrderCreate,
    db: AsyncSession = Depends(get_db),
):
    table = await _get_table(qr_token, db)

    total = Decimal("0.00")
    order_items_data = []
    for oi in data.items:
        mi_result = await db.execute(
            select(MenuItem).where(
                MenuItem.id == oi.menu_item_id,
                MenuItem.restaurant_id == table.restaurant_id,
                MenuItem.available == True,
            )
        )
        mi = mi_result.scalar_one_or_none()
        if not mi:
            raise HTTPException(status_code=400, detail=f"Item {oi.menu_item_id} not available")
        total += mi.price * oi.quantity
        order_items_data.append((mi, oi.quantity))

    order = Order(
        restaurant_id=table.restaurant_id,
        table_id=table.id,
        placed_by=None,
        total=total,
        note=data.note,
    )
    db.add(order)
    await db.flush()

    for mi, qty in order_items_data:
        db.add(OrderItem(
            order_id=order.id,
            menu_item_id=mi.id,
            name=mi.name,
            price=mi.price,
            quantity=qty,
        ))

    table.status = "occupied"
    await db.commit()

    await manager.broadcast(
        str(table.restaurant_id),
        "new_order",
        {"order_id": str(order.id), "table_number": table.number}
    )
    return {"order_id": str(order.id), "total": float(total), "status": "pending"}


@router.post("/{qr_token}/alert", status_code=201)
async def call_waiter(
    qr_token: str,
    data: CustomerAlertCreate,
    db: AsyncSession = Depends(get_db),
):
    table = await _get_table(qr_token, db)

    alert = Alert(
        restaurant_id=table.restaurant_id,
        table_id=table.id,
        message=data.message,
    )
    db.add(alert)
    table.alert_active = True
    await db.commit()
    await db.refresh(alert)

    await manager.broadcast(
        str(table.restaurant_id),
        "customer_alert",
        {"table_id": str(table.id), "table_number": table.number, "message": data.message}
    )
    return {"ok": True, "alert_id": str(alert.id)}
