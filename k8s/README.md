# Taskboard Kubernetes Setup

This directory contains everything needed to run the Taskboard application on Kubernetes locally (via [kind](https://kind.sigs.k8s.io/)) and explains how the CI/CD pipeline tests it.

## Overview

Taskboard is composed of:

- **Backend** — Express API on port **4000** (`/health`, `/health/db`, `/tasks`)
- **Frontend** — Vite/React app served on port **80**
- **PostgreSQL** — database with a PersistentVolumeClaim for data persistence

Deployment is managed with **Kustomize**:

```
k8s/
├── base/                  # Shared manifests
│   ├── namespace.yaml     # namespace: taskboard
│   ├── backend-*.yaml     # backend Deployment + Service (port 4000)
│   ├── frontend-*.yaml    # frontend Deployment + Service (port 80)
│   ├── postgres-*.yaml    # postgres Deployment + Service + PVC
│   └── kustomization.yaml
├── overlays/
│   └── dev/               # Dev overlay
│       ├── kustomization.yaml   # configMapGenerator: VITE_API_URL=http://taskboard-backend:4000
│       ├── patch-backend.yaml
│       └── patch-frontend.yaml
└── kind-config.yaml       # kind cluster "taskboard" (kindest/node:v1.29.0)
```

The dev overlay switches images to `:dev` tags, sets `NODE_ENV=development`, and injects `VITE_API_URL=http://taskboard-backend:4000` via a ConfigMap.

`k8s/kind-config.yaml` creates a cluster named **taskboard** running `kindest/node:v1.29.0` with a control-plane node and a worker node, and exposes:

- `8080 → 80` (frontend)
- `4000 → 4000` (backend)

## Prerequisites

- [Docker](https://docs.docker.com/get-docker/)
- [kind](https://kind.sigs.k8s.io/docs/user/quick-start/#installation)
- [kubectl](https://kubernetes.io/docs/tasks/tools/)
- [kustomize](https://kubectl.docs.kubernetes.io/installation/kustomize/) — optional; `kubectl apply -k` uses the built-in kustomize

## 1. Create a local kind cluster

```bash
kind create cluster --config k8s/kind-config.yaml
```

## 2. Build and load Docker images locally

kind cannot pull images from a registry unless they are pushed — build them locally and load them into the cluster:

```bash
docker build -t taskboard-backend:dev ./backend

docker build --build-arg VITE_API_URL=http://taskboard-backend:4000 -t taskboard-frontend:dev ./frontend

kind load docker-image taskboard-backend:dev taskboard-frontend:dev --name taskboard
```

## 3. Apply the dev overlay

```bash
kubectl apply -k k8s/overlays/dev/
```

Wait for the deployments to become available:

```bash
kubectl wait --for=condition=available deployment/taskboard-backend -n taskboard --timeout=120s
kubectl wait --for=condition=available deployment/taskboard-frontend -n taskboard --timeout=120s
```

## 4. Run integration tests locally

Port-forward the backend service (in the background):

```bash
kubectl port-forward svc/taskboard-backend 4000:4000 -n taskboard &
```

Then exercise the API:

```bash
# Liveness
curl http://localhost:4000/health

# Database connectivity
curl http://localhost:4000/health/db

# Create a task
curl -X POST http://localhost:4000/tasks \
  -H "Content-Type: application/json" \
  -d '{"title":"Test Task","priority":"high"}'

# List tasks
curl http://localhost:4000/tasks
```

The frontend is reachable at **http://localhost:8080** through the kind `extraPortMappings` (8080 → 80) — no port-forward needed.

## 5. Delete the cluster

When you're done:

```bash
kind delete cluster --name taskboard
```

## CI/CD Workflow

Kubernetes integration testing runs in CI in two places:

### `.github/workflows/kind-test.yml` (standalone)

Triggers on push to `main`/`master` and on pull requests. It runs a single `kind-test` job that:

1. **Checkout** — `actions/checkout@v4`
2. **Setup Buildx** — `docker/setup-buildx-action@v3`
3. **Create kind cluster** — `helm/kind-action@v1.8.0` with `k8s/kind-config.yaml`
4. **Build & load backend image** — `docker/build-push-action@v6` with `load: true` (tag `taskboard-backend:dev`)
5. **Build & load frontend image** — same action, with the `VITE_API_URL=http://taskboard-backend:4000` build-arg
6. **Apply manifests** — `kubectl apply -k k8s/overlays/dev/`
7. **Wait for deployments** — `kubectl wait --for=condition=available` for both `taskboard-backend` and `taskboard-frontend`
8. **Integration tests** — port-forward the backend service and run the same curl checks as above (`/health`, `/health/db`, `POST /tasks`, `GET /tasks`)
9. **Cleanup** — `kind delete cluster --name taskboard` with `if: always()` so the cluster is removed even when tests fail

### `kind-integration` job in `.github/workflows/ci.yml`

The main CI workflow runs the same 9 steps as a `kind-integration` job that runs **after** the `backend` and `frontend` jobs (`needs: [backend, frontend]`), so images are only built and tested once code-level checks pass.

## Troubleshooting

| Symptom | Cause & Fix |
|---|---|
| `ImagePullBackOff` | The `:dev` images only exist locally — they must be loaded into kind, not pulled from a registry. Run `kind load docker-image taskboard-backend:dev taskboard-frontend:dev --name taskboard`. |
| Pods stuck in `Pending` | Check `kubectl get events -n taskboard` and verify the postgres PVC bound (`kubectl get pvc -n taskboard`). |
| Port conflicts on 4000/8080 | A local service is using the port. Stop it, or change the `extraPortMappings` in `k8s/kind-config.yaml` and recreate the cluster. |
| Database connection errors | Postgres must be ready before the backend starts. Check `kubectl logs deploy/taskboard-postgres -n taskboard`. |
| `cluster already exists` | Remove it first: `kind delete cluster --name taskboard`, then recreate. |
| Stale images after code changes | Rebuild and re-load the images, then restart the workloads: `kubectl rollout restart deployment -n taskboard`. |
