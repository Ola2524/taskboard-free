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

## Docker Compose

The full stack (PostgreSQL, backend API, frontend) can be run with Docker Compose.

### Prerequisites
- Docker and Docker Compose v2

### Usage

```bash
# Build and start all services
docker compose up -d --build

# View logs
docker compose logs -f

# Stop and remove containers (keeps data)
docker compose down

# Stop and remove everything including the database
docker compose down -v
```

### Services

| Service  | Port  | Description                          |
|----------|-------|--------------------------------------|
| `db`     | 5432  | PostgreSQL 16 (taskboard/taskboard)  |
| `backend`| 4000  | Express API with Prisma ORM          |
| `frontend`| 8080 | React SPA served by nginx            |

### Environment Variables

- `DATABASE_URL` — set automatically by compose (`postgresql://taskboard:taskboard@db:5432/taskboard`)
- `PORT` — backend listen port (default `4000`)
- `CORS_ORIGIN` — comma-separated allowed origins (default `http://localhost:5173,http://localhost:8080`)
- `VITE_API_URL` — build-time API URL for the frontend (default `http://localhost:4000`)

### Health Checks

- Backend liveness: `GET http://localhost:4000/health`
- Backend readiness (DB): `GET http://localhost:4000/health/db`
- Frontend: `GET http://localhost:8080/`
