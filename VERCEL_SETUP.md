# Deploying Taskboard to Vercel

## Prerequisites

- A [Vercel](https://vercel.com) account (free tier is fine).
- The GitHub repository `Ola2524/taskboard-free` connected to Vercel (you will import it during setup).

## Environment Variables to set in Vercel Dashboard

Go to **Project Settings → Environment Variables** and add:

| Variable | Value | Notes |
| --- | --- | --- |
| `VITE_API_URL` | The public URL of your deployed backend API, e.g. `https://your-backend.vercel.app` or a Railway/Render URL | Required for the frontend to reach the API |

`VITE_API_URL` is read at build time by `frontend/src/api.ts` via `import.meta.env.VITE_API_URL`. Without it, the frontend defaults to `http://localhost:4000` and all API calls will fail in production.

> **Note:** `VITE_API_URL` is a **build-time** variable. If you change it, you must trigger a redeploy — Vercel caches the build output, so the new value only takes effect on a fresh build.

## Deployment Steps

1. Go to [vercel.com](https://vercel.com) → **New Project** → **Import** the GitHub repo `Ola2524/taskboard-free`.
2. Vercel auto-detects the framework as **Vite** (from `vercel.json`). Confirm the build command is `cd frontend && npm ci && npm run build` and the output directory is `frontend/dist`.
3. Add the `VITE_API_URL` environment variable in the **Environment Variables** section.
4. Click **Deploy**.

## Backend Deployment to Vercel

The backend (`backend/`) is deployed to Vercel as a serverless function via the GitHub Actions workflow `.github/workflows/deploy-backend-vercel.yml`.

### How it works

- The Express app is wrapped in a Vercel Node handler at `backend/api/index.ts`.
- On every push to `main` or `master` that touches `backend/`, the workflow:
  1. Checks out the code.
  2. Installs backend dependencies (`npm ci` in `backend/`).
  3. Generates the Prisma client (`npx prisma generate`).
  4. Runs type checking and builds (`npm run build:vercel`).
  5. Deploys to the backend Vercel project using `vercel/deploy@v1`.

### Required GitHub Repository Secrets (Backend)

In addition to the frontend secrets, add these:

| Secret Name | Value | Where to find it |
|---|---|---|
| `VERCEL_BACKEND_PROJECT_ID` | The Vercel project ID for the backend | Vercel Dashboard → open the backend project → Project Settings → General → Project ID |
| `DATABASE_URL` | Your Neon PostgreSQL connection string | Neon Dashboard → Connection Details → Connection String (pooled) |

> **Note:** The `DATABASE_URL` secret is injected into the Vercel serverless function at deploy time via the `vercel-env` parameter in the workflow. It is NOT stored in the repository.

## Automated Deployment via GitHub Actions

A GitHub Actions workflow (`.github/workflows/deploy-vercel.yml`) is included that automatically deploys the frontend to Vercel on every push to `main` or `master`.

### Required GitHub Repository Secrets

Before the workflow can run, add these three secrets in your GitHub repository:

1. Go to your GitHub repo → **Settings** → **Secrets and variables** → **Actions** → **New repository secret**.
2. Add the following secrets:

| Secret Name | Value | Where to find it |
|---|---|---|
| `VERCEL_TOKEN` | Your Vercel team token | Vercel Dashboard → Account Settings → Tokens → Create Token (select "Deploy" scope) |
| `VERCEL_ORG_ID` | Your Vercel organization ID | Vercel Dashboard → click your org name → the ID is in the URL or shown in the org settings |
| `VERCEL_PROJECT_ID` | Your Vercel project ID | Vercel Dashboard → open the project → Project Settings → General → Project ID |

> For the **backend** deployment, see the "Backend Deployment to Vercel" section below for additional secrets (`VERCEL_BACKEND_PROJECT_ID`, `DATABASE_URL`).

### How it works

- On every push to `main` or `master`, the workflow:
  1. Checks out the code.
  2. Installs frontend dependencies (`npm ci` in `frontend/`).
  3. Runs type checking (`npm run typecheck`).
  4. Builds the frontend (`npm run build`).
  5. Deploys to Vercel production using the `vercel/deploy@v1` action.

- If any step fails (typecheck, build, or deploy), the workflow fails and no deployment is made.
- The `VITE_API_URL` environment variable must also be set in the Vercel project settings (as described above) — the GitHub Actions workflow does NOT set it; it is read from the Vercel project's environment variables at build time.
