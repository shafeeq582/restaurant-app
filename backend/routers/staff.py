import uuid
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from database import get_db
from models import User
from schemas import StaffCreate, StaffOut
from dependencies import require_role
from auth import hash_password

router = APIRouter(prefix="/staff", tags=["staff"])


@router.get("/", response_model=list[StaffOut])
async def list_staff(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_role("owner")),
):
    result = await db.execute(
        select(User).where(
            User.restaurant_id == current_user.restaurant_id,
            User.role.in_(["waiter", "chef"]),
        )
    )
    return result.scalars().all()


@router.post("/", response_model=StaffOut, status_code=201)
async def create_staff(
    data: StaffCreate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_role("owner")),
):
    existing = await db.execute(select(User).where(User.email == data.email))
    if existing.scalar_one_or_none():
        raise HTTPException(status_code=400, detail="Email already in use")

    user = User(
        restaurant_id=current_user.restaurant_id,
        name=data.name,
        email=data.email,
        password_hash=hash_password(data.password),
        role=data.role,
    )
    db.add(user)
    await db.commit()
    await db.refresh(user)
    return user


@router.delete("/{staff_id}", status_code=204)
async def remove_staff(
    staff_id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_role("owner")),
):
    result = await db.execute(
        select(User).where(
            User.id == staff_id,
            User.restaurant_id == current_user.restaurant_id,
            User.role.in_(["waiter", "chef"]),
        )
    )
    user = result.scalar_one_or_none()
    if not user:
        raise HTTPException(status_code=404, detail="Staff member not found")
    user.is_active = False
    await db.commit()
