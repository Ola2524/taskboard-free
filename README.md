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

## CI/CD Pipeline

This project uses GitHub Actions for continuous integration. The pipeline runs automatically on every push and pull request to the `main` and `master` branches.

### What the pipeline does

| Job | Steps |
|---|---|
| **backend** | Install dependencies → Generate Prisma client → Type check → Run tests → Build |
| **frontend** | Install dependencies → Type check → Build |
| **deploy** | Deploys the frontend to Vercel on every push to `main`/`master`, using the `amondnet/vercel-action` with the `VERCEL_TOKEN`, `VERCEL_ORG_ID` and `VERCEL_PROJECT_ID` secrets |

The CI workflow is defined in `.github/workflows/ci.yml`; the Vercel deploy workflow is defined in `.github/workflows/deploy.yml` (see [Deploying to Vercel](#deploying-to-vercel) for the required secrets and the `VITE_API_URL` build-time variable).

## Deploying to Vercel

The frontend is deployed to Vercel via the GitHub Actions workflow in `.github/workflows/deploy.yml`.

Required Vercel project environment variables:

- `VITE_API_URL` — the public URL of the deployed backend, e.g. `https://api.example.com`. This is a build-time variable baked into the bundle, so changing it requires a redeploy.

Required GitHub repository secrets (all three must be set in the repo's Settings → Secrets and variables → Actions):

- `VERCEL_TOKEN`
- `VERCEL_ORG_ID`
- `VERCEL_PROJECT_ID`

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
