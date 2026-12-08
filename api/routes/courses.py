"""Public, published curriculum only. Never serialize ORM objects wholesale."""
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import select
from sqlalchemy.orm import Session

from database import get_db
from models import Course, CourseVersion, Lesson

router = APIRouter(prefix="/courses", tags=["courses"])


def published_course(db, slug):
    row = db.execute(select(Course, CourseVersion).join(CourseVersion, CourseVersion.course_id == Course.id).where(Course.slug == slug, CourseVersion.published.is_(True))).first()
    if not row:
        raise HTTPException(status_code=404, detail="Published course not found")
    return row


def course_summary(course, version):
    return {"id": course.slug, "title": course.title, "summary": course.summary, "version": version.version, "sample": version.sample}


@router.get("")
def list_courses(limit: int = Query(20, ge=1, le=100), offset: int = Query(0, ge=0), db: Session = Depends(get_db)):
    rows = db.execute(select(Course, CourseVersion).join(CourseVersion, CourseVersion.course_id == Course.id).where(CourseVersion.published.is_(True)).order_by(Course.slug).offset(offset).limit(limit)).all()
    return {"items": [course_summary(*row) for row in rows], "limit": limit, "offset": offset}


@router.get("/{slug}")
def course_detail(slug: str, db: Session = Depends(get_db)):
    course, version = published_course(db, slug)
    lessons = db.scalars(select(Lesson).where(Lesson.version_id == version.id).order_by(Lesson.position)).all()
    return {**course_summary(course, version), "sources": version.sources, "lessons": [{"id": lesson.slug, "title": lesson.content["title"], "duration": lesson.content["duration"], "skill": lesson.content["skill"], "position": lesson.position} for lesson in lessons]}


@router.get("/{slug}/lessons/{lesson_slug}")
def lesson_detail(slug: str, lesson_slug: str, db: Session = Depends(get_db)):
    _, version = published_course(db, slug)
    lesson = db.scalar(select(Lesson).where(Lesson.version_id == version.id, Lesson.slug == lesson_slug))
    if not lesson:
        raise HTTPException(status_code=404, detail="Lesson not found")
    # Explicit projection: sample quick-check answer keys remain server-side.
    fields = ("title", "duration", "eyebrow", "body", "takeaway", "skill", "objectives", "steps", "example")
    return {"id": lesson.slug, "version": version.version, "sample": version.sample, **{key: lesson.content[key] for key in fields}, "quickCheck": {"prompt": lesson.quick_check["prompt"], "options": lesson.quick_check["options"]}}
