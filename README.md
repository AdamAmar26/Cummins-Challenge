# CumminsTech AI — Field Service Engineering Workflow

> AI-assisted triage, predictive maintenance, and human-in-the-loop approval for field technicians servicing heavy-duty Cummins diesel engines.

Built for the **Xtern × Cummins Service Engineering Reboot Challenge** · March 2026

---

## What It Does

Field technicians encounter critical engine failures in remote locations — mines, construction sites, logging operations — with limited connectivity and no immediate expert support. Wrong decisions can damage equipment worth hundreds of thousands of dollars or put lives at risk.

**CumminsTech AI** provides:

| Capability | Description |
|---|---|
| **6-Agent AI pipeline** | Knowledge → Evidence → Triage → Escalation → Predictive → Cost Estimation |
| **Semantic vector search (RAG)** | ChromaDB + nomic-embed-text over 170 fault codes and 12 knowledge docs |
| **Calibrated confidence** | Platt scaling maps raw LLM output to empirically accurate probabilities |
| **Predictive maintenance** | Rule-based sensor threshold + PM schedule + recurrence analysis |
| **Parts & cost estimation** | Fault code → parts catalog lookup with labor hours and cost breakdown |
| **Telematics ingestion** | Auto-creates tickets when Cummins Connected Solutions sensor alarms fire |
| **Agentic memory** | Injects historical context from same equipment/location into prompts |
| **Human-in-the-loop** | Supervisor approve/deny with notes before any safety-critical action |
| **Offline-first PWA** | Full ticket creation without connectivity; IndexedDB sync on reconnect |
| **Real-time WebSocket** | Supervisors receive live push alerts; field techs see approval updates instantly |
| **Full audit trail** | Every agent decision logged with input, output, confidence, and human approver |
| **AI Photo Evidence** | Technicians upload photos (gauges, error screens, engine bays) → LLaVA vision model identifies fault codes, readings, and severity in real time |

