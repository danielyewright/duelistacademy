# Duelist Academy API

FastAPI, SQLAlchemy, Alembic and the **user-managed development PostgreSQL server** configured in `api/.env` / `DATABASE_URL`. Never install, initialize, start or stop a separate PostgreSQL instance or container for this project. The launcher manages only web and api.

## Setup and development

Requires Python 3.11+ and Node 22.12+. PostgreSQL must already be running on your development server. From the repository root:

```sh
python3 -m venv api/.venv
api/.venv/bin/python -m pip install -r api/requirements-dev.txt
npm --prefix web ci
```

Configure `api/.env` with your existing development database connection (see `.env.example`). Do not overwrite existing connection settings. This machine is already configured for the development server on localhost:5432, database `duelistacademy`.

Apply schema/content changes explicitly:

```sh
api/.venv/bin/python api/manage.py migrate
api/.venv/bin/python api/manage.py seed
api/.venv/bin/python api/manage.py check
python3 dev.py
```

On Windows use `py -3` and `.\api\.venv\Scripts\python.exe`. The launcher uses `api/.venv` automatically; no activation is necessary. Direct dependencies are pinned in the requirements files. Windows execution is not verified here.

Web defaults to http://127.0.0.1:5173 and API docs to http://127.0.0.1:8000/docs. Ctrl+C stops only web/API and reload workers; your database server is left running. Custom ports: `python3 dev.py --web-port 5174 --api-port 8001`. Missing dependencies/occupied ports fail without stopping unrelated processes. Startup never creates databases, runs migrations or seeds content.

## Endpoints

All routes below are under `/api/v1`.

- `GET /health`: process liveness, independent of PostgreSQL.
- `GET /ready`: database connectivity and migration-head readiness (503 if not ready).
- `GET /courses?limit=20&offset=0`: published courses.
- `GET /courses/{slug}`: version, sources and ordered lesson manifest.
- `GET /courses/{slug}/lessons/{lesson_slug}`: lesson and quick-check prompt/options, excluding answer keys.
- `GET /cards?q=yellow&type=Monster&limit=20&offset=0`: literal case-insensitive search, filtering and pagination.
- `GET /cards/{slug}`: sample card detail.
- `POST /auth/register`: create an account and browser session (email, password, display_name).
- `POST /auth/login`: sign in and rotate the current browser session.
- `GET /auth/session`: current account and session-bound CSRF token.
- `POST /auth/logout`: revoke the current session and clear its cookie.
- `GET /me`, `PATCH /me`: read/update only the signed-in user's profile (display_name).

Vite proxies `/api` to the API. The card library uses PostgreSQL data with an explicit bundled fallback/retry. The Account screen provides registration, login, durable profile editing and sign-out. Signed-in Academy lessons come from the versioned API, lesson completions persist per account, and Training Lab uses server-scored, resumable sessions. Guest learning history stays in localStorage and is never silently imported.

## Account security and current limits

Passwords use Argon2 through pwdlib. Seven-day opaque session tokens are random, stored only as SHA-256 digests in PostgreSQL, and carried in an HttpOnly, SameSite=Lax cookie restricted to `/api`. Login rotates the browser session; logout revokes it server-side. Expired sessions cannot access profiles. Up to five active sessions per account are retained. Profile requests have no-store responses and identify the user solely from the session, never a client-submitted user ID.

All auth mutations require an exact allowed Origin (or same-origin Referer). Authenticated writes additionally require the `X-CSRF-Token` returned by `/auth/session` or login/registration. `dev.py` configures allowed origins for its web/API ports. For a separately deployed frontend, set `ALLOWED_ORIGINS` to a JSON array of exact trusted origins. Validation responses omit submitted values, including passwords. A per-process throttle limits registration/login to ten attempts per IP per minute; a shared deployment-wide rate limiter is still needed before running multiple workers publicly.

`COOKIE_SECURE=false` supports local HTTP development. Set `COOKIE_SECURE=true` for HTTPS deployments. No email verification, password recovery, account deletion or public deployment is implemented yet.

## Migrations and sample content

