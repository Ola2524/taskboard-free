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

## Deploying the backend to Vercel

The `.github/workflows/deploy-backend.yml` workflow deploys the Express backend
to Vercel on every push to `main`. Before the first deploy, set these GitHub
Actions secrets in the repository settings:

| Secret | Purpose |
| --- | --- |
| `VERCEL_TOKEN` | Vercel API token (shared with the frontend deploy). |
| `VERCEL_ORG_ID` | Vercel organization ID (shared with the frontend deploy). |
| `VERCEL_BACKEND_PROJECT_ID` | Vercel project ID for the **backend** project. |
| `DATABASE_URL` | PostgreSQL connection string for the production database. |
| `CORS_ORIGIN` | Comma-separated list of allowed origins (the deployed frontend URL). |

The Vercel backend project must have its **Root Directory** set to `backend`
so the Vercel CLI (run from the repository root) finds `backend/vercel.json`.

## AWS Deployment (Terraform)

The backend is also deployed to AWS ECS Fargate via Terraform. The
infrastructure lives in `terraform/` and includes a VPC with public subnets,
an Application Load Balancer, an ECR repository, an ECS Fargate service
(1 task), and an AWS Secrets Manager secret holding `DATABASE_URL` for a
Neon Postgres database.

### Prerequisites

- AWS CLI configured with credentials for your account
- Terraform >= 1.5
- A Neon `DATABASE_URL` connection string

### Usage

```bash
cd terraform
terraform init
terraform apply -var "database_url=postgresql://user:pass@neon-host/db"
```

CI runs `terraform fmt -check` and `terraform validate` on every push/PR.
No automatic apply.

### Outputs

- ALB URL
- ECR repository URL
- ECS service name
- Secret ARN
