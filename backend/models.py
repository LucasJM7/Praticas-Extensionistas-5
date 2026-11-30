from sqlalchemy import Column, Integer, String, Boolean, DateTime, Text, ForeignKey, JSON
from sqlalchemy.orm import relationship
from database import Base
from datetime import datetime

class Person(Base):
    __tablename__ = "people"
    id = Column(Integer, primary_key=True, index=True)
    type = Column(String)  # student, parent, teacher, secretary
    name = Column(String)
    birth_date = Column(String, nullable=True)
    phone = Column(String, nullable=True)
    email = Column(String, nullable=True)
    class_ = Column("class", String, nullable=True)
    allergies = Column(Text, nullable=True)
    is_junior = Column(Boolean, default=False)
    guardians = Column(JSON, nullable=True)
    parent_ids = Column(JSON, nullable=True)
    linked_student_ids = Column(JSON, nullable=True)

    logins = relationship("Login", back_populates="person", cascade="all, delete-orphan")

class Login(Base):
    __tablename__ = "logins"
    id = Column(Integer, primary_key=True, index=True)
    person_id = Column(Integer, ForeignKey("people.id", ondelete="CASCADE"))
    email = Column(String, unique=True, index=True)
    hashed_password = Column(String)
    role = Column(String)
    is_junior = Column(Boolean, default=False)
    person = relationship("Person", back_populates="logins")

class Notification(Base):
    __tablename__ = "notifications"
    id = Column(Integer, primary_key=True, index=True)
    type = Column(String)
    target_class = Column(String, nullable=True)
    response_type = Column(String, nullable=True)
    title = Column(String)
    body = Column(Text)
    date = Column(DateTime, default=datetime.now)
    read_by = Column(JSON, default=list)

class NoticeResponse(Base):
    __tablename__ = "notice_responses"
    id = Column(Integer, primary_key=True, index=True)
    notice_id = Column(Integer, ForeignKey("notifications.id", ondelete="CASCADE"))
    person_id = Column(Integer, ForeignKey("people.id"))
    kind = Column(String)
    value = Column(Text)
    date = Column(DateTime, default=datetime.now)

class Message(Base):
    __tablename__ = "messages"
    id = Column(Integer, primary_key=True, index=True)
    thread_id = Column(String, index=True)
    from_person_id = Column(Integer, ForeignKey("people.id"))
    to_person_id = Column(Integer, ForeignKey("people.id"))
    from_name = Column(String)
    to_name = Column(String)
    from_role = Column(String)
    to_role = Column(String)
    child_id = Column(Integer, nullable=True)
    message = Column(Text)
    read = Column(Boolean, default=False)
    date = Column(DateTime, default=datetime.now)

class Routine(Base):
    __tablename__ = "routines"
    id = Column(Integer, primary_key=True, index=True)
    student_id = Column(Integer, ForeignKey("people.id"))
    teacher_person_id = Column(Integer, ForeignKey("people.id"))
    attendance = Column(Boolean)
    questions = Column(JSON, nullable=True)
    comment = Column(Text, nullable=True)
    date = Column(DateTime, default=datetime.now)

class AgendaItem(Base):
    __tablename__ = "agenda"
    id = Column(Integer, primary_key=True, index=True)
    class_ = Column("class", String)
    date = Column(String)
    icon = Column(String, nullable=True)
    title = Column(String)
    time = Column(String, nullable=True)

class CardapioItem(Base):
    __tablename__ = "cardapio"
    id = Column(Integer, primary_key=True, index=True)
    date = Column(String)
    meal = Column(Text)

class SchoolCalendar(Base):
    __tablename__ = "school_calendar"
    id = Column(Integer, primary_key=True, index=True)
    school_days = Column(JSON, default=[1, 2, 3, 4, 5])
    overrides = Column(JSON, default=dict)
    access_parent = Column(String, default="year")
    access_teacher = Column(String, default="year")

class CalendarEvent(Base):
    __tablename__ = "calendar_events"
    id = Column(Integer, primary_key=True, index=True)
    type = Column(String)
    date = Column(String)
    title = Column(String)
