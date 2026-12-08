"""Process liveness; does not imply database readiness."""
from fastapi import APIRouter
from pydantic import BaseModel

router = APIRouter(tags=["health"])


class HealthResponse(BaseModel):
    status: str
    service: str
    version: str


@router.get("/health", response_model=HealthResponse)
def health() -> HealthResponse:
    return HealthResponse(status="ok", service="duelist-academy-api", version="0.1.0")


@router.get("/ready")
def readiness():
    from fastapi.responses import JSONResponse
    from sqlalchemy import text
    from config import get_settings
    from database import get_engine
    from sqlalchemy.exc import SQLAlchemyError
    if not get_settings().database_url:
        return JSONResponse(status_code=503, content={"status": "not_ready", "database": "not_configured"})
    try:
        with get_engine().connect() as connection:
            revisions = set(connection.execute(text("SELECT version_num FROM alembic_version")).scalars())
        from alembic.config import Config
        from alembic.script import ScriptDirectory
        from config import API_ROOT
        expected = set(ScriptDirectory.from_config(Config(str(API_ROOT / "alembic.ini"))).get_heads())
        if revisions != expected:
            return JSONResponse(status_code=503, content={"status": "not_ready", "database": "migration_required"})
        return {"status": "ready", "database": "ready"}
    except (SQLAlchemyError, RuntimeError):
        return JSONResponse(status_code=503, content={"status": "not_ready", "database": "unavailable_or_unmigrated"})
