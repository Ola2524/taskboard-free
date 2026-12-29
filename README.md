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

## Deploying the Frontend to Vercel

The frontend is deployed to Vercel via the GitHub Actions workflow in `.github/workflows/deploy-frontend.yml`.

### Prerequisites

1. **Vercel account** — create a project for the frontend (or let the workflow create it on first run).
2. **Repository secrets** (set in GitHub → Settings → Secrets and variables → Actions):
   - `VERCEL_TOKEN` — a Vercel team/project token with deploy permissions.
   - `VERCEL_ORG_ID` — your Vercel organization ID.
   - `VERCEL_PROJECT_ID` — the Vercel project ID for the frontend.
   - `VITE_API_URL` — the production URL of the backend API (e.g. `https://api.example.com`). This is inlined into the frontend build at deploy time.
3. **Vercel project settings** — in the Vercel dashboard, set the environment variable `VITE_API_URL` to the same production backend URL so that Vercel's own builds (if any) also pick it up.

### How it works

- On every push to `main` or `master`, the workflow builds the frontend with `VITE_API_URL` set, then deploys the `dist/` output to Vercel using the `vercel` CLI.
- The `vercel.json` at the repo root configures Vercel to use the `frontend/` directory as the project root, run `npm run build`, and serve `dist/` with SPA fallback rewrites.

## Deploying the Backend to Vercel

The backend is deployed to Vercel via the GitHub Actions workflow in `.github/workflows/deploy-backend.yml`.

### Prerequisites

1. **Vercel account** — create a project for the backend (or let the workflow create it on first run).
2. **Repository secrets** (set in GitHub → Settings → Secrets and variables → Actions):
   - `VERCEL_TOKEN` — a Vercel team/project token with deploy permissions.
   - `VERCEL_ORG_ID` — your Vercel organization ID.
   - `VERCEL_BACKEND_PROJECT_ID` — the Vercel project ID for the backend.
   - `DATABASE_URL` — a PostgreSQL connection string (e.g. from Neon or Supabase) that the deployed API uses at runtime.
3. **Vercel project settings** — in the Vercel dashboard, the Vercel project for the backend must have its Root Directory set to `backend`.

### How it works

- On every push to `main` or `master`, the workflow installs dependencies, generates the Prisma client, typechecks, builds, and deploys the compiled API to Vercel using the `vercel` CLI.

## Infrastructure (AWS CDK)

The AWS infrastructure is defined with AWS CDK (TypeScript) in the `cdk/` directory. The CDK app entry point is `cdk/bin/taskboard.ts`, and the stack is defined in `cdk/lib/taskboard-stack.ts`.

### Usage

```bash
cd cdk
npm ci
npx cdk synth        # synthesizes the CloudFormation template into cdk/cdk.out
npx cdk bootstrap    # one-time: provisions the CDK toolkit bucket/roles in the target account
npx cdk deploy       # deploys the stack
npx cdk diff         # previews the changes a deploy would make
```

### What the stack provisions

| Resource | Name / Details |
|---|---|
| VPC | `10.0.0.0/16`, 2 public + 2 private /24 subnets, 1 NAT gateway, DNS enabled |
| Security groups | ALB (HTTP 80 from anywhere), backend (port 4000 from ALB only), NAT (all TCP from the VPC CIDR) |
| VPC endpoints | 2 Gateway endpoints (S3, DynamoDB) + 16 Interface endpoints in the private subnets (Secrets Manager, ECR, ECS, SSM, CloudWatch Logs, STS, KMS, SQS, SNS, Lambda, etc.) |
| Secrets Manager | References the existing secret `taskboard-database-url` (no value is generated — store the PostgreSQL connection string in it via `aws secretsmanager put-secret-value`) |
| ECR repository | `taskboard-backend`, with image scanning on push |
| ECS cluster | `taskboard-cluster` (Fargate) |
| Task definition | `taskboard-backend`, 0.25 vCPU / 512 MB, container on port 4000 with `DATABASE_URL` injected from Secrets Manager |
| ALB + service | Public internet-facing ALB, listener on port 80, Fargate service with 1 desired task and a container health check on `/` |

The stack exports two CloudFormation outputs: `AlbDnsName` (public DNS name of the ALB) and `BackendRepoUri` (URI of the backend ECR repository).
