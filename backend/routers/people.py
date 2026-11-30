from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from typing import List
from database import get_db
from models import Person
from schemas import PersonCreate, PersonUpdate, PersonResponse
from auth import get_current_user

router = APIRouter(prefix="/api/people", tags=["people"])

@router.get("/", response_model=List[PersonResponse])
def list_people(db: Session = Depends(get_db), current_user=Depends(get_current_user)):
    return db.query(Person).all()

@router.post("/", response_model=PersonResponse)
def create_person(person: PersonCreate, db: Session = Depends(get_db), current_user=Depends(get_current_user)):
    if current_user["login"].role != "secretary":
        raise HTTPException(status_code=403, detail="Apenas secretaria pode cadastrar")
    db_person = Person(**person.dict())
    db.add(db_person)
    db.commit()
    db.refresh(db_person)
    return db_person