- `0001_curriculum`: versioned courses, lessons, private questions and card summaries.
- `0002_accounts`: users and expiring opaque auth sessions.
- `0003_learning`: account lesson completions, immutable assessment snapshots and locked answer submissions.

`seed_data/lunalight.json` is an explicit sample snapshot: one course, three lessons, six questions and five cards. It is not a live card feed or format-legality source. Seeding is idempotent, refuses edits to an existing curriculum version and never silently overwrites existing cards. Public content responses omit answer keys; the separate guest frontend still bundles its own educational answers.

## Tests on your development server

Set `TEST_DATABASE_URL` explicitly using a development test role with permission to create/drop disposable databases on your server. It is not inferred from `DATABASE_URL`. Tests never downgrade or reset the application database and never control PostgreSQL processes.

```sh
# From api/, after setting TEST_DATABASE_URL in your shell:
.venv/bin/python -m unittest discover -s tests -v
.venv/bin/python tests/run_browser_checks.py
```

The PostgreSQL tests create uniquely named disposable databases on that configured server, apply migrations/seed there, test contracts, and drop only those test databases. Without `TEST_DATABASE_URL`, these integration tests are explicitly skipped. The browser harness likewise uses a disposable database, runs its own web/API processes on temporary ports, and checks registration, persistence, isolation, learning flows and card fallback/retry. It leaves the development database/server alone.

From the root, `python3 -m unittest discover -s tests -v` checks actual Ctrl+C, sibling failure, occupied ports, and that an external database listener survives shutdown. Existing frontend checks: `npm --prefix web test`, `npm --prefix web run build`. The standalone browser suite skips live API/account checks unless `DUELIST_LIVE_WEB_URL` is explicitly configured.

## Account learning endpoints

All require a signed-in session; mutations also require the session-bound CSRF header and trusted origin.

- `GET /me/progress?course_id=lunalight-foundations`: authenticated owner ID, current-version lesson completions, latest 50 completed sessions, current-version skill evidence, and unfinished sessions for the course.
- `PUT /me/lesson-completions/{slug}` with `{course_id, version}`: idempotent completion; a stale version returns 409. Completion is reading progress, separate from assessed understanding.
- `POST /me/lesson-checks/{slug}` with `{course_id, version, choice}`: server-graded lesson quick check; does not create an assessment session.
- `POST /assessment-sessions` with `{course_id, lesson_id?, request_id}`: creates or returns an owned session. `request_id` is a client-generated UUID used for retry safety. Omit `lesson_id` for the full assessment.
- `GET /assessment-sessions/{id}`: resume an owned session. Only the next unanswered question and already-submitted feedback are returned; future answer keys are excluded.
- `POST /assessment-sessions/{id}/answers` with `{question_id, choice}`: submits the next question. Repeating the same choice is idempotent; changing a submitted choice or submitting out of order returns 409. Unknown/out-of-range choices are rejected.
- `POST /assessment-sessions/{id}/complete`: requires all answers; calculates the score server-side and records a stable completion timestamp. Repeating completion does not create another attempt or alter its score.

Session snapshots pin question wording, options and answer keys at creation. The server does not trust client-calculated scores, and responses are projected explicitly to avoid leaking unsubmitted answers. Row locks and unique constraints protect concurrent starts/submissions. Sessions are account-owned; other users receive 404. At most 20 unfinished sessions per user are allowed; existing sessions can be resumed. Completed history is retained in the database; progress returns the latest 50 results. Only current-version evidence contributes to current competency recommendations.

Quick checks remain practice, and lesson completion does not imply assessment mastery. Abandoned guest assessments are not resumed; signed-in submitted answers survive reload, navigation and another signed-in browser. Finishing the session records the score in history. No automatic guest-history import or account-progress deletion endpoint is provided.

## Verified slice and next work

Verified against disposable databases on the configured development server: 22 API/database tests, 20 frontend tests, 10 browser checks, migration up/down and drift checks, plus the existing four launcher tests. Browser coverage includes cross-browser lesson/history persistence, unfinished session resume, account switching, API-outage retry without guest fallback, and preservation of the guest localStorage record.

Next candidates are an explicit guest-history import design, email verification/password recovery, and reviewed curriculum authoring/publishing. PostgreSQL remains entirely user-managed.
