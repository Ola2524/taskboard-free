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

```bash
cp .env.example .env   # then edit DATABASE_URL if your Postgres is not the default
docker compose up --build
```

| Service | Host port | Notes |
|---|---|---|
| `db` | 5432 | PostgreSQL 16, user/pass/db `taskboard`/`taskboard`/`taskboard` |
| `backend` | 4000 | Express API; runs `prisma migrate deploy` on start |
| `frontend` | 5173 | Serves the built Vite app |

The compose file reads `DATABASE_URL`, `PORT`, `CORS_ORIGIN`, and `VITE_API_URL` from the root `.env` (see `.env.example`).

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

> For Docker Compose, set these in the root .env (see .env.example), not in backend/.env or frontend/.env.

## API

| Method | Path | Notes |
|---|---|---|
| GET | `/health` | Liveness, does not touch the database |
| GET | `/health/db` | Readiness, returns 503 if the database is unreachable |
| GET | `/tasks` | Newest first |
| POST | `/tasks` | Body `{ "title": string }` |
| PATCH | `/tasks/:id` | Body `{ "done": boolean }` |

## Docker images (GHCR)

On every push to `main`, the CI workflow builds and pushes two images to GitHub Container Registry:

- `ghcr.io/ola2524/taskboard-backend:latest` (and a `sha-<commit>` tag)
- `ghcr.io/ola2524/taskboard-frontend:latest` (and a `sha-<commit>` tag)

No extra secret is required: the workflow uses the built-in `GITHUB_TOKEN` with `packages: write` permission. To pull an image locally:

    docker login ghcr.io   # use a GitHub personal access token with `read:packages`
    docker pull ghcr.io/ola2524/taskboard-backend:latest

## AWS Deployment (Terraform)

The backend is deployed to AWS ECS Fargate via Terraform. Infrastructure lives in `infra/`.

### Prerequisites
- AWS credentials with permissions for EC2, ECS, ECR, ELB, IAM, and Secrets Manager
- An existing AWS Secrets Manager secret containing the Neon `DATABASE_URL` (default name: `taskboard/database-url`)
- The backend Docker image pushed to ECR (or GHCR if using `var.container_image`)

### Usage
```bash
cd infra
terraform init
terraform plan
terraform apply
```

### Key Resources
- **VPC**: 2 public subnets, no NAT gateway
- **ECR**: `taskboard-backend` repository
- **ECS Fargate**: 1 task (256 CPU / 512 MB), `awsvpc` network mode
- **ALB**: Internet-facing, HTTP:80 → container:4000, health check on `/health`
- **IAM**: Task execution role (ECR pull + Secrets Manager), task role, service role
- **Secrets Manager**: `DATABASE_URL` injected via ECS `secrets` (no plaintext in task definition)

### CI/CD
The `terraform-validate` job in `.github/workflows/ci.yml` runs `terraform fmt -check` and `terraform validate` on every PR and push to main. No plan or apply is run in CI.
