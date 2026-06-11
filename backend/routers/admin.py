import uuid
from decimal import Decimal
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func
from database import get_db
from models import Restaurant, Admin, Order, Transaction, User
from schemas import AdminRestaurantOut, PlatformStats
from dependencies import get_super_admin

router = APIRouter(prefix="/admin", tags=["admin"])


@router.get("/stats", response_model=PlatformStats)
async def platform_stats(
    db: AsyncSession = Depends(get_db),
    _: Admin = Depends(get_super_admin),
):
    total_r = (await db.execute(select(func.count(Restaurant.id)))).scalar() or 0
    active_r = (await db.execute(
        select(func.count(Restaurant.id)).where(Restaurant.is_active == True)
    )).scalar() or 0
    total_rev = (await db.execute(
        select(func.coalesce(func.sum(Transaction.amount), 0))
        .where(Transaction.type == "income")
    )).scalar() or Decimal("0")
    total_orders = (await db.execute(select(func.count(Order.id)))).scalar() or 0

    return PlatformStats(
        total_restaurants=total_r,
        active_restaurants=active_r,
        total_revenue=total_rev,
        total_orders=total_orders,
    )


@router.get("/restaurants", response_model=list[AdminRestaurantOut])
async def list_all_restaurants(
    db: AsyncSession = Depends(get_db),
    _: Admin = Depends(get_super_admin),
):
    result = await db.execute(select(Restaurant).order_by(Restaurant.created_at.desc()))
    return result.scalars().all()


@router.get("/restaurants/{restaurant_id}", response_model=AdminRestaurantOut)
async def get_restaurant(
    restaurant_id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
    _: Admin = Depends(get_super_admin),
):
    result = await db.execute(select(Restaurant).where(Restaurant.id == restaurant_id))
    restaurant = result.scalar_one_or_none()
    if not restaurant:
        raise HTTPException(status_code=404, detail="Not found")
    return restaurant


@router.put("/restaurants/{restaurant_id}")
async def update_restaurant_admin(
    restaurant_id: uuid.UUID,
    plan: str | None = None,
    is_active: bool | None = None,
    db: AsyncSession = Depends(get_db),
    _: Admin = Depends(get_super_admin),
):
    result = await db.execute(select(Restaurant).where(Restaurant.id == restaurant_id))
    restaurant = result.scalar_one_or_none()
    if not restaurant:
        raise HTTPException(status_code=404, detail="Not found")
    if plan is not None:
        restaurant.plan = plan
    if is_active is not None:
        restaurant.is_active = is_active
    await db.commit()
    return {"ok": True}
