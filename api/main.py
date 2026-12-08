"""Duelist Academy's FastAPI entry point."""
from fastapi import FastAPI
from fastapi.exceptions import RequestValidationError
from routes.auth import router as auth_router
from routes.profile import router as profile_router
from routes.learning import router as learning_router

from routes.health import router as health_router
from routes.courses import router as courses_router
from routes.cards import router as cards_router
from sqlalchemy.exc import SQLAlchemyError
from fastapi.responses import JSONResponse

app = FastAPI(
    title="Duelist Academy API",
    version="0.1.0",
    description="Backend for Duelist Academy. Versioned sample learning content is served from PostgreSQL. Signed-in learning progress and assessment scoring are stored per account.",
)
app.include_router(health_router, prefix="/api/v1")

app.include_router(courses_router, prefix="/api/v1")
app.include_router(cards_router, prefix="/api/v1")


@app.exception_handler(SQLAlchemyError)
async def database_error(_request, _exception):
    # Never leak connection details, credentials or SQL to a public response.
    return JSONResponse(status_code=503, content={"detail": "Database is unavailable or requires migrations"})

app.include_router(auth_router, prefix="/api/v1")
app.include_router(profile_router, prefix="/api/v1")
app.include_router(learning_router, prefix="/api/v1")


@app.exception_handler(RequestValidationError)
async def invalid_request(_request, exception):
    # Pydantic errors can include submitted passwords in `input`; omit input/context.
    return JSONResponse(status_code=422, content={"detail": [
        {"loc": list(error["loc"]), "msg": error["msg"], "type": error["type"]}
        for error in exception.errors()
    ]})


@app.middleware("http")
async def private_response_headers(request, call_next):
    response = await call_next(request)
    if request.url.path.startswith("/api/v1/auth/") or request.url.path.startswith("/api/v1/me") or request.url.path.startswith("/api/v1/assessment-sessions") :
        response.headers["Cache-Control"] = "no-store"
    return response
