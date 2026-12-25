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

## Deploying the Frontend to Vercel

The frontend is deployed to Vercel automatically via the GitHub Action in `.github/workflows/deploy-vercel.yml`, which runs on pushes to `main`.

The following environment variable must be set in the Vercel dashboard (Project Settings → Environment Variables) for the frontend project:

- `VITE_API_URL` — the public URL of the deployed backend API (e.g. `https://<backend>.vercel.app` or the backend's production URL). This is baked into the frontend at build time.

The GitHub repository secrets `VERCEL_TOKEN`, `VERCEL_ORG_ID`, and `VERCEL_PROJECT_ID` (already present in the repo's secret list) are used by the deploy workflow to authenticate with Vercel and target the correct Vercel project.

Only the frontend is deployed to Vercel by this workflow; the backend is deployed separately.

## Deploying the Backend to Vercel

The backend API is deployed to Vercel as a serverless function automatically via the GitHub Action in `.github/workflows/deploy-backend-vercel.yml`, which runs on pushes to `main`.

The following environment variables must be configured:

**Vercel dashboard** (Project Settings → Environment Variables) for the backend project:
- `DATABASE_URL` — the Neon PostgreSQL connection string (e.g. `postgresql://user:pass@host:5432/dbname?sslmode=require`). This is also passed as a build-time environment variable so Prisma migrations run during the Vercel build.
- `CORS_ORIGIN` — the public URL of the deployed frontend (e.g. `https://<frontend>.vercel.app`). This is set automatically from the `VITE_API_URL` secret during the deploy.

**GitHub repository secrets** (already present in the repo's secret list):
- `VERCEL_TOKEN` — Vercel API token for authentication.
- `VERCEL_ORG_ID` — Vercel organization ID.
- `VERCEL_BACKEND_PROJECT_ID` — Vercel project ID for the backend.
- `DATABASE_URL` — Neon PostgreSQL connection string.
- `VITE_API_URL` — the public URL of the deployed frontend (used to set `CORS_ORIGIN` on the backend).

The Vercel backend project's Root Directory must be set to `backend` in the Vercel dashboard so that `vercel.json` and the build output resolve correctly.

