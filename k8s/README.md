# Kubernetes Manifests

## Directory Layout

- `k8s/base/`: All base resources (namespace, postgres, backend, frontend)
- `k8s/overlays/dev/`: Kind test overlay with image tag patches

## Local Kind Testing

```bash
# 1. Create kind cluster
kind create cluster --name taskboard-kind

# 2. Build and load images
docker build -t taskboard-backend:kind-test --target backend-runtime .
docker build -t taskboard-frontend:kind-test --target frontend-runtime --build-arg VITE_API_URL=http://taskboard-backend:4000 .
kind load docker-image taskboard-backend:kind-test --name taskboard-kind
kind load docker-image taskboard-frontend:kind-test --name taskboard-kind

# 3. Apply
kubectl apply -k k8s/overlays/dev/

# 4. Verify
kubectl -n taskboard get pods
kubectl -n taskboard exec deploy/taskboard-backend -- wget -qO- http://localhost:4000/health
```

## Notes

- The Secret in `k8s/base/secret.yaml` contains dev-only credentials and must be replaced for production.
