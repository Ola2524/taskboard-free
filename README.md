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

1. Push this repository to GitHub (if not already done).
2. Go to https://vercel.com and sign in, then click "Add New... > Project".
3. Import the `Ola2524/taskboard-free` repository.
4. Vercel will auto-detect the framework as Vite (via `vercel.json` with `rootDirectory: frontend`). Confirm the settings: Framework Preset = Vite, Build Command = `npm run build`, Output Directory = `dist`, Install Command = `npm ci`.
5. Under "Environment Variables", add `VITE_API_URL` set to the public URL of your deployed backend API (the Express server in `backend/`). This is required so the deployed frontend can reach the API.
6. Click "Deploy". Vercel will install dependencies, run the build, and serve the static `dist/` output.
7. On every push to the `main` branch, Vercel automatically redeploys.

## GitHub Workflows

| Workflow | Trigger | Secrets Required |
|---|---|---|
| `ci.yml` | Push to `main`, pull requests to `main` | None |
| `cdk-synth.yml` | Push to `main` or PR to `main` when `infra/**` changes | None |
| `deploy-vercel.yml` | Push to `main` | `VERCEL_ORG_ID`, `VERCEL_PROJECT_ID`, `VERCEL_TOKEN`, `VITE_API_URL` |
| `deploy-backend-vercel.yml` | Push to `main` | `DATABASE_URL`, `VERCEL_ORG_ID`, `VERCEL_BACKEND_PROJECT_ID`, `VERCEL_TOKEN`, `CORS_ORIGIN` |
| `push-ghcr.yml` | Push to `main`, manual dispatch | `GITHUB_TOKEN` (automatic) |
| `k8s-kind-test.yml` | Push to `main`, pull requests to `main` | `GITHUB_TOKEN` (automatic) |

## GitHub Actions: Vercel Deployment Secrets

The `.github/workflows/deploy-vercel.yml` workflow requires four GitHub repository secrets to be set in the GitHub repo settings (Settings > Secrets and variables > Actions):

- `VERCEL_ORG_ID` — Your Vercel organization ID. Find it in the Vercel dashboard: Settings > Team > Organization ID (or the URL of your team page).
- `VERCEL_PROJECT_ID` — The Vercel project ID for the Taskboard frontend. Find it in the Vercel dashboard: Project > Settings > General > Project ID.
- `VERCEL_TOKEN` — A Vercel API token with deploy permissions. Create one at https://vercel.com/account/tokens (scope: Project > Deploy).
- `VITE_API_URL` — The public URL of your deployed backend API (e.g. `https://taskboard-api.vercel.app`). This is baked into the frontend build so the deployed app can reach the API.

### GitHub Actions: Backend Vercel Deployment Secrets

The `.github/workflows/deploy-backend-vercel.yml` workflow deploys the Express API to a separate Vercel project. It requires the following additional GitHub repository secrets (Settings > Secrets and variables > Actions):

- `VERCEL_BACKEND_PROJECT_ID` — The Vercel project ID for the Taskboard **backend** API. Create a second Vercel project (import the same repo, set Root Directory to `backend`, Framework Preset to `@vercel/node`, Build Command to `npm run build:vercel`, Output Directory to `dist`). Find the Project ID in the Vercel dashboard: Project > Settings > General > Project ID.
- `DATABASE_URL` — Your Neon Postgres connection string. Create a database at https://neon.tech, copy the connection string (it looks like `postgresql://user:[REDACTED_EMAIL]/taskboard?sslmode=require`), and add it as a secret.
- `CORS_ORIGIN` — The public URL of your deployed frontend (e.g. `https://taskboard-frontend.vercel.app`). This allows the frontend to make cross-origin requests to the backend API.

The existing `VERCEL_ORG_ID` and `VERCEL_TOKEN` secrets are shared between both workflows.

The `deploy-backend-vercel.yml` workflow now includes a `migrate` job that runs `npx prisma migrate deploy` against Neon using the `DATABASE_URL` secret. The `deploy-backend` job only runs after `migrate` succeeds (`needs: migrate`), which ensures the database schema is always up to date before new backend code is deployed.

Once all secrets are set, every push to `main` will deploy both the frontend and the backend to their respective Vercel projects.

Once these secrets are set, every push to the `main` branch will automatically trigger a production deployment to Vercel.

## AWS Deployment (CDK)

The backend is deployed to AWS ECS Fargate via AWS CDK. The database is Neon (external); `DATABASE_URL` is stored in AWS Secrets Manager.

### Prerequisites

- Node.js >= 18
- AWS CLI configured with credentials
- An existing Neon Postgres connection string

### Setup

1. `cd infra`
2. `npm install`
3. `npx cdk synth`
4. `npx cdk deploy`
5. Build and push the backend image to ECR: `docker build -t <ecr_repository_url>:latest --target backend . && docker push <ecr_repository_url>:latest`
6. Re-deploy CDK with the updated `ecrImageUri` so the ECS task definition points at the new image

> The GitHub Actions workflow `cdk-synth.yml` runs `npx cdk synth` on every PR that touches `infra/`. It does NOT run `npx cdk deploy`.
