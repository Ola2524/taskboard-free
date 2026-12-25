#!/usr/bin/env bash
set -euo pipefail

CLUSTER_NAME=taskboard-kind
NAMESPACE=taskboard

# 1. Create kind cluster
kind create cluster --name "$CLUSTER_NAME" --config k8s/kind-config.yaml

# 2. Build and load images
docker build -t taskboard-backend:latest .
docker build -t taskboard-frontend:latest -f frontend/Dockerfile frontend/
kind load docker-image taskboard-backend:latest --name "$CLUSTER_NAME"
kind load docker-image taskboard-frontend:latest --name "$CLUSTER_NAME"

# 3. Install ingress-nginx
kubectl apply -f https://raw.githubusercontent.com/kubernetes/ingress-nginx/controller-v1.11.3/deploy/static/provider/cloud/deploy.yaml
kubectl -n ingress-nginx wait --for=condition=ready pod --all --timeout=120s

# 4. Apply app manifests
kubectl apply -f k8s/namespace.yaml -f k8s/postgres.yaml -f k8s/postgres-statefulset.yaml -f k8s/postgres-service.yaml -f k8s/backend.yaml -f k8s/backend-service.yaml -f k8s/frontend.yaml -f k8s/frontend-service.yaml -f k8s/ingress.yaml
kubectl -n "$NAMESPACE" wait --for=condition=ready pod --all --timeout=180s

# 5. Show pods
kubectl -n "$NAMESPACE" get pods -o wide

# 6. Cleanup
kind delete cluster --name "$CLUSTER_NAME"
