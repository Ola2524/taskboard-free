# Deploying the Frontend to Vercel

## 1. Prerequisites
- A [Vercel](https://vercel.com) account.
- A Vercel project for this repo (create via the dashboard or `npx vercel`).
- The GitHub repository connected to the Vercel project (Dashboard → Project → Settings → Git).

## 2. Vercel Project Settings
Configure in the Vercel dashboard (Settings → General / Build & Output / Environment Variables):

| Setting | Value |
|---|---|
| Framework Preset | Vite (auto-detected from `vercel.json`) |
| Root Directory | `frontend` (set in `vercel.json`) |
| Build Command | `npm run build` (set in `vercel.json`) |
| Output Directory | `dist` (set in `vercel.json`) |

Environment Variables (Production):
- `VITE_API_URL` — the public URL of the deployed backend API
  (e.g. `https://taskboard-backend.vercel.app` or the existing backend host).
  This is the value the frontend uses to call the API at runtime.

## 3. Deploying
- From the repo root: `npx vercel --prod`
- Or push to `main` if the Vercel project is connected to the GitHub repo —
  `.github/workflows/ci.yml` already triggers on `push: branches: [main]`,
  so a Vercel deployment via the GitHub integration fires automatically.

## 4. Automatic Deployment via GitHub Actions
- `.github/workflows/deploy-vercel.yml` triggers automatically on every push to `main`.
- The deploy is gated behind a GitHub Environment named `production`:
  set it up via GitHub repo → Settings → Environments → New environment →
  name it `production` (optionally with required reviewers).
- The workflow uses repository secrets `VERCEL_TOKEN`, `VERCEL_ORG_ID`,
  `VERCEL_PROJECT_ID`, `VITE_API_URL` — if any are missing, add them under
  Settings → Secrets and variables → Actions.
- To trigger a manual deploy without pushing, run `npx vercel --prod` from the repo root.

## 5. Verifying the deployment
- Open the Vercel production URL and confirm the Taskboard UI loads.
- Confirm the task list fetches from the API: in the browser Network tab,
  check for a `GET /tasks` request to the `VITE_API_URL` host.

## 6. Troubleshooting
- UI loads but shows "Could not reach the API": `VITE_API_URL` is missing or
  wrong in Vercel — fix it under Settings → Environment Variables and redeploy.
- Build fails: check that `frontend/package-lock.json` is committed and that
  Node 20 is selected in Vercel's project settings.

## 7. Deploying the Backend to Vercel

### Prerequisites
- A [Vercel](https://vercel.com) project for the backend API.
- The backend project's **Root Directory must be set to `backend`** in the Vercel dashboard
  (Settings → General → Root Directory). This is required because the deploy workflow runs
  the Vercel CLI from the repository root, so Vercel needs to know the app lives in `backend/`.
- The following GitHub repository secrets configured under Settings → Secrets and variables → Actions:
  - `VERCEL_TOKEN` — Vercel API token (same as used for frontend deployment).
  - `VERCEL_ORG_ID` — Vercel organization ID.
  - `VERCEL_BACKEND_PROJECT_ID` — The Vercel project ID for the backend API.
  - `DATABASE_URL` — PostgreSQL connection string for the production database.
  - `VITE_API_URL` — The public URL of the deployed backend API.
  - `FRONTEND_URL` — The public URL of the deployed frontend website
    (e.g. `https://taskboard-frontend.vercel.app`). The workflow sets `CORS_ORIGIN` from
    this secret. It must be the website address that calls the API — **not** the API's own
    URL — otherwise the browser blocks every cross-origin request.

### Vercel Backend Project Settings
| Setting | Value |
|---|---|
| Framework Preset | Other (Node.js) |
| Root Directory | `backend` |
| Build Command | `npm run build` |
| Output Directory | `dist` |
| Environment Variables | `DATABASE_URL`, `CORS_ORIGIN` |

### Automatic Deployment
- `.github/workflows/deploy-backend-vercel.yml` triggers automatically on every push to `main`.
- The deploy is gated behind the `production` GitHub Environment.
- The workflow installs dependencies, generates the Prisma client, builds the TypeScript code, and deploys to Vercel.
- The workflow passes `DATABASE_URL`, `CORS_ORIGIN` and `VITE_API_URL` to Vercel both as
  **build environment** (`--build-env`) and as **runtime environment** (`--env`), so they are
  available during the build and at request time.

The backend deploy workflow (`.github/workflows/deploy-backend-vercel.yml`) runs `npx prisma migrate deploy` against the production database before deploying the new code. This ensures all schema changes, including the `priority` column added to the `Task` model, are applied to the database before the updated API goes live. The Dockerfile also runs `prisma migrate deploy` on container startup as a safety net.

### Verifying the Backend Deployment
- Open the Vercel backend production URL and confirm the `/health` endpoint returns `{"status":"ok"}`.
- Confirm the `/health/db` endpoint returns `{"status":"ok"}` (proves database connectivity).
- Test the `/tasks` endpoint: `GET /tasks` should return an empty array or existing tasks.

## 8. Deploying the Backend to AWS (CDK)

### Prerequisites
- AWS CLI configured with appropriate credentials.
- AWS CDK v2 installed: `npm install -g aws-cdk`.
- AWS Secrets Manager secrets created for `DATABASE_URL` and `CORS_ORIGIN`.

### Deployment steps
- `cd infra`
- `npm install`
- `npx cdk deploy`

### Verification
- Check the ALB DNS name from the CDK outputs.
- Verify the backend is accessible via the ALB.
- Check CloudWatch Logs for the ECS service.

### Cleanup
- `npx cdk destroy` to remove all resources.
