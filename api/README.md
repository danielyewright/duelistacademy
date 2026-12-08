# Duelist Academy API — planned

This directory will own the FastAPI service and PostgreSQL models, migrations and database configuration. The frontend in `../web/` runs without a server dependency. Add a FastAPI modular monolith with PostgreSQL, SQLAlchemy and Alembic next. Avoid a parallel bot or microservices until the learning engine is durable.

## First API slice

- `GET /api/v1/me`, `PATCH /api/v1/me`: authenticated identity and display preferences.
- `GET /api/v1/courses`, `GET /api/v1/courses/{id}`: published course and ordered lessons.
- `PUT /api/v1/me/lesson-completions/{lesson_id}`: idempotent completion.
- `POST /api/v1/assessment-sessions`: create a session pinned to a published assessment version.
- `POST /api/v1/assessment-sessions/{id}/answers`: submit one answer, validate progression and return authored feedback. Keep answer keys server-side.
- `POST /api/v1/assessment-sessions/{id}/complete`: calculate and persist the score server-side; make retries idempotent.
- `GET /api/v1/me/progress`: lesson completions, assessment history and competency evidence.
- `GET /api/v1/cards?q=&type=&cursor=`: cached reviewed card data, with source and synchronization timestamps.

## PostgreSQL entities

`users`, `courses`, `course_versions`, `lessons`, `lesson_completions`, `assessments`, `assessment_versions`, `questions`, `choices`, `assessment_sessions`, `session_answers`, `cards`, `card_source_versions`.

Use UUID primary keys; UTC timestamps; unique `(user_id, lesson_id)` completions; foreign keys; indexed course ordering and card search. Snapshot assessment versions so later editorial changes cannot rewrite prior results. Store format/legality separately from core card identity. Apply ownership checks on every progress/session endpoint.

## Integration order

1. Create migrations, local PostgreSQL setup, health endpoint and API contract tests.
2. Add registration/login, secure HttpOnly session cookies, CSRF protection, logout and account recovery; Discord OAuth can follow.
3. Replace local persistence with authenticated fetch calls through a dedicated JavaScript API module. Keep the visible demo as an explicit guest mode.
4. Make local-to-account import opt-in and idempotent. The server must recalculate any imported result against the referenced question version.
5. Add course-author roles, draft/review/publish stages and card-source attribution before opening public content contributions.
6. Configure deployment, HTTPS, backups, rate limits and monitored synchronization. Connect duelistacademy.com only after staging validation.

No database, migrations, credentials, backend service or deployment is included in this frontend delivery.
