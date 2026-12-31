# Kubernetes Layout

This directory contains the Kubernetes manifests for the Taskboard application, organized with the Kustomize base/overlay pattern.

## Layout

```
k8s/
├── base/                  # Shared, environment-agnostic manifests
│   ├── kustomization.yaml
│   ├── namespace.yaml
│   ├── postgres-secret.yaml
│   ├── postgres-statefulset.yaml
│   ├── postgres-service.yaml
│   ├── backend-deployment.yaml
│   ├── backend-service.yaml
│   ├── frontend-deployment.yaml
│   └── frontend-service.yaml
└── overlays/
    └── dev/
        └── kustomization.yaml   # Environment overlay (dev)
```

- **`k8s/base/`** — shared manifests: the `taskboard` Namespace, the Postgres Secret/StatefulSet/Service, and the backend and frontend Deployments and Services.
- **`k8s/overlays/dev/`** — the dev environment overlay. It references `../../base`, sets image tags to `latest` (matching the images built locally by CI), and pins backend/frontend replicas to 1.

## Workloads

| Workload | Port | Details |
|----------|------|---------|
| **postgres** | 5432 | `StatefulSet` with a PersistentVolumeClaim `db-data` (1Gi) so data survives pod restarts. Exposed via a ClusterIP Service. |
| **backend** | 4000 | Runs `npx prisma migrate deploy` before starting `node dist/server.js`, so the database schema is always up to date. |
| **frontend** | 80 | nginx serving the built SPA and proxying `/api/` to the backend Service on port 4000. |

## Secret: `taskboard-postgres`

`k8s/base/postgres-secret.yaml` defines the Secret `taskboard-postgres` with the keys:

- `POSTGRES_USER`
- `POSTGRES_PASSWORD`
- `POSTGRES_DB`
- `DATABASE_URL`

The base manifest ships **placeholder values**. Real deployments must replace them (e.g. with `kustomize edit add secret`, a sealed secret, or an external secrets manager) before applying to a shared cluster.

## Apply locally

```bash
kubectl apply -k k8s/overlays/dev
```

## CI (kind)

The GitHub Actions workflow `.github/workflows/kind-test.yml` builds the backend and frontend images locally, loads them into a kind cluster, and applies the dev overlay (`kubectl apply -k k8s/overlays/dev`) to run the full stack in-cluster.
