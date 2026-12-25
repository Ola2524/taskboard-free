#!/usr/bin/env bash
set -euo pipefail

NAMESPACE=taskboard

step() { echo "==> $1"; }

cleanup() {
  if [[ -n "${PF_PID:-}" ]]; then
    kill "$PF_PID" 2>/dev/null || true
  fi
}
trap cleanup EXIT

step "Applying Kubernetes manifests"
kubectl apply -f k8s/namespace.yaml
kubectl apply -f k8s/ -n "$NAMESPACE"

step "Waiting for Postgres StatefulSet pod"
kubectl -n "$NAMESPACE" wait --for=condition=ready pod -l app=taskboard-postgres --timeout=120s

step "Waiting for backend Deployment pod"
kubectl -n "$NAMESPACE" wait --for=condition=ready pod -l app=taskboard-backend --timeout=120s

step "Waiting for frontend Deployment pod"
kubectl -n "$NAMESPACE" wait --for=condition=ready pod -l app=taskboard-frontend --timeout=60s

step "Smoke testing backend /health"
kubectl -n "$NAMESPACE" port-forward svc/taskboard-backend 14000:4000 &
PF_PID=$!
sleep 3
curl -sf http://127.0.0.1:14000/health | grep -q '"status":"ok"'
kill $PF_PID 2>/dev/null || true
PF_PID=""

step "Smoke testing frontend /"
kubectl -n "$NAMESPACE" port-forward svc/taskboard-frontend 18080:80 &
PF_PID=$!
sleep 3
curl -sf http://127.0.0.1:18080/ | grep -qi 'html'
kill $PF_PID 2>/dev/null || true
PF_PID=""

echo "Kubernetes smoke test passed."
