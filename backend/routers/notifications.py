from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from typing import List
from database import get_db
from models import Notification, NoticeResponse
from schemas import NotificationCreate, NoticeResponseCreate
from auth import get_current_user
from datetime import datetime

router = APIRouter(prefix="/api/notifications", tags=["notifications"])

@router.get("/", response_model=List[dict])
def list_notifications(db: Session = Depends(get_db), current_user=Depends(get_current_user)):
    notifications = db.query(Notification).order_by(Notification.date.desc()).all()
    result = []
    for n in notifications:
        result.append({
            "id": n.id,
            "type": n.type,
            "target_class": n.target_class,
            "response_type": n.response_type,
            "title": n.title,
            "body": n.body,
            "date": n.date.isoformat(),
            "read_by": n.read_by or []
        })
    return result

@router.post("/", response_model=dict)
def create_notification(notification: NotificationCreate, db: Session = Depends(get_db), current_user=Depends(get_current_user)):
    if current_user["login"].role != "secretary":
        raise HTTPException(status_code=403, detail="Apenas secretaria pode enviar comunicados")
    
    db_notification = Notification(
        type=notification.type,
        target_class=notification.target_class,
        response_type=notification.response_type,
        title=notification.title,
        body=notification.body,
        date=notification.date or datetime.now()
    )
    db.add(db_notification)
    db.commit()
    db.refresh(db_notification)
    
    return {
        "id": db_notification.id,
        "type": db_notification.type,
        "title": db_notification.title,
        "date": db_notification.date.isoformat()
    }

@router.post("/{notification_id}/read")
def mark_as_read(notification_id: int, db: Session = Depends(get_db), current_user=Depends(get_current_user)):
    notification = db.query(Notification).filter(Notification.id == notification_id).first()
    if not notification:
        raise HTTPException(status_code=404, detail="Comunicado não encontrado")
    
    read_by = notification.read_by or []
    if current_user["person"].id not in read_by:
        read_by.append(current_user["person"].id)
        notification.read_by = read_by
        db.commit()
    
    return {"message": "Marcado como lido"}

@router.post("/responses/", response_model=dict)
def add_response(response: NoticeResponseCreate, db: Session = Depends(get_db), current_user=Depends(get_current_user)):
    db_response = NoticeResponse(
        notice_id=response.notice_id,
        person_id=current_user["person"].id,
        kind=response.kind,
        value=response.value,
        date=datetime.now()
    )
    db.add(db_response)
    db.commit()
    db.refresh(db_response)
    
    return {"id": db_response.id, "message": "Resposta registrada"}

@router.get("/{notification_id}/responses", response_model=List[dict])
def get_responses(notification_id: int, db: Session = Depends(get_db), current_user=Depends(get_current_user)):
    if current_user["login"].role != "secretary":
        raise HTTPException(status_code=403, detail="Apenas secretaria pode ver respostas")
    
    responses = db.query(NoticeResponse).filter(NoticeResponse.notice_id == notification_id).all()
    result = []
    for r in responses:
        person = db.query(Notification).filter(Notification.id == r.person_id).first()
        result.append({
            "id": r.id,
            "person_id": r.person_id,
            "kind": r.kind,
            "value": r.value,
            "date": r.date.isoformat()
        })
    return result
