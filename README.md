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

The workflow is defined in `.github/workflows/ci.yml`.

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
