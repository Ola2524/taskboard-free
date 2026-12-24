# GHCR Images — taskboard

## What the workflow does

`.github/workflows/push-ghcr.yml` builds and pushes two container images to the
GitHub Container Registry on **every push to `main`**:

- `ghcr.io/Ola2524/taskboard-backend`
- `ghcr.io/Ola2524/taskboard-frontend`

## Tags produced

Each push produces two tags per image:

- `latest` — always points at the most recent successful build from `main`
- `sha-<short-sha>` — immutable tag pinned to the exact commit that was built
  (e.g. `sha-a1b2c3d`)

## Authentication — no new secret required

No new repository secret is needed. The workflow uses the built-in
`GITHUB_TOKEN`, with the `packages: write` permission declared in the workflow,
which grants it permission to push packages to GHCR under this repository's
owner.

## Pulling the images in a cluster

Private GHCR images require a `docker-registry` Secret on the cluster. Create
one with a Personal Access Token that has the `read:packages` scope:

```bash
kubectl create secret docker-registry ghcr-pull \
  --docker-server=ghcr.io \
  --docker-username=<user> \
  --docker-password=<PAT-with-read:packages>
```

Create the secret in the same namespace as the workloads (the `taskboard`
namespace), then reference it on the Deployments:

```yaml
spec:
  template:
    spec:
      imagePullSecrets:
        - name: ghcr-pull
```

## Dev overlay retagging

The dev overlay in `k8s/overlays/dev/kustomization.yaml` retags the base
images to these GHCR `latest` tags, so `kubectl apply -k k8s/overlays/dev`
deploys the images published by the workflow:

- `ghcr.io/Ola2524/taskboard-backend:latest`
- `ghcr.io/Ola2524/taskboard-frontend:latest`
