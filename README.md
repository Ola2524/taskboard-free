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

The frontend is deployed to Vercel automatically via the GitHub Action in `.github/workflows/deploy-vercel.yml`, which runs on pushes to `main`.

The following environment variable must be set in the Vercel dashboard (Project Settings → Environment Variables) for the frontend project:

- `VITE_API_URL` — the public URL of the deployed backend API (e.g. `https://<backend>.vercel.app` or the backend's production URL). This is baked into the frontend at build time.

The GitHub repository secrets `VERCEL_TOKEN`, `VERCEL_ORG_ID`, and `VERCEL_PROJECT_ID` (already present in the repo's secret list) are used by the deploy workflow to authenticate with Vercel and target the correct Vercel project.

Only the frontend is deployed to Vercel by this workflow; the backend is deployed separately.

## Deploying the Backend to Vercel

The backend API is deployed to Vercel as a serverless function automatically via the GitHub Action in `.github/workflows/deploy-backend-vercel.yml`, which runs on pushes to `main`.

The following environment variables must be configured:

**Vercel dashboard** (Project Settings → Environment Variables) for the backend project:
- `DATABASE_URL` — the Neon PostgreSQL connection string (e.g. `postgresql://user:pass@host:5432/dbname?sslmode=require`). This is also passed as a build-time environment variable so Prisma migrations run during the Vercel build.
- `CORS_ORIGIN` — the public URL of the deployed frontend (e.g. `https://<frontend>.vercel.app`). This is set automatically from the `VITE_API_URL` secret during the deploy.

**GitHub repository secrets** (already present in the repo's secret list):
- `VERCEL_TOKEN` — Vercel API token for authentication.
- `VERCEL_ORG_ID` — Vercel organization ID.
- `VERCEL_BACKEND_PROJECT_ID` — Vercel project ID for the backend.
- `DATABASE_URL` — Neon PostgreSQL connection string.
- `VITE_API_URL` — the public URL of the deployed frontend (used to set `CORS_ORIGIN` on the backend).

The Vercel backend project's Root Directory must be set to `backend` in the Vercel dashboard so that `vercel.json` and the build output resolve correctly.

## AWS Deployment (AWS CDK)

The `cdk/` directory contains AWS CDK TypeScript code to deploy the backend
to AWS ECS Fargate with an ALB. The database remains on Neon; the connection
string is stored in AWS Secrets Manager and injected into the container at runtime.

### Prerequisites

- AWS CLI configured (`aws configure`) with permissions for EC2, ECS, ECR,
  ELB, IAM, Secrets Manager, and CloudWatch Logs.
- Node.js >= 20 and npm installed.
- A Neon PostgreSQL connection string.

### Push the backend image to ECR

```bash
aws ecr get-login-password | docker login --username AWS --password-stdin <account>.dkr.ecr.<region>.amazonaws.com
docker build --target backend-runtime -t <account>.dkr.ecr.<region>.amazonaws.com/taskboard-backend:latest .
docker push <account>.dkr.ecr.<region>.amazonaws.com/taskboard-backend:latest
```

### Deploy

```bash
cd cdk
npm install
npx cdk bootstrap
npx cdk deploy --context project=taskboard --context environment=prod --context vpcCidr=10.0.0.0/16 --context publicSubnetCidrs='["10.0.1.0/24","10.0.2.0/24"]' --context containerPort=4000 --context taskCpu=256 --context taskMemory=512 --context taskCount=1 --context ecrImageTag=latest --context corsOrigin=* --context neonDatabaseUrl="postgresql://USER:PASS@ep-xxx-pooler.us-east-2.aws.neon.tech/taskboard?sslmode=require"
```

### Outputs

After `npx cdk deploy`, note the following outputs:
- `ecrRepositoryUrl` — the ECR repository URL for the backend image.
- `databaseSecretArn` — the ARN of the Secrets Manager secret (sensitive).
- `vpcId` — the VPC ID.
- `publicSubnetIds` — the public subnet IDs.

### CI/CD

The `terraform-validate.yml` workflow (named "CDK Validate") runs `npx cdk synth`
on every push/PR that touches `cdk/`. It does not deploy.
