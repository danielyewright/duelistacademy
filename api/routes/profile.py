from fastapi import APIRouter, Depends, Response
from pydantic import BaseModel, ConfigDict, Field, field_validator
from sqlalchemy.orm import Session
from database import get_db
from services.auth import authenticated_write, current_session, public_user

router = APIRouter(tags=["profile"])


class ProfileUpdate(BaseModel):
    model_config = ConfigDict(extra="forbid")
    display_name: str = Field(min_length=1, max_length=50)

    @field_validator("display_name")
    @classmethod
    def trimmed_name(cls, value):
        value=value.strip()
        if not value:
            raise ValueError("Enter a display name")
        return value


@router.get("/me")
def profile(response: Response, session=Depends(current_session)):
    response.headers["Cache-Control"] = "no-store"
    return public_user(session[0])


@router.patch("/me")
def update_profile(body: ProfileUpdate, response: Response, session=Depends(authenticated_write), db: Session = Depends(get_db)):
    user = session[0]
    user.display_name = body.display_name
    db.commit()
    response.headers["Cache-Control"] = "no-store"
    return public_user(user)
