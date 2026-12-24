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
| `DATABASE_URL` | backend, api (Vercel) | PostgreSQL connection string |
| `PORT` | backend (local only) | Listen port, default `4000` |
| `CORS_ORIGIN` | backend, api (Vercel) | Comma-separated origins allowed to call the API |
| `VITE_API_URL` | frontend (build time) | Base URL of the API; defaults to `/api` (same-origin) in production |

## API

| Method | Path | Notes |
|---|---|---|
| GET | `/health` | Liveness, does not touch the database |
| GET | `/health/db` | Readiness, returns 503 if the database is unreachable |
| GET | `/tasks` | Newest first |
| POST | `/tasks` | Body `{ "title": string }` |
| PATCH | `/tasks/:id` | Body `{ "done": boolean }` |

## Deploying to Vercel

Both the backend API (serverless functions) and the frontend (static Vite site) are deployed to Vercel automatically via GitHub Actions on every push to `main`.

### One-time setup

1. **Create a Vercel project** (if not already done):
   - Go to [vercel.com/new](https://vercel.com/new) and import this repository.
   - Do **not** set a Root Directory — the `vercel.json` at the repo root configures both the API and frontend builds.
   - Vercel will detect the `@vercel/node` build for `api/index.ts` and the `@vercel/static-build` for `frontend/`.

2. **Add environment variables in Vercel**:
   - Go to your Vercel project -> **Settings** -> **Environment Variables**.
   - Add `DATABASE_URL` with your PostgreSQL connection string (e.g. a Neon, Supabase, or RDS instance). This is required by the Prisma client in the serverless functions.
   - Add `CORS_ORIGIN` with your Vercel deployment URL (e.g. `https://your-app.vercel.app`). For local development you can also include `http://localhost:5173`.
   - `VITE_API_URL` does **not** need to be set in Vercel; the frontend defaults to `/api` (same-origin) in production.

3. **Add GitHub Actions secrets**:
   - Go to your GitHub repository -> **Settings** -> **Secrets and variables** -> **Actions**.
   - Add the following secrets:
     - `VERCEL_TOKEN` — a Vercel team token (create at [vercel.com/account/tokens](https://vercel.com/account/tokens)).
     - `VERCEL_ORG_ID` — your Vercel organization ID (visible in the Vercel dashboard URL or team settings).
     - `VERCEL_PROJECT_ID` — the project ID of your Vercel project (visible in the project's **Settings** -> **General** page).

4. **Run database migrations**:
   - The serverless functions expect the `Task` table to exist. Run `npx prisma migrate deploy` once against your production database (using the `DATABASE_URL` you configured in Vercel) before the first deploy, or add a pre-deploy step in your Vercel project settings.

### How it works

- `vercel.json` at the repo root defines two builds: `api/index.ts` (Node.js serverless function) and `frontend/` (static Vite build).
- All `/api/*` requests are routed to the serverless function; all other requests fall through to the SPA `index.html`.
- The GitHub Actions workflow `.github/workflows/deploy-vercel.yml` triggers on every push to `main` and deploys the entire project (API + frontend) to Vercel in production mode.
- The existing CI workflow (`.github/workflows/ci.yml`) runs lint, typecheck, test, and build checks for `backend/`, `api/`, and `frontend/` on all PRs and pushes independently of the deploy.
