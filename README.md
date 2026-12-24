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

## Deploying to Vercel

The frontend is deployed to Vercel automatically via GitHub Actions on every push to `main`.

### One-time setup

1. **Create a Vercel project** (if not already done):
   - Go to [vercel.com/new](https://vercel.com/new) and import this repository.
   - Set the **Root Directory** to `frontend`.
   - Set the **Build Command** to `npm run build`.
   - Set the **Output Directory** to `dist`.
   - Vercel will auto-detect the Vite framework.

2. **Add environment variables in Vercel**:
   - Go to your Vercel project -> **Settings** -> **Environment Variables**.
   - Add `VITE_API_URL` with the value of your backend's public URL (e.g. `https://api.yourdomain.com`).
   - This variable is inlined at build time by Vite.

3. **Add GitHub Actions secrets**:
   - Go to your GitHub repository -> **Settings** -> **Secrets and variables** -> **Actions**.
   - Add the following secrets:
     - `VERCEL_TOKEN` — a Vercel team token (create at [vercel.com/account/tokens](https://vercel.com/account/tokens)).
     - `VERCEL_ORG_ID` — your Vercel organization ID (visible in the Vercel dashboard URL or team settings).
     - `VERCEL_PROJECT_ID` — the project ID of your Vercel project (visible in the project's **Settings** -> **General** page).

### How it works

- The `vercel.json` at the repo root configures Vercel to build from the `frontend/` subdirectory.
- The GitHub Actions workflow `.github/workflows/deploy-vercel.yml` triggers on every push to `main` and deploys to Vercel in production mode.
- The existing CI workflow (`.github/workflows/ci.yml`) continues to run lint, typecheck, test, and build checks on all PRs and pushes independently of the deploy.
