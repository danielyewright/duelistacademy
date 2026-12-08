# Duelist Academy project instructions

- Use the user-managed development PostgreSQL server from `api/.env` / `DATABASE_URL`.
- Never install, initialize, launch or supervise a separate PostgreSQL instance or container for this project.
- `dev.py` starts/stops only web and api. It must never start or stop the database server.
- Do not overwrite database connection settings or print credentials.
- Database tests require explicit `TEST_DATABASE_URL` and use uniquely named disposable test databases. Never downgrade or reset the application database during tests.
- Keep frontend JavaScript/JSX in `web/` and backend/database code in `api/`. No TypeScript.
