from typing import Literal
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import func, select
from sqlalchemy.orm import Session
from database import get_db
from models import Card

router = APIRouter(prefix="/cards", tags=["cards"])


def public_card(card):
    return {"id": card.slug, "name": card.name, "kind": card.kind, "sample": card.sample, **{key: card.content[key] for key in ("role", "attribute", "description", "tip", "level") if key in card.content}}


@router.get("")
def list_cards(q: str = Query("", max_length=100), kind: Literal["Monster", "Spell"] | None = Query(None, alias="type"), limit: int = Query(20, ge=1, le=100), offset: int = Query(0, ge=0), db: Session = Depends(get_db)):
    query = select(Card)
    if q.strip():
        escaped = q.strip().replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_")
        query = query.where(Card.name.ilike(f"%{escaped}%", escape="\\"))
    if kind:
        query = query.where(Card.kind == kind)
    total = db.scalar(select(func.count()).select_from(query.subquery()))
    cards = db.scalars(query.order_by(Card.name, Card.slug).offset(offset).limit(limit)).all()
    return {"items": [public_card(card) for card in cards], "total": total, "limit": limit, "offset": offset, "sample": True, "source": "database"}


@router.get("/{slug}")
def card_detail(slug: str, db: Session = Depends(get_db)):
    card = db.scalar(select(Card).where(Card.slug == slug))
    if not card:
        raise HTTPException(status_code=404, detail="Card not found")
    return public_card(card)
