"""Idempotent sample seed. Existing curriculum versions are immutable."""
import hashlib
import json
from pathlib import Path
from sqlalchemy import select, update
from models import Card, Course, CourseVersion, Lesson, Question

SEED_FILE = Path(__file__).resolve().parent / "seed_data/lunalight.json"


def seed_content(db, payload=None):
    data = payload if payload is not None else json.loads(SEED_FILE.read_text())
    snapshot = {key: value for key, value in data.items() if key != "cards"}
    digest = hashlib.sha256(json.dumps(snapshot, sort_keys=True, ensure_ascii=False).encode()).hexdigest()
    course = db.scalar(select(Course).where(Course.slug == data["slug"]))
    if course:
        version = db.scalar(select(CourseVersion).where(CourseVersion.course_id == course.id, CourseVersion.version == data["version"]))
        if version and version.content_hash != digest:
            raise ValueError("Seed content changed within an existing version. Create a new curriculum version.")
    else:
        course = Course(slug=data["slug"], title=data["title"], summary=data["summary"])
        db.add(course)
        db.flush()
        version = None
    created = version is None
    if created:
        db.execute(update(CourseVersion).where(CourseVersion.course_id == course.id).values(published=False))
        version = CourseVersion(course_id=course.id, version=data["version"], published=True, sample=data["sample"], sources=data["sources"], content_hash=digest)
        db.add(version)
        db.flush()
        lesson_ids = {}
        for position, item in enumerate(data["lessons"], start=1):
            lesson = Lesson(version_id=version.id, slug=item["id"], position=position, content={key: value for key, value in item.items() if key not in {"id", "check"}}, quick_check=item["check"])
            db.add(lesson)
            db.flush()
            lesson_ids[item["id"]] = lesson.id
        for position, item in enumerate(data["questions"], start=1):
            db.add(Question(version_id=version.id, lesson_id=lesson_ids[item["lessonId"]], slug=item["id"], position=position, content={key: value for key, value in item.items() if key not in {"options", "answer", "explanation", "wrongFeedback"}}, options=item["options"], correct_choice=item["answer"], explanation=item["explanation"], wrong_feedback=item["wrongFeedback"]))
    for item in data["cards"]:
        if db.scalar(select(Card).where(Card.slug == item["id"])) is None:
            db.add(Card(slug=item["id"], name=item["name"], kind=item["kind"], content={key: value for key, value in item.items() if key not in {"id", "name", "kind"}}, sample=True))
    db.flush()
    return {"course": course.slug, "version": version.version, "created": created}
