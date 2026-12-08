"""Account-owned progress and immutable, server-scored assessment sessions."""
from datetime import datetime, timezone
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query, Response
from pydantic import BaseModel, ConfigDict, Field
from sqlalchemy import func, select
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.orm import Session

from database import get_db
from models import AssessmentAnswer, AssessmentSession, Course, CourseVersion, Lesson, LessonCompletion, Question, User
from routes.courses import course_summary, published_course
from services.auth import authenticated_write, current_session

router = APIRouter(tags=["learning"])
DEFAULT_COURSE = "lunalight-foundations"


class CourseInput(BaseModel):
    model_config = ConfigDict(extra="forbid")
    course_id: str = Field(default=DEFAULT_COURSE, max_length=100)
    version: str = Field(max_length=100)


class CheckInput(CourseInput):
    choice: int = Field(ge=0, strict=True)


class StartInput(BaseModel):
    model_config = ConfigDict(extra="forbid")
    course_id: str = Field(default=DEFAULT_COURSE, max_length=100)
    lesson_id: str | None = Field(default=None, min_length=1, max_length=100)
    request_id: UUID


class AnswerInput(BaseModel):
    model_config = ConfigDict(extra="forbid")
    question_id: UUID
    choice: int = Field(ge=0, strict=True)


def current_lesson(db, slug, body):
    _, version = published_course(db, body.course_id)
    if version.version != body.version:
        raise HTTPException(409, "This course has changed. Reload before continuing.")
    lesson = db.scalar(select(Lesson).where(Lesson.version_id == version.id, Lesson.slug == slug))
    if not lesson:
        raise HTTPException(404, "Lesson not found")
    return lesson


def owned_session(db, session_id, user_id, lock=False):
    query = select(AssessmentSession).where(AssessmentSession.id == session_id, AssessmentSession.user_id == user_id)
    if lock:
        query = query.with_for_update()
    session = db.scalar(query)
    if not session:
        raise HTTPException(404, "Assessment session not found")
    return session


def answers_for(db, session):
    return db.scalars(select(AssessmentAnswer).where(AssessmentAnswer.session_id == session.id).order_by(AssessmentAnswer.position)).all()


def public_question(item):
    return {key: item[key] for key in ("id", "question_id", "lessonId", "skill", "title", "context", "prompt", "options")}


def session_view(db, session):
    version = db.get(CourseVersion, session.version_id)
    answers = answers_for(db, session)
    responses = []
    for answer in answers:
        item = session.snapshot[answer.position]
        responses.append({"question": public_question(item), "choice": answer.choice, "correct": answer.correct, "correct_choice": item["answer"], "explanation": item["explanation"], "wrong_feedback": item["wrongFeedback"][answer.choice] if not answer.correct else None})
    return {"id": str(session.id), "version": version.version, "lesson_id": session.focus, "status": "completed" if session.completed_at else "in_progress", "total": len(session.snapshot), "answered": len(answers), "score": session.score, "completed_at": session.completed_at, "next_question": public_question(session.snapshot[len(answers)]) if len(answers) < len(session.snapshot) else None, "responses": responses}


@router.put("/me/lesson-completions/{slug}")
def complete_lesson(slug: str, body: CourseInput, auth=Depends(authenticated_write), db: Session = Depends(get_db)):
    lesson = current_lesson(db, slug, body)
    db.execute(insert(LessonCompletion).values(user_id=auth[0].id, lesson_id=lesson.id).on_conflict_do_nothing(constraint="uq_user_lesson_completion"))
    db.commit()
    return {"lesson_id": slug, "completed": True, "version": body.version}


@router.post("/me/lesson-checks/{slug}")
def lesson_check(slug: str, body: CheckInput, auth=Depends(authenticated_write), db: Session = Depends(get_db)):
    lesson = current_lesson(db, slug, body)
    check = lesson.quick_check
    if body.choice >= len(check["options"]):
        raise HTTPException(422, "Choice is out of range")
    return {"correct": body.choice == check["answer"], "correct_choice": check["answer"], "explanation": check["explanation"]}


@router.post("/assessment-sessions")
def start_assessment(body: StartInput, auth=Depends(authenticated_write), db: Session = Depends(get_db)):
    # Serialize starts per user so a retried request cannot create two sessions.
    db.scalar(select(User.id).where(User.id == auth[0].id).with_for_update())
    existing = db.scalar(select(AssessmentSession).where(AssessmentSession.user_id == auth[0].id, AssessmentSession.request_id == body.request_id))
    if existing:
        version = db.get(CourseVersion, existing.version_id)
        course = db.get(Course, version.course_id)
        if course.slug != body.course_id or existing.focus != body.lesson_id:
            raise HTTPException(409, "Request ID was already used for a different assessment")
        return session_view(db, existing)
    _, version = published_course(db, body.course_id)
    active = db.scalar(select(func.count()).select_from(AssessmentSession).where(AssessmentSession.user_id == auth[0].id, AssessmentSession.completed_at.is_(None)))
    if active >= 20:
        raise HTTPException(409, "Resume an unfinished session before starting another.")
    query = select(Question, Lesson.slug).join(Lesson, Lesson.id == Question.lesson_id).where(Question.version_id == version.id)
    if body.lesson_id:
        query = query.where(Lesson.slug == body.lesson_id)
    rows = db.execute(query.order_by(Question.position)).all()
    if not rows:
        raise HTTPException(404, "Assessment topic not found")
    snapshot = [{**question.content, "id": question.slug, "question_id": str(question.id), "lessonId": lesson_slug, "options": question.options, "answer": question.correct_choice, "explanation": question.explanation, "wrongFeedback": question.wrong_feedback} for question, lesson_slug in rows]
    session = AssessmentSession(user_id=auth[0].id, version_id=version.id, request_id=body.request_id, focus=body.lesson_id, snapshot=snapshot)
    db.add(session)
    db.commit()
    return session_view(db, session)


