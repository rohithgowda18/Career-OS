# 🚀 Career OS Kubernetes Learning & Deployment Guide

This folder contains production-ready Kubernetes manifests designed to deploy the Career OS microservices platform into any local or cloud Kubernetes cluster.

---

## 📂 Manifest Hierarchy

| File | Resource Kind | Learning Concept |
|---|---|---|
| `00-namespace.yaml` | `Namespace` | Multi-tenancy & cluster isolation (`career-os`) |
| `01-configmap.yaml` | `ConfigMap` | Decoupling application configs & internal service URLs |
| `02-secret.yaml` | `Secret` | Securely injecting passwords, tokens, & API keys |
| `03-postgres.yaml` | `StatefulSet`, `PVC`, `Service` | Stateful workloads, storage persistence, & ClusterIP discovery |
| `04-backend.yaml` | `Deployment`, `Service` | Stateless replicas (x2), Liveness/Readiness probes, resource limits |
| `05-web.yaml` | `Deployment`, `Service` | Serving single-page React frontend with high availability |

---

## ⚡ How to Deploy Step-by-Step

### 1. Build Container Images
Before applying manifests, build your Docker images locally:
```bash
docker build -t career-os-backend:latest ./apps/backend
docker build -t career-os-web:latest ./apps/web
```

### 2. Apply Manifests
Run the following in sequence:
```bash
kubectl apply -f k8s/00-namespace.yaml
kubectl apply -f k8s/01-configmap.yaml
kubectl apply -f k8s/02-secret.yaml
kubectl apply -f k8s/03-postgres.yaml
kubectl apply -f k8s/04-backend.yaml
kubectl apply -f k8s/05-web.yaml
```

*(Or apply all at once: `kubectl apply -f k8s/`)*

### 3. Verify Pods & Services
```bash
# Check all resources running in the namespace:
kubectl get all -n career-os

# Stream logs from your Spring Boot backend:
kubectl logs -f -l app=backend -n career-os

# Forward frontend port to test in your browser (localhost:8080):
kubectl port-forward svc/web-service 8080:80 -n career-os
```

---

## 🎓 Key Kubernetes Concepts You Are Learning:

1. **DNS Service Discovery**:
   Inside Kubernetes, `backend` talks to PostgreSQL using `jdbc:postgresql://postgres-service:5432/event_tracker_db`. No hardcoded IPs needed—Kubernetes CoreDNS automatically resolves service names.
2. **Health Probes**:
   The `livenessProbe` and `readinessProbe` in `04-backend.yaml` automatically ping your Spring Boot `/actuator/health` endpoint. If a container hangs or dies, Kubernetes automatically restarts it.
3. **Zero Data Loss**:
   Even if the `postgres-0` pod is deleted, the `PersistentVolumeClaim` keeps the database files intact on your disk.
