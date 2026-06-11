import io
import uuid
import qrcode
from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import StreamingResponse
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from database import get_db
from models import Table
from schemas import TableCreate, TableUpdate, TableOut
from dependencies import get_current_user, require_role
from models import User
from websocket import manager

router = APIRouter(prefix="/tables", tags=["tables"])


@router.get("/", response_model=list[TableOut])
async def list_tables(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    result = await db.execute(
        select(Table)
        .where(Table.restaurant_id == current_user.restaurant_id)
        .order_by(Table.number)
    )
    return result.scalars().all()


@router.post("/", response_model=TableOut, status_code=201)
async def create_table(
    data: TableCreate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_role("owner")),
):
    table = Table(
        restaurant_id=current_user.restaurant_id,
        number=data.number,
        capacity=data.capacity,
    )
    db.add(table)
    await db.commit()
    await db.refresh(table)
    return table


@router.put("/{table_id}", response_model=TableOut)
async def update_table(
    table_id: uuid.UUID,
    data: TableUpdate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_role("owner", "waiter")),
):
    result = await db.execute(
        select(Table).where(
            Table.id == table_id,
            Table.restaurant_id == current_user.restaurant_id
        )
    )
    table = result.scalar_one_or_none()
    if not table:
        raise HTTPException(status_code=404, detail="Table not found")

    for field, value in data.model_dump(exclude_unset=True).items():
        setattr(table, field, value)
    await db.commit()
    await db.refresh(table)
    return table


@router.delete("/{table_id}", status_code=204)
async def delete_table(
    table_id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_role("owner")),
):
    result = await db.execute(
        select(Table).where(
            Table.id == table_id,
            Table.restaurant_id == current_user.restaurant_id
        )
    )
    table = result.scalar_one_or_none()
    if not table:
        raise HTTPException(status_code=404, detail="Table not found")
    await db.delete(table)
    await db.commit()


@router.get("/{table_id}/qr")
async def get_qr_code(
    table_id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    result = await db.execute(
        select(Table).where(
            Table.id == table_id,
            Table.restaurant_id == current_user.restaurant_id
        )
    )
    table = result.scalar_one_or_none()
    if not table:
        raise HTTPException(status_code=404, detail="Table not found")

    # Generate QR code pointing to the customer ordering page
    qr_url = f"/order/{table.qr_token}"
    qr = qrcode.QRCode(version=1, box_size=10, border=4)
    qr.add_data(qr_url)
    qr.make(fit=True)
    img = qr.make_image(fill_color="black", back_color="white")

    buf = io.BytesIO()
    img.save(buf, format="PNG")
    buf.seek(0)
    return StreamingResponse(buf, media_type="image/png")


@router.post("/{table_id}/alert/dismiss", status_code=200)
async def dismiss_table_alert(
    table_id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_role("owner", "waiter")),
):
    result = await db.execute(
        select(Table).where(
            Table.id == table_id,
            Table.restaurant_id == current_user.restaurant_id
        )
    )
    table = result.scalar_one_or_none()
    if not table:
        raise HTTPException(status_code=404, detail="Table not found")

    table.alert_active = False
    await db.commit()
    await manager.broadcast(
        str(current_user.restaurant_id),
        "alert_dismissed",
        {"table_id": str(table_id)}
    )
    return {"ok": True}
