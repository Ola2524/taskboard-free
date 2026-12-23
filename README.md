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

Prerequisites: Docker Engine 24+ and Docker Compose v2.

```bash
docker compose up -d --build
```

| Service  | Port  | URL                          |
|----------|-------|------------------------------|
| Frontend | 5173 | http://localhost:5173        |
| API      | 4000 | http://localhost:4000        |
| Postgres | 5432 | localhost:5432 (taskboard)   |

- The backend runs `prisma migrate deploy` automatically on startup.
- Data persists in the `pgdata` Docker volume.
- To reset everything: `docker compose down --volumes`.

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
| `VITE_API_URL` (Dockerfile ARG) | frontend (Docker build) | API base URL baked into the bundle; defaults to `http://localhost:4000` in compose |

## API

| Method | Path | Notes |
|---|---|---|
| GET | `/health` | Liveness, does not touch the database |
| GET | `/health/db` | Readiness, returns 503 if the database is unreachable |
| GET | `/tasks` | Newest first |
| POST | `/tasks` | Body `{ "title": string }` |
| PATCH | `/tasks/:id` | Body `{ "done": boolean }` |

## Container Image (GHCR)

The backend image is built and pushed to GitHub Container Registry by the `Push Backend Image to GHCR` workflow (`.github/workflows/push-ghcr.yml`).

- **Image:** `ghcr.io/ola2524/taskboard-free`
- **Triggers:** pushes to `main`/`develop` and pull requests touching `backend/**` (PRs build but do not push), plus manual `workflow_dispatch`.
- **Tags:** `sha-<short-sha>` (every build), branch name (e.g. `main`, `develop`), and `latest` (default branch only).
- **Auth:** uses the built-in `GITHUB_TOKEN` with the `packages: write` permission — no extra secrets required.

Pull the image locally with:

```bash
docker pull ghcr.io/ola2524/taskboard-free:latest
```

## AWS Deployment (AWS CDK)

Prerequisites:

- AWS CLI configured with appropriate IAM permissions
- Node.js >= 20
- AWS CDK CLI installed: `npm install -g aws-cdk`
- A Neon Postgres `DATABASE_URL`

```bash
cd infra
npm install
npx cdk synth      # generates the CloudFormation template
# For actual deployment:
npx cdk deploy --context databaseUrl="postgresql://user:password@host/db?sslmode=require"
# To tear everything down:
npx cdk destroy
```

Outputs:

- **ALB DNS name** — use this as `VITE_API_URL` for the frontend.
- **ECR repository URL**
- **ECS cluster name**
- **Database secret ARN**

Notes:

- The backend image is built and pushed to GHCR by the `push-ghcr.yml` workflow; update the `containerImage` context to a specific `sha-<sha>` tag for reproducible deploys.
- `DATABASE_URL` is stored in AWS Secrets Manager and injected into the Fargate task at runtime.
- The GitHub Actions workflow `terraform-validate.yml` runs `cdk synth` on every PR/push touching `infra/`.

