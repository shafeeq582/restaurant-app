import uuid
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from database import get_db
from models import Alert
from schemas import AlertOut
from dependencies import get_current_user, require_role
from models import User

router = APIRouter(prefix="/alerts", tags=["alerts"])


@router.get("/active", response_model=list[AlertOut])
async def get_active_alerts(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    result = await db.execute(
        select(Alert).where(
            Alert.restaurant_id == current_user.restaurant_id,
            Alert.active == True,
        ).order_by(Alert.created_at.desc())
    )
    return result.scalars().all()


@router.post("/{alert_id}/dismiss", status_code=200)
async def dismiss_alert(
    alert_id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_role("owner", "waiter")),
):
    result = await db.execute(
        select(Alert).where(
            Alert.id == alert_id,
            Alert.restaurant_id == current_user.restaurant_id,
        )
    )
    alert = result.scalar_one_or_none()
    if not alert:
        raise HTTPException(status_code=404, detail="Alert not found")
    alert.active = False
    await db.commit()
    return {"ok": True}
