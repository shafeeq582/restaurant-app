from pydantic import BaseModel, EmailStr, field_validator
from typing import Optional, List
from uuid import UUID
from datetime import datetime
from decimal import Decimal


# ── Auth ────────────────────────────────────────────────────────────────────

class RegisterRequest(BaseModel):
    name: str
    email: EmailStr
    password: str
    restaurant_name: str
    restaurant_address: Optional[str] = None
    restaurant_phone: Optional[str] = None

class LoginRequest(BaseModel):
    email: EmailStr
    password: str

class TokenResponse(BaseModel):
    access_token: str
    refresh_token: str
    token_type: str = "bearer"

class RefreshRequest(BaseModel):
    refresh_token: str

class UserOut(BaseModel):
    id: UUID
    name: str
    email: str
    role: str
    restaurant_id: Optional[UUID] = None
    is_active: bool

    model_config = {"from_attributes": True}


# ── Restaurant ───────────────────────────────────────────────────────────────

class RestaurantOut(BaseModel):
    id: UUID
    name: str
    address: Optional[str]
    phone: Optional[str]
    logo_url: Optional[str]
    plan: str
    is_active: bool
    created_at: datetime

    model_config = {"from_attributes": True}

class RestaurantUpdate(BaseModel):
    name: Optional[str] = None
    address: Optional[str] = None
    phone: Optional[str] = None
    logo_url: Optional[str] = None


# ── Tables ───────────────────────────────────────────────────────────────────

class TableCreate(BaseModel):
    number: int
    capacity: int

class TableUpdate(BaseModel):
    number: Optional[int] = None
    capacity: Optional[int] = None
    status: Optional[str] = None

class TableOut(BaseModel):
    id: UUID
    number: int
    capacity: int
    status: str
    qr_token: str
    alert_active: bool
    created_at: datetime

    model_config = {"from_attributes": True}


# ── Menu ─────────────────────────────────────────────────────────────────────

class MenuItemCreate(BaseModel):
    name: str
    category: Optional[str] = None
    price: Decimal
    quantity: int = 0
    description: Optional[str] = None
    image_url: Optional[str] = None
    available: bool = True

class MenuItemUpdate(BaseModel):
    name: Optional[str] = None
    category: Optional[str] = None
    price: Optional[Decimal] = None
    quantity: Optional[int] = None
    description: Optional[str] = None
    image_url: Optional[str] = None
    available: Optional[bool] = None

class MenuItemOut(BaseModel):
    id: UUID
    name: str
    category: Optional[str]
    price: Decimal
    quantity: int
    description: Optional[str]
    image_url: Optional[str]
    available: bool

    model_config = {"from_attributes": True}


# ── Orders ───────────────────────────────────────────────────────────────────

class OrderItemIn(BaseModel):
    menu_item_id: UUID
    quantity: int

class OrderCreate(BaseModel):
    table_id: UUID
    items: List[OrderItemIn]
    note: Optional[str] = None

class OrderStatusUpdate(BaseModel):
    status: str

class OrderItemOut(BaseModel):
    id: UUID
    menu_item_id: Optional[UUID]
    name: str
    price: Decimal
    quantity: int

    model_config = {"from_attributes": True}

class OrderOut(BaseModel):
    id: UUID
    table_id: Optional[UUID]
    status: str
    total: Decimal
    note: Optional[str]
    created_at: datetime
    updated_at: datetime
    items: List[OrderItemOut] = []

    model_config = {"from_attributes": True}


# ── Staff ────────────────────────────────────────────────────────────────────

class StaffCreate(BaseModel):
    name: str
    email: EmailStr
    password: str
    role: str

    @field_validator("role")
    @classmethod
    def valid_role(cls, v: str) -> str:
        if v not in ("waiter", "chef"):
            raise ValueError("Role must be waiter or chef")
        return v

class StaffOut(BaseModel):
    id: UUID
    name: str
    email: str
    role: str
    is_active: bool
    created_at: datetime

    model_config = {"from_attributes": True}


# ── Accounting ───────────────────────────────────────────────────────────────

class ExpenseCreate(BaseModel):
    amount: Decimal
    description: str

class TransactionOut(BaseModel):
    id: UUID
    order_id: Optional[UUID]
    amount: Decimal
    type: str
    description: Optional[str]
    date: datetime

    model_config = {"from_attributes": True}

class AccountingSummary(BaseModel):
    total_revenue: Decimal
    total_expenses: Decimal
    profit: Decimal
    orders_today: int
    revenue_today: Decimal


# ── Alerts ───────────────────────────────────────────────────────────────────

class AlertOut(BaseModel):
    id: UUID
    table_id: UUID
    message: Optional[str]
    active: bool
    created_at: datetime

    model_config = {"from_attributes": True}


# ── Customer ─────────────────────────────────────────────────────────────────

class CustomerOrderItem(BaseModel):
    menu_item_id: UUID
    quantity: int

class CustomerOrderCreate(BaseModel):
    items: List[CustomerOrderItem]
    note: Optional[str] = None

class CustomerAlertCreate(BaseModel):
    message: str


# ── Admin ────────────────────────────────────────────────────────────────────

class AdminRestaurantOut(BaseModel):
    id: UUID
    name: str
    owner_id: UUID
    address: Optional[str]
    phone: Optional[str]
    plan: str
    is_active: bool
    created_at: datetime

    model_config = {"from_attributes": True}

class PlatformStats(BaseModel):
    total_restaurants: int
    active_restaurants: int
    total_revenue: Decimal
    total_orders: int
