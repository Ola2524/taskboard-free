[![CI](https://github.com/Ola2524/taskboard-free/actions/workflows/ci.yml/badge.svg)](https://github.com/Ola2524/taskboard-free/actions/workflows/ci.yml)
[![Deploy](https://img.shields.io/badge/Vercel-Deploy-000?logo=vercel)](https://vercel.com)

# Taskboard

A small task list app: a REST API and a single-page frontend.

| Part | Stack | Folder |
|---|---|---|
| API | Node 20, Express 5, Prisma 6, PostgreSQL | `backend/` |
| Web | React 19, Vite 6, TypeScript | `frontend/` |

## Run locally

```bash
# Needs a PostgreSQL database; set its URL in backend/.env

cd backend
cp .env.example .env
npm install
npm run migrate:deploy            # applies prisma/migrations
npm run dev                       # http://localhost:4000

cd ../frontend
cp .env.example .env
npm install
npm run dev                       # http://localhost:5173
```

## Run with Docker Compose

```bash
docker compose up --build
```

This starts the database, the API, and the frontend together:

- Frontend: http://localhost:8080
- API: http://localhost:4000

The frontend's `VITE_API_URL` is baked in at build time as `/api` and proxied to the backend by nginx, so no environment-specific URL is needed in the image.

## Deploy to Vercel

The frontend is deployed to Vercel automatically on pushes to `main` via the GitHub Actions workflow `deploy.yml`.

Required GitHub repository secrets:

- `VERCEL_TOKEN` — a Vercel team/user token
- `VERCEL_ORG_ID` — the Vercel organization ID
- `VERCEL_PROJECT_ID` — the Vercel project ID for the frontend

`VITE_API_URL` is set as a build-time environment variable in the workflow to point the deployed frontend at the production backend URL.

### Backend

The backend is deployed to a separate Vercel project (`taskboard-api`, Root Directory `backend`) on pushes to `main` via the `deploy-backend.yml` workflow. It runs as `@vercel/node` serverless functions. The database is Neon (serverless Postgres); its connection string is supplied via the `DATABASE_URL` repository secret.

Required GitHub repository secrets for the backend deploy:

- `VERCEL_TOKEN`
- `VERCEL_ORG_ID`
- `VERCEL_BACKEND_PROJECT_ID`
- `DATABASE_URL`

## Scripts

| Folder | Script | What it does |
|---|---|---|
| backend | `typecheck` | `tsc --noEmit` |
| backend | `test` | Vitest; the tests need no database |
| backend | `build` / `start` | Compiles to `dist/`, runs `dist/server.js` |
| backend | `prisma:generate` | Generates the Prisma client (needed before `typecheck`, `test` and `build` on a fresh install) |
| backend | `migrate:dev` / `migrate:deploy` | Creates a migration / applies pending migrations |
| frontend | `typecheck` / `build` | Type check / production build to `dist/` |

The frontend has no test script.

## Environment variables

| Variable | Used by | Meaning |
|---|---|---|
| `DATABASE_URL` | backend | PostgreSQL connection string |
| `PORT` | backend | Listen port, default `4000` |
| `CORS_ORIGIN` | backend | Comma-separated origins allowed to call the API |
| `VITE_API_URL` | frontend (build time) | Base URL of the API |

## API

| Method | Path | Notes |
|---|---|---|
| GET | `/health` | Liveness, does not touch the database |
| GET | `/health/db` | Readiness, returns 503 if the database is unreachable |
| GET | `/tasks` | Newest first |
| POST | `/tasks` | Body `{ "title": string }` |
| PATCH | `/tasks/:id` | Body `{ "done": boolean }` |
