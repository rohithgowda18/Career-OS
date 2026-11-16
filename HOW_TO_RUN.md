# Career OS: How to Run & Verify Guide

This comprehensive guide details the exact order of operations to launch, configure, test, and verify all services and founder features in **Career OS**.

---

## 📋 System Architecture & Port Map

| Component | Technology | Directory | Default Port | Description |
|---|---|---|---|---|
| **Database** | PostgreSQL 15 | Root Docker / Local | `5432` | Shared database (`event_tracker_db`) |
| **Service Discovery** | Spring Cloud Eureka | `apps/service-discovery` | `8761` | Microservice registration & discovery |
| **Auth Service** | Spring Boot 3 | `apps/auth-service` | `8081` | User authentication & JWT generation |
| **AI Extraction Service** | Spring Boot 3 + Gemini 2.5 | `apps/ai-extraction-service` | `8082` | AI ATS parsing, interview & outreach generator |
| **Core Backend** | Spring Boot 3 + Hibernate | `apps/backend` | `8085` | Placements, skills, routine, calendar APIs |
| **API Gateway** *(Optional)* | Spring Cloud Gateway | `apps/api-gateway` | `8080` | Unified routing gateway |
| **Web Client** | React 19 + Vite + Tailwind | `apps/web` | `5173` | Modern desktop & mobile PWA dashboard |
| **Chrome Extension** | Chrome MV3 (Vanilla TS/JS) | `apps/extension` | N/A | 1-Click job posting scraper & clipper |

---

## 🛠️ Prerequisites

- **Java Development Kit (JDK):** JDK 17 or JDK 21+ (Java 23 supported).
- **Node.js:** v18.0.0 or higher (v20+ recommended).
- **Package Manager:** `npm` (v10+).
- **Docker Desktop** *(Recommended for database and Eureka)*.
- **Google Chrome** *(For the Chrome Extension)*.

---

## ⚙️ Environment Configuration

Ensure your root `.env` file (or `apps/backend/.env`) contains the following variables. A template is available in `.env.example`:

```env
# Database Credentials
DB_URL=jdbc:postgresql://localhost:5432/event_tracker_db
DB_USERNAME=postgres
DB_PASSWORD=postgres

# Security & Tokens
JWT_SECRET=your_super_secret_jwt_key_at_least_32_characters_long_12345
CORS_ALLOWED_ORIGINS=http://localhost:5173,http://localhost:3000

# AI Configuration (Optional: built-in intelligent fallback is used if empty)
GEMINI_API_KEY=your_gemini_api_key_here
GEMINI_API_MODEL=gemini-2.5-flash

# Eureka Discovery
EUREKA_SERVER_URL=http://localhost:8761/eureka/

# Service Routing
AI_EXTRACTION_SERVICE_URL=http://localhost:8082
```

---

## 🚀 How to Run (Step-by-Step in Order)

### Method 1: 1-Click Native Launcher (Easiest & Recommended)

Simply double-click:
```text
start-all.bat
```
*(Or in PowerShell: `.\start-all.ps1`)*

**What this automatically does:**
1. Verifies your JDK / `JAVA_HOME`.
2. Checks PostgreSQL and starts it automatically if offline.
3. Spawns each microservice in order: Eureka (8761), AI Extraction (8082), Backend (8085), Auth (8081), Gateway (8080), and Web Client (5173).
4. Monitors ports until all 6 services report healthy.
5. Automatically opens **http://localhost:5173** in your default browser.

To cleanly shut down and release all ports:
```text
stop-all.bat
```
*(Or in PowerShell: `.\stop-all.ps1`)*

---

### Method 2: Docker Compose

Run all backend microservices, database, and service discovery in one command:

```powershell
docker compose up -d db service-discovery auth-service ai-extraction-service backend
```

Once running, start the web frontend:
```powershell
npm --prefix apps/web run dev
```

---

### Method 3: Manual Local Startup (Order of Execution)

If running services individually in separate terminal sessions, execute them in this exact order:

#### 1. Start PostgreSQL (Port 5432)
Ensure PostgreSQL is active and the database `event_tracker_db` exists:
```powershell
# Using Docker:
docker run --name careeros-postgres -e POSTGRES_DB=event_tracker_db -e POSTGRES_USER=postgres -e POSTGRES_PASSWORD=postgres -p 5432:5432 -d postgres:15-alpine
```