All AI runs locally using **[Ollama](https://ollama.ai/)** (open-source) — no paid LLM APIs, no data sent to the cloud.

---

## Architecture

```
┌──────────────────────────────┐      HTTPS      ┌─────────────────────┐
│  Vercel (Frontend)           │◄───────────────►│  Supabase           │
│  React + Vite + Tailwind     │                  │  · Auth (JWT)       │
│  PWA · Offline IndexedDB     │                  │  · PostgreSQL       │
└──────────────────────────────┘                  └─────────────────────┘
              │
              │  HTTP  (localhost:8000)
              ▼
┌──────────────────────────────────────────────────────────────┐
│  Local Backend  (FastAPI + SQLite)                            │
│                                                              │
│  POST /workflow/run/start  → 202, pipeline runs in background │
│  POST /workflow/run       → blocks until pipeline completes  │
│       │                                                      │
│       ├── KnowledgeAgent  (RAG + ChromaDB vector search)    │
│       ├── EvidenceAgent   ──► Ollama (llama3 / mistral)     │
│       ├── TriageAgent     ──► Ollama + Platt calibration    │
│       ├── EscalationAgent (rule-based, deterministic)       │
│       ├── PredictiveAgent (rule-based, sensor thresholds)   │
│       └── CostAgent       (parts catalog lookup)            │
│                                                              │
│  POST /ingest/telematics  — auto ticket from sensor alarms  │
│  GET  /stats              — system capability counts         │
│  WS   /ws/{id}            — real-time push events            │
└──────────────────────────────────────────────────────────────┘
              │
              ▼
┌──────────────────────────────┐
│  Ollama  (local LLM server)  │
│  llama3 / mistral            │
│  nomic-embed-text (RAG)      │
└──────────────────────────────┘
```

---

## Prerequisites

Install these **once** on your machine:

| Tool | Install |
|------|---------|
| **Python 3.11+** | [python.org](https://www.python.org/downloads/) |
| **Node.js 18+** | [nodejs.org](https://nodejs.org/) |
| **Ollama** | [ollama.ai/download](https://ollama.ai/download) |
| **Git** | already installed |

---

## One-Time Setup

### Step 1 — Pull Ollama models

Open **PowerShell** and run:

```powershell
ollama pull llama3
ollama pull nomic-embed-text
ollama pull llava
```

- `llama3` = reasoning model used by Triage, Evidence, and Escalation agents
- `nomic-embed-text` = embedding model for semantic vector search in the Knowledge Agent
- `llava` = vision model for AI photo evidence analysis (gauges, error screens, engine bays)

Verify Ollama is running: open `http://localhost:11434` in your browser — it should say `Ollama is running`.

> You can also use `mistral` instead of `llama3`. Set `OLLAMA_MODEL=mistral` in the backend `.env`.

---

### Step 2 — Configure the backend `.env`

The file is at `xtern-agents/.env`. Make sure it contains:

```env
# Supabase (for JWT validation — get from Supabase → Settings → API)
SUPABASE_URL=https://iferxttshbljsxrkedpk.supabase.co
SUPABASE_JWT_SECRET=<your JWT secret from Supabase → Settings → API → JWT Settings>

# Auth (set to false for demos; true requires valid Supabase JWT on every request)
REQUIRE_AUTH=false

# Ollama
OLLAMA_BASE_URL=http://localhost:11434
OLLAMA_MODEL=llama3
OLLAMA_VISION_MODEL=llava

# Database (leave blank = SQLite; fill in for Supabase Postgres)
DATABASE_URL=

# CORS — add your Vercel URL if deploying frontend there
ALLOWED_ORIGINS=https://xtern-cummins-challenge.vercel.app,http://localhost:5173
```

**Where to get the JWT Secret:**
Supabase Dashboard → Your Project → Settings → API → "JWT Settings" section → copy "JWT Secret"

---

### Step 3 — Create a user in Supabase

1. Supabase Dashboard → Authentication → Users → **Add user**
2. Fill in email + password
3. Table Editor → **profiles** table → Add row with:
   - `id` = the user's UUID (shown on the Users page)
   - `role` = `tech` or `supervisor`

---

### Step 4 — Verify Vercel environment variables

On Vercel Dashboard → Project → Settings → Environment Variables, ensure:

| Variable | Value |
|----------|-------|
| `VITE_SUPABASE_URL` | `https://iferxttshbljsxrkedpk.supabase.co` |
| `VITE_SUPABASE_ANON_KEY` | your Supabase anon key |
| `VITE_BACKEND_URL` | `http://localhost:8000` |

---

## Running the App

### Every time you want to demo

**Step 1 — Start the backend** (run from project root):

```powershell
.\START_BACKEND.ps1
```

A new PowerShell window opens showing:
```
  Xtern-Cummins Backend
  http://localhost:8000
```

Leave this window open for the entire session. The backend serves all AI, API, and WebSocket connections.

**Step 2 — Open the app**

Navigate to your Vercel deployment URL. Log in with the Supabase user you created.

> The Vercel frontend automatically connects to `http://localhost:8000` on your machine.

---

### Backend running but still "Backend not responding"?

When you open the **Vercel URL** in the browser, the page is on HTTPS. When it tries to call your **local** backend at `http://localhost:8000`, the browser treats that as "private network access" and sends a special preflight (OPTIONS). If that fails or the backend doesn’t respond exactly as Chrome expects, the real request is blocked and you see "Backend not responding" with no errors in the console.

**Recommended fix — use the local frontend when using a local backend:**

1. Start the backend: `.\START_BACKEND.ps1`
2. In `frontend`, ensure you’re not forcing the backend URL: in `frontend/.env` leave `VITE_BACKEND_URL` unset (or delete it) so the dev server can proxy.
3. Start the frontend: `cd frontend && npm install && npm run dev`
4. Open **http://localhost:5173** in the browser (not the Vercel URL).

The Vite dev server proxies all API and WebSocket traffic to `localhost:8000`, so the browser only talks to `localhost:5173`. There’s no cross-origin and no private-network preflight, so everything works and you won’t see "Backend not responding."

If you prefer to keep using the Vercel URL with a local backend, the backend has been updated to accept the browser’s preflight more reliably. Restart the backend after pulling the latest code and try again; if it still fails, use the local frontend (steps above).

---

### Local frontend development (optional)

If you want to run the frontend locally instead of using Vercel:

```powershell
cd frontend
npm install
npm run dev
```

Opens at **http://localhost:5173**

---

## Demo Walkthrough — Golden Path

1. Log in as a **tech** user
2. Click **Report New Issue**
3. Fill in:
   - Issue: *"Engine temperature gauge in red zone. Coolant steam visible."*
   - Fault codes: `151`, `146`
   - Coolant Temp: `105°C`
   - Location: *Remote construction site*
4. Click **Submit & Analyse with AI**
5. Watch the live status stepper: Filing → AI Triage → Review → Approved
6. AI returns: HIGH risk → **Escalation Required**
7. Switch to a **supervisor** account and go to the Escalation Queue
8. Review AI reasoning, approve the ticket
9. Back in the tech view: ticket moves to **Approved** → click **Start Repair Work**
10. See **Predictive Maintenance Insights** and **Parts & Cost Estimate** cards on the ticket detail page
11. Mark the ticket **Resolved**
12. Check the **AI System** panel on the Dashboard — shows 170 fault codes, 424 training tickets, 12 knowledge docs

---

### Optional: Telematics Simulator (great demo wow-factor)

Simulates a Cummins engine sending real sensor data that auto-creates a ticket:

```powershell
cd dataset
python telematics_simulator.py --scenario overheating --backend http://localhost:8000
```

Available scenarios: `overheating`, `low_oil_pressure`, `turbo_fault`, `aftertreatment_fault`, `electrical_fault`

---

### Optional: Run evaluation harness

```powershell
cd xtern-agents
.venv\Scripts\python -m eval.evaluate_agents --dry-run   # fast, no LLM
.venv\Scripts\python -m eval.evaluate_agents             # full eval (requires Ollama)
```

---

## Tech Stack

**Frontend**
- React 18 + TypeScript + Vite 6
- Tailwind CSS + shadcn/ui
- React Router v6
- Dexie.js (IndexedDB for offline storage)
- Workbox (PWA service worker)
- Axios with Supabase JWT interceptor

**Backend**
- FastAPI 0.133 (Python 3.11)
- SQLAlchemy 2.0 + SQLite (local) / Postgres (production)
- Uvicorn ASGI server
- Pydantic v2 (structured agent I/O)
- Python-dotenv

**AI / ML**
- [Ollama](https://ollama.ai/) local inference server
- `llama3` or `mistral` — Apache 2.0 licence
- `nomic-embed-text` — MIT licence (embeddings for ChromaDB RAG)
- `llava` — LLaVA 1.5 (vision model for photo evidence analysis)
- ChromaDB — Apache 2.0 (vector store, with TF-IDF fallback)
- Platt scaling (logistic regression confidence calibration)

**Infrastructure**
- Vercel (frontend hosting)
- Supabase (auth + PostgreSQL)
- GitHub Actions CI (ruff lint + pytest)

---

## Repository Structure

```
Xtern-Cummins-Challenge/
│
├── START_BACKEND.ps1              ← ONE-CLICK backend launcher (Windows)
├── SUBMISSION_DOCUMENTATION.md   ← Full technical write-up for submission
│
├── frontend/                      ← React + Vite PWA
│   └── src/
│       ├── pages/
│       │   ├── field/             ← Dashboard, NewTicket, TicketDetail
│       │   ├── backoffice/        ← SupervisorDashboard, EscalationQueue, LiveOps, AuditLog
│       │   └── public/            ← Home, About, Services, Contact
│       ├── services/
│       │   ├── api.ts             ← Axios client + all API functions
│       │   └── dataService.ts     ← Data access layer
│       └── types/index.ts         ← All TypeScript domain types
│
├── xtern-agents/                  ← FastAPI backend + all AI agents
│   ├── app/
│   │   ├── main.py                ← All 43 API routes
│   │   ├── agents/
│   │   │   ├── knowledge_agent.py ← RAG fault code lookup + vector search
│   │   │   ├── evidence_agent.py  ← LLM evidence collection
│   │   │   ├── triage_agent.py    ← LLM risk classification + Platt calibration
│   │   │   ├── escalation_agent.py← Rule-based deterministic escalation
│   │   │   ├── predictive_agent.py← NEW: sensor/PM/recurrence analysis
│   │   │   └── cost_agent.py      ← NEW: parts catalog cost estimation
│   │   ├── services/
│   │   │   ├── vector_store.py    ← NEW: ChromaDB semantic search
│   │   │   ├── memory_service.py  ← NEW: cross-ticket historical context
│   │   │   ├── ollama_client.py   ← Ollama HTTP client
│   │   │   └── auth.py            ← Supabase JWT validation
│   │   └── db/models.py           ← SQLAlchemy ORM models
│   ├── calibration/
│   │   ├── calibrate.py           ← Platt scaling model fitting
│   │   └── model.json             ← Fitted calibration parameters
│   ├── eval/
│   │   ├── evaluate_agents.py     ← Multi-metric evaluation harness
│   │   └── compare.py             ← Compare two eval runs side-by-side
│   ├── _smoke_test.py             ← Quick end-to-end sanity check
│   └── requirements.txt
│
├── dataset/
│   ├── fault_codes.json           ← 170 Cummins fault codes (ISX/X15/B6.7/L9/ISB/ISL)
│   ├── synthetic_tickets.json     ← 424 training/eval tickets (20 scenarios)
│   ├── sensor_profiles.json       ← Realistic sensor ranges per fault condition
│   ├── parts_catalog.json         ← Parts + labor cost catalog
│   ├── telematics_simulator.py    ← Sensor stream simulator for demos
│   └── scrapers/
│       ├── expand_fault_codes.py  ← Fault code generator script
│       └── generate_synthetic.py  ← Synthetic ticket generator
│
└── knowledge_base/
    ├── troubleshooting/           ← 7 engine fault diagnosis guides
    ├── procedures/                ← 2 step-by-step procedure docs
    └── safety/                   ← 2 safety warning documents
```

---

## Testing

```powershell
cd xtern-agents

# Lint (must pass for CI to green)
.venv\Scripts\ruff check app/ --select E,F,W --ignore E402,E501

# Unit + integration tests (61 tests)
.venv\Scripts\python -m pytest tests/ -q

# End-to-end agent smoke test
.venv\Scripts\python _smoke_test.py
```

Expected output:
```
[OK] PredictiveAgent  — health=critical, findings=2
[OK] CostAgent        — parts=6, total=$7,078, confidence=high
[OK] KnowledgeAgent   — kb_size=170, matched=2
[OK] MemoryService    — returns gracefully (no DB)
[OK] FastAPI routes   — 43 routes registered
[OK] Ollama           — running at localhost:11434
```

---

## Key API Endpoints

| Method | Path | Description |
|--------|------|-------------|
| `GET` | `/health` | Backend liveness |
| `GET` | `/health/detailed` | DB + Ollama subsystem health |
| `GET` | `/stats` | Fault codes, tickets, KB docs, agent list |
| `POST` | `/workflow/run/start` | **Start workflow in background** → returns 202 immediately (frontend uses this by default) |
| `POST` | `/workflow/run` | Full 6-agent AI pipeline (blocks until complete) |
| `GET` | `/workflow/run/stream` | SSE real-time agent progress |
| `POST` | `/ingest/telematics` | Auto-create ticket from sensor alarm |
| `POST` | `/agent/predictive` | Run Predictive Agent standalone |
| `POST` | `/agent/cost-estimate` | Run Cost Estimation Agent standalone |
| `POST` | `/analyze-image` | AI photo evidence analysis (LLaVA vision) |
| `GET` | `/tickets` | List tickets (filter by status/priority) |
| `POST` | `/tickets` | Create ticket |
| `PATCH` | `/tickets/{id}` | Update status/evidence |
| `GET` | `/approval/pending` | Supervisor approval queue |
| `POST` | `/approval/{log_id}` | Submit approve / deny / info_requested |
| `GET` | `/analytics/overview` | Time-series KPIs |
| `GET` | `/analytics/agent-performance` | Per-agent latency (p50/p95) |
| `GET` | `/logs` | Full audit log with pagination |
| `GET` | `/kpis` | Live KPI metrics |
| `WS` | `/ws/{client_id}` | Real-time WebSocket push |

Interactive API docs: **http://localhost:8000/docs**

---

## Team notes: workflow and deployment

**What changed (for everyone touching backend or frontend):**

1. **Workflow runs in the background**  
   The frontend no longer waits on one long `POST /workflow/run` request. It calls **`POST /workflow/run/start`**, which returns **202** right away while the pipeline runs in a separate backend task. That way `/health` and other requests stay responsive during ticket creation.

2. **Frontend flow**  
   After creating a ticket, the app calls `startWorkflow()` → gets 202 → navigates to the ticket detail page. The ticket page **polls** `GET /tickets/{id}/workflow/latest` every 2s while status is `TRIAGING` until the workflow finishes and the UI updates.

3. **Deploy order**  
   If you deploy backend (e.g. Render) and frontend (e.g. Vercel) separately: **deploy the backend first** so it exposes `POST /workflow/run/start`. The frontend expects this endpoint; without it, ticket creation will 404 or fail after submit.

4. **Backend status and timeouts**  
   - The app **assumes the backend is online** until a health check fails (with retries), so we don’t show “backend not running” on a brief blip.  
   - Request **timeouts** are treated separately from “backend offline”: if a call times out, the user sees “Request took too long…” and the ticket is saved locally for sync later.

5. **Dashboard after creating a ticket**  
   The dashboard retries `fetchTickets` once after a short delay if the first attempt fails, so it recovers when the backend was briefly busy finishing a workflow.

**Files to be aware of:**  
Backend: `xtern-agents/app/main.py` (`/workflow/run/start`, `_execute_workflow_agents`, `_workflow_background`).  
Frontend: `frontend/src/services/api.ts` (`startWorkflow`), `frontend/src/pages/field/NewTicket.tsx` (uses `startWorkflow`), `frontend/src/pages/field/TicketDetail.tsx` (polling when `TRIAGING`), `frontend/src/hooks/useBackendStatus.ts` (assume online).

---

## AI Models Used

| Model | Purpose | Licence |
|-------|---------|---------|
| `llama3` (Meta) | Triage, Evidence, Escalation reasoning | Meta Community Licence ✅ |
| `mistral` (Mistral AI) | Alternative reasoning model | Apache 2.0 ✅ |
| `nomic-embed-text` | Semantic embeddings for RAG | Apache 2.0 ✅ |
| `llava` (LLaVA 1.5) | Photo evidence analysis (vision) | LLaMA 2 Community ✅ |

All models run **locally** via Ollama. No data is sent to any external service.

---

## Design Decisions

**Why open-source LLMs instead of GPT-4?**
Cost (no per-token charges), data privacy (engine fault data stays on-premise), availability (no internet needed in the field), and predictability (pinned model version).

**Why rule-based Predictive and Escalation agents?**
Sensor threshold analysis and safety escalation must be deterministic and auditable. "Coolant temp > 104°C = STOP ENGINE" needs no language model. Rule-based execution is instantaneous, fully explainable, and reliable under all conditions.

**Why Platt scaling confidence calibration?**
LLMs are systematically overconfident. A model claiming 90% confidence may only be correct 70% of the time. Platt scaling fits a 2-parameter sigmoid on historical (score, correct) pairs to map raw outputs to empirically accurate probabilities.

**Why local backend + Vercel frontend?**
Ollama cannot run on free cloud instances. Local execution gives sub-second LLM response for demos. Supabase handles auth so the local backend stays stateless per request.

---

## Synthetic Data Notice

All service tickets in `dataset/` are synthetically generated.  
Fault codes are sourced from public Cummins and SAE J1939 documentation.  
No real vehicles, customers, or Cummins production systems were used.

---

*Xtern × Cummins Service Engineering Reboot Challenge — March 2026*
