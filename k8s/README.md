# 🎯 Career OS — Simplified Kubernetes Architecture

This setup contains only simple **`Deployment`** + **`Service`** pairs for each component.

No `StatefulSet`, no complex volume claims, no confusing storage classes.

---

## 📂 The Microservices + Database

| File | Component | Internal Port | Description |
|---|---|---|---|
| `00-namespace.yaml` | **Namespace** | - | Creates isolated `career-os` cluster namespace |
| `00-postgres.yaml` | **PostgreSQL** | `5432` | Shared relational database (`event_tracker_db`) |
| `01-service-discovery.yaml` | **Service Discovery** | `8761` | Eureka Registry |
| `02-auth-service.yaml` | **Auth Service** | `8081` | Authentication & User Management |
| `03-ai-extraction-service.yaml` | **AI Extraction** | `8082` | Gemini AI Parsing Service |
| `04-backend.yaml` | **Core Backend** | `8085` | Placements, Events, Skills, Routines |
| `05-api-gateway.yaml` | **API Gateway** | `8080` | Front-door router to all backend services |
| `06-web.yaml` | **Web Frontend** | `5173` | React 19 Client Dashboard |

---

## 🚀 How to Run in Kubernetes

### 1. Build your Docker images:
```bash
docker build -t career-os-service-discovery:latest ./apps/service-discovery
docker build -t career-os-auth-service:latest ./apps/auth-service
docker build -t career-os-ai-extraction-service:latest ./apps/ai-extraction-service
docker build -t career-os-backend:latest ./apps/backend
docker build -t career-os-api-gateway:latest ./apps/api-gateway
docker build -t career-os-web:latest ./apps/web
```

### 2. Launch the entire stack:
```bash
kubectl apply -f k8s/00-namespace.yaml
kubectl apply -f k8s/
```

### 3. Check status:
```bash
kubectl get pods -n career-os
```

### 4. Open in browser:
To view your React frontend on `http://localhost:5173`:
```bash
kubectl port-forward svc/web 5173:5173 -n career-os
```
