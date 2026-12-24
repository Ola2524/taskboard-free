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

## Deploy the frontend to Vercel

The frontend (`frontend/`) is configured for Vercel via `frontend/vercel.json`.

1. In Vercel, create a new project and import this repository.
2. Vercel auto-detects the framework as Vite and uses `frontend/` as the root
   directory (set in `frontend/vercel.json`).
3. Add the environment variable `VITE_API_URL` with the URL of your deployed
   backend (e.g. `https://your-backend.example.com`). This is a **build-time**
   variable — set it before the first deploy and re-deploy after any change.
4. Deploy. Vercel runs `npm ci` and `npm run build` in `frontend/` and serves
   the resulting `dist/` directory with SPA fallback routing.

The backend is **not** deployed to Vercel by this setup; it is deployed
separately (e.g. via the existing Dockerfile / docker-compose.yml).

## Deploy the backend to Vercel

The backend (`backend/`) is configured for Vercel via `backend/vercel.json`.

1. In Vercel, create a new project and import this repository.
2. Set the **Root Directory** to `backend` in the project settings.
3. Vercel will use `backend/vercel.json` for build and runtime configuration.
4. Add the following environment variables in the Vercel project settings:
   - `DATABASE_URL`: Your PostgreSQL connection string (e.g. from Neon, Supabase, or RDS)
   - `CORS_ORIGIN`: The URL of your deployed frontend (e.g. `https://your-frontend.vercel.app`)
5. Deploy. Vercel runs `npm ci`, builds the TypeScript code, generates the Prisma client, and serves `dist/server.js` as a serverless function.

### GitHub Actions automatic deployment

The `.github/workflows/deploy-backend-vercel.yml` workflow automatically deploys the backend to Vercel on every push to `main` or `master`. Before the first deployment, add these secrets to your GitHub repository settings (Settings → Secrets and variables → Actions):

| Secret | Purpose |
|---|---|
| `VERCEL_TOKEN` | Vercel API token (same as used for frontend deployment) |
| `VERCEL_ORG_ID` | Your Vercel organization ID |
| `VERCEL_BACKEND_PROJECT_ID` | The project ID of your backend Vercel project |
| `DATABASE_URL` | PostgreSQL connection string for the backend |
| `VITE_API_URL` | The deployed frontend URL (used as `CORS_ORIGIN` for the backend) |

> **Note:** The backend uses Prisma with PostgreSQL. Vercel serverless functions have a 30-second timeout, which is sufficient for most API operations. For long-running database migrations, run `npx prisma migrate deploy` manually or via a separate CI step before deploying.
