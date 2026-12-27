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

## Backend Note

The backend (`backend/`) is a Node.js Express + Prisma + PostgreSQL app. It is **NOT** deployed to Vercel in this setup. You must host the backend separately — for example on [Railway](https://railway.app), [Render](https://render.com), [Fly.io](https://fly.io), or a VPS — and point `VITE_API_URL` at that backend's public URL.

The backend requires a `DATABASE_URL` environment variable pointing to a PostgreSQL instance.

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

### How it works

- On every push to `main` or `master`, the workflow:
  1. Checks out the code.
  2. Installs frontend dependencies (`npm ci` in `frontend/`).
  3. Runs type checking (`npm run typecheck`).
  4. Builds the frontend (`npm run build`).
  5. Deploys to Vercel production using the `vercel/deploy@v1` action.

- If any step fails (typecheck, build, or deploy), the workflow fails and no deployment is made.
- The `VITE_API_URL` environment variable must also be set in the Vercel project settings (as described above) — the GitHub Actions workflow does NOT set it; it is read from the Vercel project's environment variables at build time.
