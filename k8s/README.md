# 🎯 Career OS — Kubernetes Microservices Architecture

This setup satisfies all 5 Microservices Lab Rubric criteria using clean **`Deployment`** + **`Service`** pairs.

---

## 📂 Services & Databases

| File | Component | Port | Purpose |
|---|---|---|---|
| `00-namespace.yaml` | **Namespace** | - | Creates isolated `career-os` cluster namespace |
| `00-postgres.yaml` | **2 Separate Databases** | `5432` | `postgres-auth` (`career_os_auth_db`) + `postgres-backend` (`event_tracker_db`) |
| `01-service-discovery.yaml` | **Service Discovery** | `8761` | Eureka Registry |
| `02-auth-service.yaml` | **Auth Service** | `8081` | Auth, OAuth2, & Publishes `user.registered` async event |
| `03-ai-extraction-service.yaml` | **AI Extraction** | `8082` | Gemini AI Extraction & Job Fit (Sync OpenFeign target) |
| `04-backend.yaml` | **Core Backend** | `8085` | Consumes `user.registered` async event + Resilience fallbacks |
| `05-api-gateway.yaml` | **API Gateway** | `8080` | JWT Auth verified at Gateway (`JwtAuthGatewayFilter`) |
| `06-web.yaml` | **Web Frontend** | `5173` | React 19 Client Dashboard |
| `07-rabbitmq.yaml` | **RabbitMQ** | `5672`, `15672` | Async Event Broker (`career-os.events`) |

---

## 🚀 Deploy on Minikube (20/20 Rubric Demo)

### 1. Build JARs & Docker Images inside Minikube
```powershell
minikube -p minikube docker-env --shell powershell | Invoke-Expression

mvn -f apps/service-discovery/pom.xml clean package -DskipTests
mvn -f apps/auth-service/pom.xml clean package -DskipTests
mvn -f apps/ai-extraction-service/pom.xml clean package -DskipTests
mvn -f apps/backend/pom.xml clean package -DskipTests
mvn -f apps/api-gateway/pom.xml clean package -DskipTests

docker build -t career-os-service-discovery:latest ./apps/service-discovery
docker build -t career-os-auth-service:latest ./apps/auth-service
docker build -t career-os-ai-extraction-service:latest ./apps/ai-extraction-service
docker build -t career-os-backend:latest ./apps/backend
docker build -t career-os-api-gateway:latest ./apps/api-gateway
docker build -t career-os-web:latest ./apps/web
```

### 2. Apply All Manifests
```powershell
kubectl apply -f k8s/00-namespace.yaml
kubectl apply -f k8s/00-postgres.yaml
kubectl apply -f k8s/07-rabbitmq.yaml
kubectl apply -f k8s/01-service-discovery.yaml
kubectl apply -f k8s/02-auth-service.yaml
kubectl apply -f k8s/03-ai-extraction-service.yaml
kubectl apply -f k8s/04-backend.yaml
kubectl apply -f k8s/05-api-gateway.yaml
kubectl apply -f k8s/06-web.yaml
```

### 3. Demo Each Rubric Item
- **Resilience Demo** (bring down `ai-extraction-service` while `backend` & `web` keep answering with fallback):
  ```powershell
  kubectl scale deploy ai-extraction-service --replicas=0 -n career-os
  ```
- **Gateway Security Demo** (returns `401 Unauthorized` directly from `api-gateway`):
  ```powershell
  curl.exe -i http://localhost:8080/api/placements
  ```
- **Async Event Demo** (register a user, then check logs for `user.registered` RabbitMQ event):
  ```powershell
  kubectl logs -l app=backend -n career-os | Select-String "Async RabbitMQ"
  ```

---

## 🛑 How to Stop (When Done)

1. Press `Ctrl+C` in your two `kubectl port-forward` terminals.
2. Stop Minikube cleanly:
   ```powershell
   minikube stop
   ```
   *(⚠️ Never run `minikube delete` — that wipes your cluster, secrets, and images.)*

---

## ▶️ How to Start (For Your Demo)

1. Open **Docker Desktop** and wait until it's running.
2. Start Minikube:
   ```powershell
   minikube start
   ```
3. Wait until all 9 pods show `1/1 Running` (~30–60 seconds):
   ```powershell
   kubectl get pods -n career-os -w
   ```
4. Once all 9 are `1/1 Running`, press `Ctrl+C` and open two PowerShell terminals:

   **Terminal 1 (API Gateway):**
   ```powershell
   kubectl port-forward svc/api-gateway 8080:8080 -n career-os
   ```

   **Terminal 2 (Frontend):**
   ```powershell
   kubectl port-forward svc/web 5173:5173 -n career-os
   ```
5. Open `http://localhost:5173` in your browser!

---

## 🎯 Quick Demo Commands (Optional 3rd Terminal)

- **Gateway Security (`401`):**
  ```powershell
  curl.exe -i http://localhost:8080/api/placements
  ```
- **Resilience (kill AI service):**
  ```powershell
  kubectl scale deploy ai-extraction-service --replicas=0 -n career-os
  ```
  *(Restore with `--replicas=1`)*
- **Async RabbitMQ + Email Logs:**
  ```powershell
  kubectl logs -l app=backend -n career-os | Select-String "Async RabbitMQ"
  ```
