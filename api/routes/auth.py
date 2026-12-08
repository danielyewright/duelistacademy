from fastapi import APIRouter, Depends, HTTPException, Request, Response
from pydantic import BaseModel, ConfigDict, EmailStr, Field, SecretStr, field_validator
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from config import get_settings
from database import get_db
from models import User
from services.auth import COOKIE_NAME, DUMMY_HASH, auth_attempt, authenticated_write, csrf_token, current_session, issue_session, passwords, public_user

router = APIRouter(prefix="/auth", tags=["accounts"])


class Credentials(BaseModel):
    model_config = ConfigDict(hide_input_in_errors=True, extra="forbid")
    email: EmailStr = Field(max_length=320)
    password: SecretStr

    @field_validator("email")
    @classmethod
    def normalized_email(cls, value):
        return value.strip().casefold()

    @field_validator("password")
    @classmethod
    def valid_password(cls, value):
        if not 12 <= len(value.get_secret_value()) <= 128:
            raise ValueError("Use a password between 12 and 128 characters")
        return value


class Registration(Credentials):
    display_name: str = Field(min_length=1, max_length=50)

    @field_validator("display_name")
    @classmethod
    def trimmed_name(cls, value):
        value = value.strip()
        if not value:
            raise ValueError("Enter a display name")
        return value


@router.post("/register", status_code=201, dependencies=[Depends(auth_attempt)])
def register(body: Registration, request: Request, response: Response, db: Session = Depends(get_db)):
    user = User(email=body.email, display_name=body.display_name, password_hash=passwords.hash(body.password.get_secret_value()))
    db.add(user)
    try:
        db.flush()
    except IntegrityError:
        db.rollback()
        raise HTTPException(status_code=409, detail="An account could not be created with these details. Try signing in.")
    return issue_session(db, user, response, request)


@router.post("/login", dependencies=[Depends(auth_attempt)])
def login(body: Credentials, request: Request, response: Response, db: Session = Depends(get_db)):
    user = db.scalar(select(User).where(User.email == body.email))
    verified = passwords.verify(body.password.get_secret_value(), user.password_hash if user else DUMMY_HASH)
    if not user or not verified:
        raise HTTPException(status_code=401, detail="Email or password is incorrect")
    return issue_session(db, user, response, request)


@router.get("/session")
def session_info(response: Response, session=Depends(current_session)):
    response.headers["Cache-Control"] = "no-store"
    return {"user": public_user(session[0]), "csrf_token": csrf_token(session[2])}


@router.post("/logout", status_code=204)
def logout(response: Response, session=Depends(authenticated_write), db: Session = Depends(get_db)):
    db.delete(session[1])
    db.commit()
    response.delete_cookie(COOKIE_NAME, path="/api", httponly=True, secure=get_settings().cookie_secure, samesite="lax")
    response.headers["Cache-Control"] = "no-store"
