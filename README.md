# Duelist Academy

Train. Adapt. Master. An independent Yu-Gi-Oh! education and decision-training product.

## Repository structure

- `web/` — React + Vite + Bootstrap 6 frontend, JavaScript and JSX only. See [frontend documentation](web/README.md).
- `api/` — FastAPI backend and future PostgreSQL models, migrations and database setup. See [API setup and plan](api/README.md). Versioned sample courses, lessons and card references are stored in PostgreSQL. Accounts, signed-in lesson progress and server-scored assessments are database-backed. Guest practice remains browser-local.
- `dev.py` — starts/stops web and api only. PostgreSQL is always your existing development server, configured in `api/.env`; the launcher never manages it.

## Run both services

After the one-time [API and PostgreSQL setup](api/README.md) and `npm --prefix web ci`, run from the repository root:

```sh
python3 dev.py
```

On Windows use `py -3 dev.py`. Web: http://127.0.0.1:5173. API docs: http://127.0.0.1:8000/docs. Ctrl+C closes web and API; your development database server keeps running. Alternative ports: `python3 dev.py --web-port 5174 --api-port 8001`.

The API environment is installed and `api/.env` points to your existing development PostgreSQL server. On another checkout, follow the setup commands first. The launcher does not install dependencies automatically.

## Frontend development

Requires Node 22.12+ and npm.

```sh
npm --prefix web ci
npm --prefix web run dev
npm --prefix web run build
npm --prefix web test
npm --prefix web run test:e2e
```

Alternatively, run these commands from `web/` without `--prefix web`. Browser tests currently use installed Google Chrome on macOS; see `web/README.md` for other platforms.

Intended domain: duelistacademy.com. This repository has not been deployed to that domain. The card library reads PostgreSQL-backed API data, with an explicit bundled fallback. Signed-in lesson progress and training sessions persist to the account across browsers. Guest practice and appearance preferences stay browser-local; guest records are never silently imported.
