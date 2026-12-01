from pydantic import BaseModel
from typing import Optional, List
from datetime import datetime

class LoginRequest(BaseModel):
    email: str
    senha: str

class LoginResponse(BaseModel):
    token: str
    role: str
    name: str
    person_id: int
    class_: Optional[str] = None
    is_junior: bool = False

class PersonCreate(BaseModel):
    type: str
    name: str
    birth_date: Optional[str] = None
    phone: Optional[str] = None
    email: Optional[str] = None
    class_: Optional[str] = None
    allergies: Optional[str] = None
    is_junior: bool = False
    guardians: Optional[List[dict]] = None
    parent_ids: Optional[List[int]] = None
    linked_student_ids: Optional[List[int]] = None

class PersonUpdate(BaseModel):
    name: Optional[str] = None
    birth_date: Optional[str] = None
    phone: Optional[str] = None
    email: Optional[str] = None
    class_: Optional[str] = None
    allergies: Optional[str] = None
    guardians: Optional[List[dict]] = None
    parent_ids: Optional[List[int]] = None
    linked_student_ids: Optional[List[int]] = None

class PersonResponse(BaseModel):
    id: int
    type: str
    name: str
    birth_date: Optional[str]
    phone: Optional[str]
    email: Optional[str]
    class_: Optional[str]
    allergies: Optional[str]
    is_junior: bool
    guardians: Optional[List[dict]]
    parent_ids: Optional[List[int]]
    linked_student_ids: Optional[List[int]]

    class Config:
        from_attributes = True

class NotificationCreate(BaseModel):
    type: str
    target_class: Optional[str] = "all"
    response_type: Optional[str] = None
    title: str
    body: str
    date: Optional[datetime] = None

class NoticeResponseCreate(BaseModel):
    notice_id: int
    kind: str
    value: str

class RoutineCreate(BaseModel):
    student_id: int
    attendance: bool
    questions: Optional[dict] = None
    comment: Optional[str] = None

class AgendaItemCreate(BaseModel):
    class_: str
    date: str
    icon: Optional[str] = None
    title: str
    time: Optional[str] = None

class CardapioItemCreate(BaseModel):
    date: str
    meal: str

class CalendarEventCreate(BaseModel):
    type: str
    date: str
    title: str

class SchoolCalendarUpdate(BaseModel):
    school_days: Optional[List[int]] = None
    overrides: Optional[dict] = None
    access_parent: Optional[str] = None
    access_teacher: Optional[str] = None

class MessageCreate(BaseModel):
    thread_id: str
    to_person_id: int
    message: str
    child_id: Optional[int] = None
