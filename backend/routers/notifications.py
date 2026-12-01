from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from typing import List
import json
from database import get_db
from models import Notification, NoticeResponse
from schemas import NotificationCreate, NoticeResponseCreate
from auth import get_current_user

router = APIRouter(prefix="/api/notifications", tags=["notifications"])

def serialize(n: Notification) -> dict:
    try:
        read_by = json.loads(n.read_by) if n.read_by else []
    except (json.JSONDecodeError, TypeError):
        read_by = []
    return {
        "id": n.id,
        "type": n.type,
        "target_class": n.target_class,
        "response_type": n.response_type,
        "title": n.title,
        "body": n.body,
        "date": n.date.isoformat() if n.date else None,
        "read_by": read_by,
    }

@router.get("/", response_model=List[dict])
def list_notifications(db: Session = Depends(get_db), current_user=Depends(get_current_user)):
    items = db.query(Notification).order_by(Notification.date.desc()).all()
    return [serialize(n) for n in items]

@router.post("/", response_model=dict)
def create_notification(payload: NotificationCreate, db: Session = Depends(get_db), current_user=Depends(get_current_user)):
    if current_user["login"].role != "secretary":
        raise HTTPException(status_code=403, detail="Apenas secretaria pode enviar comunicados")
    n = Notification(
        type=payload.type,
        target_class=payload.target_class or "all",
        response_type=payload.response_type,
        title=payload.title,
        body=payload.body,
        date=payload.date,
        read_by="[]",
    )
    db.add(n)
    db.commit()
    db.refresh(n)
    return serialize(n)

@router.post("/{notice_id}/read", response_model=dict)
def mark_read(notice_id: int, db: Session = Depends(get_db), current_user=Depends(get_current_user)):
    n = db.query(Notification).filter(Notification.id == notice_id).first()
    if not n:
        raise HTTPException(status_code=404, detail="Comunicado não encontrado")
    try:
        read_by = json.loads(n.read_by) if n.read_by else []
    except (json.JSONDecodeError, TypeError):
        read_by = []
    pid = current_user["person"].id
    if pid not in read_by:
        read_by.append(pid)
    n.read_by = json.dumps(read_by)
    db.commit()
    return serialize(n)

@router.post("/responses/", response_model=dict)
def create_response(payload: NoticeResponseCreate, db: Session = Depends(get_db), current_user=Depends(get_current_user)):
    n = db.query(Notification).filter(Notification.id == payload.notice_id).first()
    if not n:
        raise HTTPException(status_code=404, detail="Comunicado não encontrado")
    r = NoticeResponse(
        notice_id=payload.notice_id,
        person_id=current_user["person"].id,
        kind=payload.kind,
        value=payload.value,
    )
    db.add(r)
    db.commit()
    db.refresh(r)
    return {"id": r.id, "notice_id": r.notice_id, "person_id": r.person_id,
            "kind": r.kind, "value": r.value, "date": r.date.isoformat()}

@router.get("/{notice_id}/responses", response_model=List[dict])
def list_responses(notice_id: int, db: Session = Depends(get_db), current_user=Depends(get_current_user)):
    rs = db.query(NoticeResponse).filter(NoticeResponse.notice_id == notice_id).all()
    return [{"id": r.id, "notice_id": r.notice_id, "person_id": r.person_id,
             "kind": r.kind, "value": r.value,
             "date": r.date.isoformat() if r.date else None} for r in rs]
