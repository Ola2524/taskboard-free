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

Build and run the full stack (PostgreSQL, API, and web UI) with Docker Compose.

```bash
docker compose up --build
```

The API is available at http://localhost:4000 and the web UI at http://localhost:5173. Database data persists in the `db_data` volume.

To stop and remove everything, run `docker compose down` (add `-v` to also delete the database volume).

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

This project includes a GitHub Actions workflow (`.github/workflows/deploy-vercel.yml`) that automatically deploys the frontend to Vercel on every push to the `main` branch.

### Prerequisites

1. Create a Vercel account and link your GitHub account.
2. Create a new Vercel project pointing to this repository. Set the **Root Directory** to `frontend` (or rely on the `vercel.json` at the repo root, which already specifies this).
3. Note the **Vercel Project ID** and **Organization ID** from the Vercel dashboard (Project Settings → General).

### Required GitHub Secrets

Add the following secrets in your GitHub repository under **Settings → Secrets and variables → Actions**:

| Secret Name          | Description                                                        |
|----------------------|--------------------------------------------------------------------|
| `VERCEL_TOKEN`       | A Vercel team/project token (Vercel Dashboard → Account Settings → Tokens) |
| `VERCEL_ORG_ID`      | Your Vercel organization ID                                        |
| `VERCEL_PROJECT_ID`  | The Vercel project ID for this deployment                          |
| `VITE_API_URL`       | The public URL of your deployed backend API (e.g. `https://api.example.com`) |

### How it works

- On every push or pull request to `main`, the workflow installs frontend dependencies, runs lint, typecheck, and build, then deploys to Vercel using the `amondnet/vercel-action`.
- The `VITE_API_URL` secret is injected as a build-time environment variable so the frontend bundle calls the correct backend URL in production.
- The `vercel.json` at the repo root configures Vercel to use Vite as the framework, build from the `frontend/` directory, and serve the `dist/` output with SPA fallback routing.

### Deploying the Backend API to Vercel

The backend Express API is deployed to Vercel as a serverless function via the workflow in `.github/workflows/deploy-backend-vercel.yml`.

#### Prerequisites

1. Create a **separate** Vercel project for the backend. Set the **Root Directory** to `backend` (or rely on `backend/vercel.json`).
2. Note the **Vercel Project ID** and **Organization ID** for this backend project.
3. Provision a PostgreSQL database (e.g. Neon, Supabase, or Vercel Postgres) and note its connection string.

#### Required GitHub Secrets (backend-specific)

| Secret Name                    | Description                                                        |
|--------------------------------|--------------------------------------------------------------------|
| `VERCEL_BACKEND_PROJECT_ID`    | The Vercel project ID for the backend deployment                   |
| `DATABASE_URL`                 | PostgreSQL connection string for the backend (e.g. `postgresql://user:pass@host:5432/db`) |

> **Note:** `VERCEL_TOKEN` and `VERCEL_ORG_ID` are shared with the frontend deployment and do not need to be re-added.

#### How it works

- On every push or pull request to `main`, the workflow installs backend dependencies, generates the Prisma client, runs lint, typecheck, and build, then deploys to Vercel using the `amondnet/vercel-action`.
- The `backend/vercel.json` configures Vercel to use the `@vercel/node` builder for the `api/index.ts` entry point and route all requests to it.
- The `DATABASE_URL` secret is injected as an environment variable so the Prisma client can connect to the database at runtime.

## Deploying the Backend to AWS (ECS Fargate)

The backend can be deployed to AWS using Terraform. The infrastructure includes:

- **VPC** with two public subnets (no NAT gateway)
- **ECR** repository for the backend Docker image
- **ECS Fargate** cluster running a single backend task
- **Application Load Balancer** (ALB) on port 80
- **AWS Secrets Manager** for the Neon `DATABASE_URL`
- **IAM roles** for ECS task execution and secret access

### Prerequisites

- AWS CLI configured with credentials that have permission to create the resources above
- A Neon PostgreSQL database with a connection string
- The backend Docker image pushed to ECR (see `push-ghcr.yml` for GHCR; for ECR, use `aws ecr get-login-password | docker login --username AWS --password-stdin <account-id>.dkr.ecr.<region>.amazonaws.com`)

### Setup

1. Store the Neon connection string in AWS Secrets Manager:
   ```bash
   aws secretsmanager put-secret-value \
     --secret-id taskboard/database-url \
     --secret-string "postgresql://user:pass@host:5432/db"
   ```
2. Initialize and apply Terraform:
   ```bash
   cd terraform
   terraform init
   terraform apply
   ```
3. Push the backend image to ECR and update the ECS task definition to use the new image tag.

### CI/CD

The `terraform-validate.yml` workflow runs `terraform fmt -check` and `terraform validate` on every push and pull request that touches the `terraform/` directory. It does **not** run `terraform plan` or `terraform apply`.
