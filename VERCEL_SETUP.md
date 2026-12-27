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
