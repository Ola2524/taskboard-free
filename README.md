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

## Deploying the frontend to Vercel

The React frontend is deployed to Vercel automatically on every push to `main` via the `deploy-vercel.yml` GitHub Actions workflow.

| Secret | Purpose |
|---|---|
| `VERCEL_TOKEN` | Vercel API token with deploy permissions for the project. |
| `VERCEL_ORG_ID` | The Vercel organization ID that owns the project. |
| `VERCEL_PROJECT_ID` | The Vercel project ID for the frontend. |

> `VITE_API_URL` must also be set as a GitHub Actions secret — it is the build-time API base URL baked into the frontend bundle.

> The backend is NOT deployed by this workflow; it is deployed separately (e.g. via the existing Dockerfile / docker-compose setup).

## Deploying the backend to Vercel

The Express backend API is deployed to Vercel automatically on every push to `main` via the `deploy-backend-vercel.yml` GitHub Actions workflow.

| Secret | Purpose |
|---|---|
| `VERCEL_TOKEN` | Vercel API token with deploy permissions for the backend project. |
| `VERCEL_ORG_ID` | The Vercel organization ID that owns the backend project. |
| `VERCEL_BACKEND_PROJECT_ID` | The Vercel project ID for the backend. |
| `DATABASE_URL` | PostgreSQL connection string accessible from Vercel (e.g. Neon, Supabase, or RDS). |
| `FRONTEND_URL` | The deployed frontend URL (the website that calls the API), used as the `CORS_ORIGIN` for the backend. |

> The backend is deployed as a Vercel serverless function. The `vercel.json` in `backend/` configures the build and routing. Prisma migrations run in a separate `migrate` job before the deploy job.

> The Vercel project for the backend must have its Root Directory set to `backend` in the Vercel dashboard.

## Container Registry (GHCR)

The Docker image is automatically built and pushed to [GitHub Container Registry](https://ghcr.io) on every push to `main`.

- **Image name:** `ghcr.io/<owner>/<repo>`
- **Tags:** `latest` and `sha-<short-commit-sha>`
- **Trigger:** `push` to `main` branch
- **Permissions:** The workflow uses the built-in `GITHUB_TOKEN` with `packages: write` permission. No additional secrets are required.

To pull the image locally:

```bash
docker login ghcr.io
docker pull ghcr.io/<owner>/<repo>:latest
```

The Kubernetes manifests in `k8s/` reference `taskboard:latest` by default. For production deployments, update the image reference to the full GHCR path using `kustomize`'s `images` transformer or a strategic merge patch.