#### 2. Start Service Discovery (Port 8761)
*(Optional if running in standalone mode, but required for Feign service lookup)*
```powershell
cd apps/service-discovery
mvn spring-boot:run
```
- Dashboard: [http://localhost:8761](http://localhost:8761)

#### 3. Start AI Extraction Service (Port 8082)
```powershell
cd apps/ai-extraction-service
mvn spring-boot:run
```
- Health Check: [http://localhost:8082/actuator/health](http://localhost:8082/actuator/health)

#### 4. Start Core Backend Service (Port 8085)
```powershell
cd apps/backend
mvn spring-boot:run
```
- Health Check: [http://localhost:8085/actuator/health](http://localhost:8085/actuator/health)

#### 5. Start Web Frontend (Port 5173)
```powershell
cd apps/web
npm run dev
```
- Open in Browser: [http://localhost:5173](http://localhost:5173)

#### 6. Load Chrome Extension in Browser
1. Open Google Chrome and go to `chrome://extensions/`.
2. Turn **ON** the **Developer mode** toggle in the top-right corner.
3. Click the **Load unpacked** button.
4. Select the directory:
   ```
   apps/extension
   ```
5. The **Career OS Job Clipper** extension icon will now appear in your browser extensions menu. Pin it for quick access.

---

## 🧪 Step-by-Step Verification Guide

### 1. Verify AI Job Fit & ATS Skill-Gap Analyzer
1. Open the web app at [http://localhost:5173](http://localhost:5173).
2. Log in and navigate to the **Placements** page (`/placements`).
3. Click the **Job Fit** button (target gauge icon) on any placement card or table row.
4. **Expected Results:**
   - **ATS Score Gauge:** Shows a 0–100% computed fit score.
   - **Matched Skills:** Visualized in green badges with checkmarks.
   - **Missing Skills:** Visualized in amber badges with a **`+ Add to Skills`** button.
   - Click **`+ Add to Skills`** on any missing skill — confirm it immediately saves to your user skill profile and displays a success notification.
   - **Tailored Resume Bullets:** Displays action-oriented bullet points matching the specific job requirements. Click **Copy** to verify clipboard copy.

---

### 2. Verify AI Role-Specific Mock Interview & Prep Copilot
1. On the **Placements** page (`/placements`), click the **Mock Interview** button (sparkles icon).
2. Select your test criteria:
   - **Interview Focus:** Technical, System Design, or Behavioral HR.
   - **Difficulty:** Junior, Mid-Level, or Senior/Lead.
3. Click **Generate Tailored Interview Questions**.
4. **Expected Results:**
   - AI generates structured questions tailored specifically to the company and role.
   - Each question has an expandable **"Show Talking Points & Evaluation Rubric"** section outlining key concepts to mention.
   - An interactive **"Your Practice Answer & Notes"** scratchpad is provided with a **Save Practice Notes** button that persists notes locally.

---

### 3. Verify AI Cold Outreach & Referral Pitch Generator
1. On the **Placements** page (`/placements`), click the **Pitch & Outreach** button (paper airplane icon).
2. Select the target recipient (**Hiring Manager**, **Internal Recruiter**, or **Alumni / Peer**) and tone (**Professional & Value-Driven**, **Concise & Direct**, or **Warm & Collegial**).
3. Click **Generate Tailored Outreach Pitches**.
4. **Expected Results:**
   - **LinkedIn InMail Tab:** Generates a high-conversion connection note strictly under 300 characters, complete with live character count (`X / 300`) and 1-click **Copy**.
   - **Cold Email Tab:** Generates an attention-grabbing subject line and a structured STAR email body with independent copy buttons.
   - **Alumni Referral Tab:** Formats a warm, low-pressure referral request for alumni or internal connections.
   - **Outreach Best Practices:** Displays contextual tips for follow-ups and research.

---

### 4. Verify Automated Habit & Coding Streak Sync
1. Navigate to the **Routine & Habits** page (`/routine`).
2. Notice the **Developer Activity Radar** card at the top right of the page.
3. Click the **Sync GitHub Activity** button.
4. Enter your public GitHub username (or any active user, e.g. `torvalds` or your handle).
5. Click **Sync Today's Coding Activity**.
6. **Expected Results:**
   - The backend checks GitHub public event records for today.
   - If commits or pull requests are found, it automatically checks off the daily habit (e.g. *"LeetCode / DSA Practice"* or *"Git Commits"*).
   - A toast notification confirms: *"Successfully synced coding activity! Verified X commits/PRs today."*

---

### 5. Verify 1-Click Job Clipper Chrome Extension
1. Open any public job posting in Chrome on any of the supported portals:
   - **LinkedIn:** `linkedin.com/jobs/view/...`
   - **Greenhouse:** `boards.greenhouse.io/...`
   - **Lever:** `jobs.lever.co/...`
   - **Ashby:** `jobs.ashbyhq.com/...`
   - **Workday:** `*.myworkdayjobs.com/...`
2. Click the **Career OS** extension icon in your browser toolbar.
3. **Expected Results:**
   - The popup automatically scrapes and prefills:
     - Company Name
     - Role / Title
     - Location
     - Full Job Description
   - Click **Clip & Save to Career OS**.
   - Return to the web app (`/placements`) and refresh: the job posting will be saved and visible in your application pipeline.

---

## 🔍 Troubleshooting & FAQs

### Q1: What happens if I don't provide a Gemini API Key?
**Answer:** The AI Extraction Service and Backend are built with an **intelligent heuristic fallback system**. If `GEMINI_API_KEY` is omitted or quota is exceeded, the service automatically extracts keywords, calculates ATS skill overlap, generates STAR interview rubrics, and creates outreach pitches locally with zero downtime.

### Q2: Java Compilation / Lombok Issues on Java 21+ or 23
**Answer:** Both `ai-extraction-service` and `backend` POMs are configured with explicit `maven-compiler-plugin` annotation processor paths using Lombok `1.18.34` and Java 17 compatibility.
To compile cleanly:
```powershell
mvn clean compile
```

### Q3: Web Client Production Build Verification
To test and create an optimized production build of the frontend:
```powershell
npm --prefix apps/web run build
```
The output will be placed in `apps/web/dist/` with PWA service workers generated.

