import uuid
from datetime import datetime, timezone
from decimal import Decimal
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from sqlalchemy.orm import selectinload
from database import get_db
from models import Order, OrderItem, MenuItem, Table, Transaction
from schemas import OrderCreate, OrderStatusUpdate, OrderOut
from dependencies import get_current_user, require_role
from models import User
from websocket import manager

router = APIRouter(prefix="/orders", tags=["orders"])


@router.get("/", response_model=list[OrderOut])
async def list_orders(
    status: str | None = Query(None),
    table_id: uuid.UUID | None = Query(None),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    q = (
        select(Order)
        .options(selectinload(Order.items))
        .where(Order.restaurant_id == current_user.restaurant_id)
        .order_by(Order.created_at.desc())
    )
    if status:
        q = q.where(Order.status == status)
    if table_id:
        q = q.where(Order.table_id == table_id)

    result = await db.execute(q)
    return result.scalars().all()


@router.post("/", response_model=OrderOut, status_code=201)
async def create_order(
    data: OrderCreate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_role("owner", "waiter")),
):
    # Validate table
    table_result = await db.execute(
        select(Table).where(
            Table.id == data.table_id,
            Table.restaurant_id == current_user.restaurant_id
        )
    )
    table = table_result.scalar_one_or_none()
    if not table:
        raise HTTPException(status_code=404, detail="Table not found")

    # Fetch menu items
    total = Decimal("0.00")
    order_items_data = []
    for oi in data.items:
        mi_result = await db.execute(
            select(MenuItem).where(
                MenuItem.id == oi.menu_item_id,
                MenuItem.restaurant_id == current_user.restaurant_id,
                MenuItem.available == True,
            )
        )
        mi = mi_result.scalar_one_or_none()
        if not mi:
            raise HTTPException(status_code=400, detail=f"Menu item {oi.menu_item_id} not available")
        subtotal = mi.price * oi.quantity
        total += subtotal
        order_items_data.append((mi, oi.quantity))

    order = Order(
        restaurant_id=current_user.restaurant_id,
        table_id=data.table_id,
        placed_by=current_user.id,
        total=total,
        note=data.note,
    )
    db.add(order)
    await db.flush()

    for mi, qty in order_items_data:
        oi = OrderItem(
            order_id=order.id,
            menu_item_id=mi.id,
            name=mi.name,
            price=mi.price,
            quantity=qty,
        )
        db.add(oi)

    # Mark table occupied
    table.status = "occupied"
    await db.commit()

    # Reload with items
    result = await db.execute(
        select(Order).options(selectinload(Order.items)).where(Order.id == order.id)
    )
    order = result.scalar_one()

    await manager.broadcast(
        str(current_user.restaurant_id),
        "new_order",
        {"order_id": str(order.id), "table_number": table.number}
    )
    return order


@router.put("/{order_id}/status", response_model=OrderOut)
async def update_order_status(
    order_id: uuid.UUID,
    data: OrderStatusUpdate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    valid_statuses = {"pending", "preparing", "ready", "served", "paid", "cancelled"}
    if data.status not in valid_statuses:
        raise HTTPException(status_code=400, detail="Invalid status")

    result = await db.execute(
        select(Order)
        .options(selectinload(Order.items))
        .where(Order.id == order_id, Order.restaurant_id == current_user.restaurant_id)
    )
    order = result.scalar_one_or_none()
    if not order:
        raise HTTPException(status_code=404, detail="Order not found")

    order.status = data.status
    order.updated_at = datetime.now(timezone.utc)

    # Auto-create transaction when paid
    if data.status == "paid":
        tx = Transaction(
            restaurant_id=current_user.restaurant_id,
            order_id=order.id,
            amount=order.total,
            type="income",
            description=f"Order payment for table",
        )
        db.add(tx)

    await db.commit()
    await db.refresh(order)

    await manager.broadcast(
        str(current_user.restaurant_id),
        "order_status_changed",
        {"order_id": str(order_id), "status": data.status}
    )
    return order


@router.delete("/{order_id}", status_code=204)
async def cancel_order(
    order_id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_role("owner", "waiter")),
):
    result = await db.execute(
        select(Order).where(
            Order.id == order_id,
            Order.restaurant_id == current_user.restaurant_id
        )
    )
    order = result.scalar_one_or_none()
    if not order:
        raise HTTPException(status_code=404, detail="Order not found")
    order.status = "cancelled"
    await db.commit()