@router.get("/assessment-sessions/{session_id}")
def get_assessment(session_id: UUID, auth=Depends(current_session), db: Session = Depends(get_db)):
    return session_view(db, owned_session(db, session_id, auth[0].id))


@router.post("/assessment-sessions/{session_id}/answers")
def submit_answer(session_id: UUID, body: AnswerInput, auth=Depends(authenticated_write), db: Session = Depends(get_db)):
    session = owned_session(db, session_id, auth[0].id, lock=True)
    position = next((i for i, item in enumerate(session.snapshot) if item["question_id"] == str(body.question_id)), None)
    if position is None:
        raise HTTPException(409, "This question is not part of the session")
    item = session.snapshot[position]
    if body.choice >= len(item["options"]):
        raise HTTPException(422, "Choice is out of range")
    existing = db.scalar(select(AssessmentAnswer).where(AssessmentAnswer.session_id == session.id, AssessmentAnswer.position == position))
    if existing:
        if existing.choice != body.choice:
            raise HTTPException(409, "This answer has already been submitted and is locked")
        return session_view(db, session)
    if session.completed_at or position != len(answers_for(db, session)):
        raise HTTPException(409, "Answer the next question in order")
    db.add(AssessmentAnswer(session_id=session.id, position=position, choice=body.choice, correct=body.choice == item["answer"]))
    db.commit()
    return session_view(db, session)


@router.post("/assessment-sessions/{session_id}/complete")
def finish_assessment(session_id: UUID, auth=Depends(authenticated_write), db: Session = Depends(get_db)):
    session = owned_session(db, session_id, auth[0].id, lock=True)
    if not session.completed_at:
        answers = answers_for(db, session)
        if len(answers) != len(session.snapshot):
            raise HTTPException(409, "Answer every question before completing the session")
        session.score = sum(answer.correct for answer in answers)
        session.completed_at = datetime.now(timezone.utc)
        db.commit()
    return session_view(db, session)


@router.get("/me/progress")
def learning_progress(course_id: str = Query(DEFAULT_COURSE, max_length=100), auth=Depends(current_session), db: Session = Depends(get_db)):
    course, version = published_course(db, course_id)
    lessons = db.scalars(select(Lesson).where(Lesson.version_id == version.id).order_by(Lesson.position)).all()
    completed = set(db.scalars(select(LessonCompletion.lesson_id).where(LessonCompletion.user_id == auth[0].id)).all())
    sessions = db.scalars(select(AssessmentSession).join(CourseVersion, CourseVersion.id == AssessmentSession.version_id).where(AssessmentSession.user_id == auth[0].id, CourseVersion.course_id == course.id, AssessmentSession.completed_at.is_not(None)).order_by(AssessmentSession.completed_at.desc(), AssessmentSession.id).limit(50)).all()
    attempts = []
    latest = {}
    for session in reversed(sessions):
        answers = answers_for(db, session)
        pinned_version = db.get(CourseVersion, session.version_id)
        attempts.append({"id": str(session.id), "date": session.completed_at.isoformat(), "answers": [a.choice for a in answers], "questionIds": [item["id"] for item in session.snapshot], "version": pinned_version.version, "score": session.score, "source": "server", "lessonId": session.focus})
        if session.version_id == version.id:
            for answer in answers:
                latest[session.snapshot[answer.position]["id"]] = answer.correct
    questions = db.scalars(select(Question).where(Question.version_id == version.id).order_by(Question.position)).all()
    skills = []
    for lesson in lessons:
        items = [q for q in questions if q.lesson_id == lesson.id]
        tested = [q for q in items if q.slug in latest]
        correct = sum(latest[q.slug] for q in tested)
        status = "review" if any(not latest[q.slug] for q in tested) else "practiced" if len(tested) == len(items) and items else "building" if tested else "unassessed"
        skills.append({"lessonId": lesson.slug, "title": lesson.content["title"], "skill": lesson.content["skill"], "tested": len(tested), "correct": correct, "total": len(items), "status": status})
    active = db.scalars(select(AssessmentSession).join(CourseVersion, CourseVersion.id == AssessmentSession.version_id).where(AssessmentSession.user_id == auth[0].id, CourseVersion.course_id == course.id, AssessmentSession.completed_at.is_(None)).order_by(AssessmentSession.created_at.desc())).all()
    return {"user_id": str(auth[0].id), "name": auth[0].display_name, "lessons": [lesson.slug for lesson in lessons if lesson.id in completed], "attempts": attempts, "skills": skills, "active_sessions": [{"id": str(s.id), "lesson_id": s.focus, "version": db.get(CourseVersion, s.version_id).version, "total": len(s.snapshot), "answered": len(answers_for(db, s))} for s in active], "course": {**course_summary(course, version), "lessons": [{"id": l.slug, "title": l.content["title"], "duration": l.content["duration"], "skill": l.content["skill"]} for l in lessons]}}
