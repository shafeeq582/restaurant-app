import uuid
from datetime import datetime, timezone
from sqlalchemy import (
    Column, String, Boolean, Integer, Numeric, Text,
    ForeignKey, TIMESTAMP, CheckConstraint
)
from sqlalchemy.orm import relationship
from sqlalchemy.dialects.postgresql import UUID
from database import Base


def utcnow():
    return datetime.now(timezone.utc)


class Admin(Base):
    __tablename__ = "admins"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    name = Column(String, nullable=False)
    email = Column(String, unique=True, nullable=False)
    password_hash = Column(String, nullable=False)
    is_super_admin = Column(Boolean, default=False)
    created_at = Column(TIMESTAMP(timezone=True), default=utcnow)

    restaurants = relationship("Restaurant", back_populates="owner", cascade="all, delete")


class Restaurant(Base):
    __tablename__ = "restaurants"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    name = Column(String, nullable=False)
    owner_id = Column(UUID(as_uuid=True), ForeignKey("admins.id", ondelete="CASCADE"))
    address = Column(Text)
    phone = Column(String)
    logo_url = Column(String)
    plan = Column(String, default="free")
    is_active = Column(Boolean, default=True)
    created_at = Column(TIMESTAMP(timezone=True), default=utcnow)

    owner = relationship("Admin", back_populates="restaurants")
    users = relationship("User", back_populates="restaurant", cascade="all, delete")
    tables = relationship("Table", back_populates="restaurant", cascade="all, delete")
    menu_items = relationship("MenuItem", back_populates="restaurant", cascade="all, delete")
    orders = relationship("Order", back_populates="restaurant", cascade="all, delete")
    transactions = relationship("Transaction", back_populates="restaurant", cascade="all, delete")
    alerts = relationship("Alert", back_populates="restaurant", cascade="all, delete")


class User(Base):
    __tablename__ = "users"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    restaurant_id = Column(UUID(as_uuid=True), ForeignKey("restaurants.id", ondelete="CASCADE"))
    name = Column(String, nullable=False)
    email = Column(String, unique=True, nullable=False)
    password_hash = Column(String, nullable=False)
    role = Column(String, nullable=False)
    is_active = Column(Boolean, default=True)
    created_at = Column(TIMESTAMP(timezone=True), default=utcnow)

    __table_args__ = (
        CheckConstraint("role IN ('owner', 'waiter', 'chef')", name="valid_role"),
    )

    restaurant = relationship("Restaurant", back_populates="users")
    orders = relationship("Order", back_populates="placed_by_user")


class Table(Base):
    __tablename__ = "tables"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    restaurant_id = Column(UUID(as_uuid=True), ForeignKey("restaurants.id", ondelete="CASCADE"))
    number = Column(Integer, nullable=False)
    capacity = Column(Integer, nullable=False)
    status = Column(String, default="available")
    qr_token = Column(String, unique=True, default=lambda: str(uuid.uuid4()))
    alert_active = Column(Boolean, default=False)
    created_at = Column(TIMESTAMP(timezone=True), default=utcnow)

    __table_args__ = (
        CheckConstraint("status IN ('available', 'occupied', 'reserved')", name="valid_table_status"),
    )

    restaurant = relationship("Restaurant", back_populates="tables")
    orders = relationship("Order", back_populates="table")
    alerts = relationship("Alert", back_populates="table")


class MenuItem(Base):
    __tablename__ = "menu_items"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    restaurant_id = Column(UUID(as_uuid=True), ForeignKey("restaurants.id", ondelete="CASCADE"))
    name = Column(String, nullable=False)
    category = Column(String)
    price = Column(Numeric(10, 2), nullable=False)
    quantity = Column(Integer, default=0)
    description = Column(Text)
    image_url = Column(String)
    available = Column(Boolean, default=True)
    created_at = Column(TIMESTAMP(timezone=True), default=utcnow)

    restaurant = relationship("Restaurant", back_populates="menu_items")
    order_items = relationship("OrderItem", back_populates="menu_item")


class Order(Base):
    __tablename__ = "orders"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    restaurant_id = Column(UUID(as_uuid=True), ForeignKey("restaurants.id", ondelete="CASCADE"))
    table_id = Column(UUID(as_uuid=True), ForeignKey("tables.id"))
    placed_by = Column(UUID(as_uuid=True), ForeignKey("users.id"))
    status = Column(String, default="pending")
    total = Column(Numeric(10, 2), nullable=False)
    note = Column(Text)
    created_at = Column(TIMESTAMP(timezone=True), default=utcnow)
    updated_at = Column(TIMESTAMP(timezone=True), default=utcnow, onupdate=utcnow)

    __table_args__ = (
        CheckConstraint(
            "status IN ('pending','preparing','ready','served','paid','cancelled')",
            name="valid_order_status"
        ),
    )

    restaurant = relationship("Restaurant", back_populates="orders")
    table = relationship("Table", back_populates="orders")
    placed_by_user = relationship("User", back_populates="orders")
    items = relationship("OrderItem", back_populates="order", cascade="all, delete")
    transactions = relationship("Transaction", back_populates="order")


class OrderItem(Base):
    __tablename__ = "order_items"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    order_id = Column(UUID(as_uuid=True), ForeignKey("orders.id", ondelete="CASCADE"))
    menu_item_id = Column(UUID(as_uuid=True), ForeignKey("menu_items.id"))
    name = Column(String, nullable=False)
    price = Column(Numeric(10, 2), nullable=False)
    quantity = Column(Integer, nullable=False)

    order = relationship("Order", back_populates="items")
    menu_item = relationship("MenuItem", back_populates="order_items")


class Transaction(Base):
    __tablename__ = "transactions"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    restaurant_id = Column(UUID(as_uuid=True), ForeignKey("restaurants.id", ondelete="CASCADE"))
    order_id = Column(UUID(as_uuid=True), ForeignKey("orders.id"), nullable=True)
    amount = Column(Numeric(10, 2), nullable=False)
    type = Column(String, nullable=False)
    description = Column(Text)
    date = Column(TIMESTAMP(timezone=True), default=utcnow)

    __table_args__ = (
        CheckConstraint("type IN ('income', 'expense')", name="valid_transaction_type"),
    )

    restaurant = relationship("Restaurant", back_populates="transactions")
    order = relationship("Order", back_populates="transactions")


class Alert(Base):
    __tablename__ = "alerts"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    restaurant_id = Column(UUID(as_uuid=True), ForeignKey("restaurants.id", ondelete="CASCADE"))
    table_id = Column(UUID(as_uuid=True), ForeignKey("tables.id"))
    message = Column(Text)
    active = Column(Boolean, default=True)
    created_at = Column(TIMESTAMP(timezone=True), default=utcnow)

    restaurant = relationship("Restaurant", back_populates="alerts")
    table = relationship("Table", back_populates="alerts")
