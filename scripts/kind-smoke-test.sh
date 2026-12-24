#!/usr/bin/env bash
set -euo pipefail

# Assumes the kind Cluster already exists and kubectl is configured.

echo "Applying dev overlay..."
kubectl apply -k k8s/overlays/dev

echo "Waiting for Postgres StatefulSet..."
kubectl -n taskboard rollout status statefulset/taskboard-db --timeout=120s

echo "Waiting for backend Deployment..."
kubectl -n taskboard rollout status deployment/taskboard-backend --timeout=120s

echo "Waiting for frontend Deployment..."
kubectl -n taskboard rollout status deployment/taskboard-frontend --timeout=120s

echo "Running in-cluster smoke test..."
kubectl -n taskboard run smoke --rm -it --image=curlimages/curl:latest --restart=Never -- \
  sh -c "curl -sf http://taskboard-backend:4000/health && echo && curl -sf http://taskboard-backend:4000/health/db && echo && curl -sf http://taskboard-frontend:80/ | head -c 200"

echo "SMOKE TEST PASSED"
