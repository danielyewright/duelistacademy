"""Opaque cookie sessions with hashed tokens and session-bound CSRF protection."""
from collections import defaultdict, deque
from datetime import datetime, timedelta, timezone
import hashlib
import hmac
import secrets
from threading import Lock
import time
from urllib.parse import urlsplit

from fastapi import Depends, HTTPException, Request, Response
from pwdlib import PasswordHash
from sqlalchemy import delete, select
from sqlalchemy.orm import Session

from config import get_settings
from database import get_db
from models import AuthSession, User

COOKIE_NAME = "duelist_session"
SESSION_SECONDS = 7 * 24 * 60 * 60
passwords = PasswordHash.recommended()
DUMMY_HASH = passwords.hash(secrets.token_urlsafe(24))


def token_digest(token):
    return hashlib.sha256(token.encode()).hexdigest()


def csrf_token(token):
    # Domain-separated from the stored token hash; only the HttpOnly cookie's
    # holder can obtain this value through a same-origin authenticated request.
    return hashlib.sha256(("duelist-csrf:" + token).encode()).hexdigest()


def trusted_origin(request: Request):
    allowed = set(get_settings().allowed_origins)
    origin = request.headers.get("origin")
    if not origin:
        referer = request.headers.get("referer")
        if referer:
            try:
                parsed = urlsplit(referer)
                origin = f"{parsed.scheme}://{parsed.netloc}"
            except ValueError:
                origin = None
    if not origin or origin not in allowed or request.headers.get("sec-fetch-site") == "cross-site":
        raise HTTPException(status_code=403, detail="Request origin is not allowed")


class AuthLimiter:
    """Per-process development throttle; deploy behind shared rate limiting."""
    def __init__(self):
        self.entries = defaultdict(deque)
        self.lock = Lock()

    def check(self, key):
        now = time.monotonic()
        with self.lock:
            for key_to_check, old_hits in list(self.entries.items()):
                while old_hits and old_hits[0] < now - 60:
                    old_hits.popleft()
                if not old_hits:
                    del self.entries[key_to_check]
            hits = self.entries[key]
            if len(hits) >= 10:
                raise HTTPException(status_code=429, detail="Too many attempts. Try again in a minute.", headers={"Retry-After": "60"})
            hits.append(now)

    def clear(self):
        with self.lock:
            self.entries.clear()


limiter = AuthLimiter()


def auth_attempt(request: Request):
    trusted_origin(request)
    limiter.check(request.client.host if request.client else "unknown")


def public_user(user):
    return {"id": str(user.id), "email": user.email, "display_name": user.display_name}


def issue_session(db, user, response: Response, request: Request):
    now = datetime.now(timezone.utc)
    # Rotate a pre-existing browser session instead of leaving it usable.
    old = request.cookies.get(COOKIE_NAME)
    if old:
        db.execute(delete(AuthSession).where(AuthSession.token_hash == token_digest(old)))
    db.execute(delete(AuthSession).where(AuthSession.user_id == user.id, AuthSession.expires_at <= now))
    sessions = db.scalars(select(AuthSession).where(AuthSession.user_id == user.id).order_by(AuthSession.created_at.desc())).all()
    for session in sessions[4:]:
        db.delete(session)
    token = secrets.token_urlsafe(32)
    db.add(AuthSession(user_id=user.id, token_hash=token_digest(token), expires_at=now+timedelta(seconds=SESSION_SECONDS)))
    db.commit()
    response.set_cookie(COOKIE_NAME, token, max_age=SESSION_SECONDS, httponly=True, secure=get_settings().cookie_secure, samesite="lax", path="/api")
    response.headers["Cache-Control"] = "no-store"
    return {"user": public_user(user), "csrf_token": csrf_token(token)}


def current_session(request: Request, db: Session = Depends(get_db)):
    token = request.cookies.get(COOKIE_NAME)
    if not token or len(token) > 128:
        raise HTTPException(status_code=401, detail="Sign in to continue")
    row = db.execute(select(User, AuthSession).join(AuthSession, AuthSession.user_id == User.id).where(AuthSession.token_hash == token_digest(token), AuthSession.expires_at > datetime.now(timezone.utc))).first()
    if not row:
        raise HTTPException(status_code=401, detail="Session expired. Please sign in again.")
    return row[0], row[1], token


def authenticated_write(request: Request, session=Depends(current_session)):
    trusted_origin(request)
    supplied = request.headers.get("X-CSRF-Token", "")
    if not supplied.isascii() or not hmac.compare_digest(supplied, csrf_token(session[2])):
        raise HTTPException(status_code=403, detail="Invalid request token. Reload and try again.")
    return session
