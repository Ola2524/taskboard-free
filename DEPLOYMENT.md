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
