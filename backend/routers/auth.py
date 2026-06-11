import uuid
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from database import get_db
from models import Admin, Restaurant, User
from schemas import (
    RegisterRequest, LoginRequest, TokenResponse,
    RefreshRequest, UserOut
)
from auth import hash_password, verify_password, create_access_token, create_refresh_token, verify_token
from dependencies import get_current_user

router = APIRouter(prefix="/auth", tags=["auth"])


@router.post("/register", response_model=TokenResponse, status_code=201)
async def register(data: RegisterRequest, db: AsyncSession = Depends(get_db)):
    # Check email uniqueness in admins
    existing = await db.execute(select(Admin).where(Admin.email == data.email))
    if existing.scalar_one_or_none():
        raise HTTPException(status_code=400, detail="Email already registered")

    # Also check users table
    existing_user = await db.execute(select(User).where(User.email == data.email))
    if existing_user.scalar_one_or_none():
        raise HTTPException(status_code=400, detail="Email already registered")

    admin = Admin(
        name=data.name,
        email=data.email,
        password_hash=hash_password(data.password),
    )
    db.add(admin)
    await db.flush()  # get admin.id

    restaurant = Restaurant(
        name=data.restaurant_name,
        owner_id=admin.id,
        address=data.restaurant_address,
        phone=data.restaurant_phone,
    )
    db.add(restaurant)
    await db.flush()

    # Also create a User record with owner role so they can use the staff-facing endpoints
    owner_user = User(
        restaurant_id=restaurant.id,
        name=data.name,
        email=data.email,
        password_hash=admin.password_hash,
        role="owner",
    )
    db.add(owner_user)
    await db.commit()

    token_data = {
        "admin_id": str(admin.id),
        "user_id": str(owner_user.id),
        "role": "owner",
        "restaurant_id": str(restaurant.id),
    }
    return TokenResponse(
        access_token=create_access_token(token_data),
        refresh_token=create_refresh_token(token_data),
    )


@router.post("/login", response_model=TokenResponse)
async def login(data: LoginRequest, db: AsyncSession = Depends(get_db)):
    # Try users table first (waiter/chef/owner)
    result = await db.execute(select(User).where(User.email == data.email))
    user = result.scalar_one_or_none()

    if user and verify_password(data.password, user.password_hash):
        if not user.is_active:
            raise HTTPException(status_code=403, detail="Account deactivated")
        token_data = {
            "user_id": str(user.id),
            "role": user.role,
            "restaurant_id": str(user.restaurant_id),
        }
        # If owner, also include admin_id
        if user.role == "owner":
            admin_result = await db.execute(select(Admin).where(Admin.email == data.email))
            admin = admin_result.scalar_one_or_none()
            if admin:
                token_data["admin_id"] = str(admin.id)

        return TokenResponse(
            access_token=create_access_token(token_data),
            refresh_token=create_refresh_token(token_data),
        )

    # Try admins table (super admin login)
    admin_result = await db.execute(select(Admin).where(Admin.email == data.email))
    admin = admin_result.scalar_one_or_none()
    if admin and verify_password(data.password, admin.password_hash):
        token_data = {
            "admin_id": str(admin.id),
            "role": "super_admin",
        }
        return TokenResponse(
            access_token=create_access_token(token_data),
            refresh_token=create_refresh_token(token_data),
        )

    raise HTTPException(status_code=401, detail="Invalid email or password")


@router.post("/refresh", response_model=TokenResponse)
async def refresh_token(data: RefreshRequest):
    payload = verify_token(data.refresh_token, "refresh")
    if not payload:
        raise HTTPException(status_code=401, detail="Invalid refresh token")

    new_data = {k: v for k, v in payload.items() if k not in ("exp", "type")}
    return TokenResponse(
        access_token=create_access_token(new_data),
        refresh_token=create_refresh_token(new_data),
    )


@router.get("/me", response_model=UserOut)
async def me(current_user: User = Depends(get_current_user)):
    return current_user
