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

## 4. Verifying the deployment
- Open the Vercel production URL and confirm the Taskboard UI loads.
- Confirm the task list fetches from the API: in the browser Network tab,
  check for a `GET /tasks` request to the `VITE_API_URL` host.

## 5. Troubleshooting
- UI loads but shows "Could not reach the API": `VITE_API_URL` is missing or
  wrong in Vercel — fix it under Settings → Environment Variables and redeploy.
- Build fails: check that `frontend/package-lock.json` is committed and that
  Node 20 is selected in Vercel's project settings.
