from decimal import Decimal
from datetime import datetime, timezone
from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func
from database import get_db
from models import Transaction, Order
from schemas import ExpenseCreate, TransactionOut, AccountingSummary
from dependencies import require_role
from models import User

router = APIRouter(prefix="/accounting", tags=["accounting"])


@router.get("/summary", response_model=AccountingSummary)
async def get_summary(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_role("owner")),
):
    rid = current_user.restaurant_id

    # Total revenue
    rev_result = await db.execute(
        select(func.coalesce(func.sum(Transaction.amount), 0))
        .where(Transaction.restaurant_id == rid, Transaction.type == "income")
    )
    total_revenue = rev_result.scalar() or Decimal("0")

    # Total expenses
    exp_result = await db.execute(
        select(func.coalesce(func.sum(Transaction.amount), 0))
        .where(Transaction.restaurant_id == rid, Transaction.type == "expense")
    )
    total_expenses = exp_result.scalar() or Decimal("0")

    # Today's orders count
    today_start = datetime.now(timezone.utc).replace(hour=0, minute=0, second=0, microsecond=0)
    orders_today_result = await db.execute(
        select(func.count(Order.id))
        .where(
            Order.restaurant_id == rid,
            Order.created_at >= today_start,
            Order.status.in_(["paid", "served"])
        )
    )
    orders_today = orders_today_result.scalar() or 0

    # Today's revenue
    rev_today_result = await db.execute(
        select(func.coalesce(func.sum(Transaction.amount), 0))
        .where(
            Transaction.restaurant_id == rid,
            Transaction.type == "income",
            Transaction.date >= today_start,
        )
    )
    revenue_today = rev_today_result.scalar() or Decimal("0")

    return AccountingSummary(
        total_revenue=total_revenue,
        total_expenses=total_expenses,
        profit=total_revenue - total_expenses,
        orders_today=orders_today,
        revenue_today=revenue_today,
    )


@router.get("/transactions", response_model=list[TransactionOut])
async def list_transactions(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_role("owner")),
):
    result = await db.execute(
        select(Transaction)
        .where(Transaction.restaurant_id == current_user.restaurant_id)
        .order_by(Transaction.date.desc())
        .limit(200)
    )
    return result.scalars().all()


@router.post("/expense", response_model=TransactionOut, status_code=201)
async def add_expense(
    data: ExpenseCreate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_role("owner")),
):
    tx = Transaction(
        restaurant_id=current_user.restaurant_id,
        amount=data.amount,
        type="expense",
        description=data.description,
    )
    db.add(tx)
    await db.commit()
    await db.refresh(tx)
    return tx
