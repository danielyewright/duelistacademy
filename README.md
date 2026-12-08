# Duelist Academy

Train. Adapt. Master. An independent Yu-Gi-Oh! education and decision-training product.

## Repository structure

- `web/` — React + Vite + Bootstrap 6 frontend, JavaScript and JSX only. See [frontend documentation](web/README.md).
- `api/` — reserved for the FastAPI backend, PostgreSQL models, migrations and local database setup. See [backend plan](api/README.md). No backend or database is running yet.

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

Intended domain: duelistacademy.com. This repository has not been deployed to that domain. Progress and appearance preferences are stored in the current browser; accounts and cloud sync will be added through `api/`.
