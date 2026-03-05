# CumminsTech AI — Field Service Engineering Workflow

> AI-assisted triage and human-in-the-loop approval for junior field technicians servicing heavy-duty Cummins diesel engines.

Built for the **Xtern Cummins Service Engineering Reboot Challenge** · March 2026

---

## What It Does

Field technicians encounter critical engine failures in remote locations — mines, construction sites, logging operations — with limited connectivity and no immediate expert support. Wrong decisions can damage equipment worth hundreds of thousands of dollars or put lives at risk.

**CumminsTech AI** provides:
- **Fault code knowledge retrieval (RAG)** — Knowledge Agent retrieves Cummins ISX J1939 fault code context from a curated database before LLM inference
- **Guided evidence collection** — the AI tells the technician exactly what to measure and photograph before any diagnosis
- **Structured triage** — Mistral 7B analyses fault codes, sensor readings, and location context to classify risk (LOW / MEDIUM / HIGH) with a calibrated confidence score
- **Deterministic escalation** — a rule-based agent (no LLM, fully auditable) automatically requires supervisor approval for HIGH risk, low-confidence, safety-critical actions, or LLM failure
- **Real-time supervisor dashboard** — back-office receives WebSocket push alerts and can approve/deny with notes from any browser
- **Full offline support** — tickets created without connectivity are stored in IndexedDB, synced on reconnect, and automatically run through the AI pipeline post-sync
- **Complete audit trail** — every agent decision is logged with input, output, confidence, and human approver for compliance
- **Agent evaluation harness** — `eval/evaluate_agents.py` measures triage accuracy (precision/recall/F1) against the synthetic ticket dataset (200+ tickets)

---

## Latest Upgrade (2026-03-03)

The project was upgraded with a backend-first intelligence layer, lifecycle parity fixes, and richer dashboards:

- **Workflow telemetry + replay** - persisted timeline events for each workflow run and replay/status endpoints.
- **Supervisor intelligence** - ranked pending approvals with urgency tiers, SLA countdowns, and explainable priority reasons.
- **Executive analytics APIs** - trend, hotspot, performance, and SLA endpoints now drive dashboard charts.
- **Ticket story API** - deterministic narrative endpoint for demo-safe ticket summaries.
- **Fallback controls + readiness** - warmup/readiness APIs plus deterministic demo fallback mode toggles.
- **Parity + lifecycle fixes** - structured workflow outputs available after refresh, dynamic confidence behavior, and clearer `APPROVED -> IN_PROGRESS -> RESOLVED` flows.
- **Field evidence capture upgrade** - expanded required evidence fields aligned with backend triage logic.

For optional Supabase auth and production deployment (PostgreSQL, JWT, Render/Vercel), see `docs/WHAT_YOU_NEED.md` and `docs/deployment/deploy-guide.md`.

See also:
- `docs/upgrade_notes_2026_03_03.md` for full implementation details.
- `docs/changelog.md` for chronological release history.

---

## Architecture

```
┌──────────────────────────────────────────────────────────┐
│                  Field Device  (PWA)                      │
│   React 18 + Vite + Tailwind · Dexie.js · Workbox        │
│   Offline-first · IndexedDB sync queue · HMR dev         │
└────────────────────┬─────────────────────────────────────┘
                     │  HTTP REST + WebSocket
                     │  (Vite dev proxy → 127.0.0.1:8000)
┌────────────────────▼─────────────────────────────────────┐
│                  Backend  (FastAPI)                        │
│                                                           │
│  POST /workflow/run                                       │
│       │                                                   │
│       ├── KnowledgeAgent  (RAG, no LLM — deterministic)  │
│       ├── EvidenceAgent   ──► Ollama (Mistral 7B)        │
│       ├── TriageAgent     ──► Ollama (Mistral 7B)        │
│       └── EscalationAgent (rule-based, no LLM)           │
│                                                           │
│  SQLite or PostgreSQL (when DATABASE_URL set) · SQLAlchemy 2.0  │
│  decision_logs · service_tickets · approval_records · workflow_events │
│  Optional auth: Supabase JWT (REQUIRE_AUTH=true)                 │
│  WebSocket /ws/{client_id}?role=tech|supervisor           │
└────────────────────┬─────────────────────────────────────┘
                     │
┌────────────────────▼─────────────────────────────────────┐
│           Ollama  (local LLM server)                      │
│           Mistral 7B Instruct · Q4_K_M · Apache 2.0      │
└──────────────────────────────────────────────────────────┘
```

---

## Key Features

| Feature | Details |
|---|---|
| **4-Agent AI pipeline** | KnowledgeAgent (RAG) → EvidenceAgent → TriageAgent → EscalationAgent, structured JSON via Pydantic |
| **Human-in-the-loop** | No safety-critical action proceeds without supervisor approval; entire flow is auditable |
| **Offline-first PWA** | Full ticket creation offline; IndexedDB queue + `/sync/reconcile` endpoint with last-write-wins conflict resolution |
| **WebSocket push** | Supervisors receive real-time escalation alerts; field techs receive approval updates instantly |
| **KPI dashboard** | FTFR estimate, escalation rate, avg AI confidence, pending approvals — live metrics |
| **CSV export** | Full audit log exportable to CSV from the browser |
| **Deterministic escalation** | Rule-based agent (threshold 80% confidence, HIGH risk, safety keywords) — cannot be overridden by the LLM |

---

## Screenshots

> **Note:** Run the app locally (`npm run dev` + `uvicorn`) then take screenshots here. Suggested shots:

| View | What to Capture |
|---|---|
| Field Tech Dashboard | Mobile-width, showing 2-3 active tickets with status badges |
| New Ticket / Triage Result | AI confidence meter, risk badge, recommended steps |
| Supervisor Escalation Queue | Card with expanded triage details and approve/deny buttons |
| Audit Log | Expanded decision log showing input/output JSON |

*Once screenshots are captured, embed them here:*
```markdown
![Field Dashboard](docs/screenshots/field-dashboard.png)
![Triage Result](docs/screenshots/triage-result.png)
![Supervisor Queue](docs/screenshots/supervisor-queue.png)
```

---

## Tech Stack

**Frontend**
- React 18 + TypeScript + Vite 6
- Tailwind CSS
- React Router v6
- Dexie.js (IndexedDB wrapper for offline storage)
- Workbox (PWA service worker, network-first caching)
- Lucide React icons

**Backend**
- FastAPI 0.133 (Python 3.11)
- SQLAlchemy 2.0 + SQLite (or PostgreSQL when `DATABASE_URL` is set)
- Optional Supabase JWT auth (`REQUIRE_AUTH`, `SUPABASE_JWT_SECRET` / `SUPABASE_URL`)
- Uvicorn ASGI server
- Pydantic v2 (structured agent I/O validation)
- Python-dotenv

**AI / ML**
- [Ollama](https://ollama.com) local inference server
- Mistral 7B Instruct v0.3 (Q4_K_M quantisation) · Apache 2.0 licence
- Structured output via Ollama JSON schema constraint

---

## Model Licence

| Model | Licence | Commercial Use |
|---|---|---|
| **Mistral 7B Instruct v0.3** | Apache 2.0 | ✅ Permitted |
| Llama 3.2 3B (fallback option) | Meta Community Licence | ✅ Permitted (< 700 M MAU) |

---

## Prerequisites

- Python 3.11+
- Node.js 20+
- [Ollama](https://ollama.com) installed and running

---

## Setup & Run

### 1. Pull the LLM model

```bash
ollama pull mistral
```

### 2. Backend

```bash
cd xtern-agents

# Install dependencies (no virtual env required, but recommended)
pip install -r requirements.txt

# Create environment file (root .env.example has Supabase, DB, and auth vars)
cp ../.env.example .env
# For local demo: keep REQUIRE_AUTH=false; SQLite used if DATABASE_URL is unset

# Start the server (use --reload during development so route/code changes take effect)
python -m uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

Backend: **http://localhost:8000**  
Interactive API docs: **http://localhost:8000/docs**

### 3. Frontend

```bash
cd frontend
npm install --legacy-peer-deps   # use if peer dependency conflicts appear
npm run dev
```

Frontend: **http://localhost:5173**

> The Vite dev server proxies all API and WebSocket traffic to the backend automatically — no CORS or IPv6 issues.  
> For demo, no Supabase env vars are required (name+role login). Set `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` in `.env` for full Supabase auth.

### 4. (Optional) Docker

```bash
# From repo root
docker compose up -d

# Pull model into the Ollama container
docker exec -it cummins_ollama ollama pull mistral
```

---

## Demo Walkthrough — "Golden Path"

1. Open **http://localhost:5173** → sign in (demo: enter any name + select **Field Tech**; or use email/password if Supabase is configured) → Enter
2. Click **Report New Issue**
3. Issue: *"Engine temperature gauge in red zone. Steam visible from under hood."*
4. Location: *Remote construction site*
5. Check fault code **146** · Coolant Temp: `105` · Oil Level: `Low`
6. Click **Submit & Analyse with AI**
7. AI returns: HIGH risk · ~68% confidence → **ESCALATION REQUIRED**
8. **Test offline mode:** DevTools → Network → set Offline → report another ticket → see it stored locally
9. Reconnect → watch sync banner flush the queue automatically
10. Open a second tab → enter a name → **Supervisor** → Enter
11. Supervisor sees the live escalation alert (WebSocket push)
12. Go to **Escalation Queue** → expand ticket → review AI reasoning → click **Approve**
13. Field tech's waiting screen updates instantly via WebSocket
14. Navigate to **Audit Log** → see the complete 3-agent decision trail with inputs/outputs

> **Note:** Mistral 7B on CPU takes approximately 3–5 minutes per AI analysis. On a system with an NVIDIA GPU and Ollama's CUDA support, this reduces to under 10 seconds.

---

## Repository Structure

```
.
├── xtern-agents/               # FastAPI backend
│   ├── app/
│   │   ├── agents/
│   │   │   ├── knowledge_agent.py    # RAG fault code lookup (no LLM)
│   │   │   ├── evidence_agent.py    # LLM-powered evidence collection
│   │   │   ├── triage_agent.py       # LLM-powered risk classification
│   │   │   └── escalation_agent.py  # Rule-based escalation (no LLM)
│   │   ├── db/
│   │   │   ├── database.py           # SQLAlchemy engine + session
│   │   │   ├── models.py             # ORM: DecisionLog, ServiceTicket, ApprovalRecord
│   │   │   └── init_db.py            # create_all on startup
│   │   ├── schemas/
│   │   │   ├── agent_outputs.py      # Pydantic: EvidenceOutput, TriageOutput, etc.
│   │   │   ├── approval.py           # Pydantic: ApprovalRequest, TicketCreate, etc.
│   │   │   └── ticket.py             # Pydantic: Ticket (agent input)
│   │   ├── services/
│   │   │   ├── auth.py               # Optional Supabase JWT verification (get_current_user)
│   │   │   ├── ollama_client.py      # HTTP client for Ollama /api/generate
│   │   │   ├── ws_manager.py         # WebSocket connection manager (role-based broadcast)
│   │   │   ├── sync_service.py       # Offline reconciliation (last-write-wins)
│   │   │   └── logger.py             # DecisionLog persistence helper
│   │   └── main.py                   # FastAPI app, all 13 endpoints + lifespan
│   ├── requirements.txt
│   └── Dockerfile
├── frontend/                   # React PWA
│   ├── src/
│   │   ├── pages/
│   │   │   ├── field/                # NewTicket, Dashboard, TicketDetail, EscalationWait
│   │   │   └── backoffice/           # SupervisorDashboard, EscalationQueue, AuditLog
│   │   ├── components/               # ConfidenceMeter, RiskBadge, StatusBadge, SyncStatus
│   │   ├── context/AuthContext.tsx   # Simple name+role login (demo only)
│   │   ├── hooks/                    # useOnlineStatus, useSync, useWebSocket
│   │   ├── services/
│   │   │   ├── api.ts                # Axios client (relative paths → Vite proxy)
│   │   │   ├── offlineDb.ts          # Dexie IndexedDB schema
│   │   │   ├── syncQueue.ts          # Enqueue + flush offline mutations
│   │   │   └── wsClient.ts           # Auto-reconnecting WebSocket client
│   │   └── types/index.ts            # Shared TypeScript domain types
│   ├── vite.config.ts                # Vite + PWA plugin + dev proxy
│   └── package.json
├── dataset/
│   ├── generate_synthetic.py         # Synthetic ticket generator (63 tickets, 8 scenarios)
│   ├── synthetic_tickets.json        # Pre-generated tickets
│   └── fault_codes.json              # Cummins ISX fault codes with J1939 SPN/FMI
├── docs/
│   ├── technical_design.md
│   ├── governance_safety.md
│   ├── business_sketch.md            # ROI with sensitivity analysis
│   ├── pitch_outline.md              # Includes anticipated Q&A
│   ├── next_steps_pilot.md
│   ├── commercialization_plan.md     # +10 bonus points
│   ├── pricing_economics.md          # +10 bonus points
│   ├── integration_sla.md            # +10 bonus points
│   ├── demo_script.md
│   ├── upgrade_notes_2026_03_03.md   # Latest backend + frontend upgrade details
│   └── model_license_legal.md        # +10 bonus points
├── examples/
│   └── decision_logs.json            # 3 complete workflow examples
├── docker-compose.yml
└── .env.example
```

---

## Changelog

See:
- `docs/changelog.md` for a summary of major changes and implementation updates.
- `docs/upgrade_notes_2026_03_03.md` for the latest backend intelligence, lifecycle, and dashboard upgrade details.

---

## API Reference

| Method | Path | Description |
|---|---|---|
| `GET` | `/health` | Health check + WebSocket connection count |
| `POST` | `/workflow/run` | Full 4-agent pipeline (Knowledge → Evidence → Triage → Escalation) |
| `POST` | `/agent/knowledge` | Direct Knowledge Agent (RAG fault code lookup) |
| `GET` | `/knowledge/stats` | Knowledge base statistics |
| `GET` | `/tickets` | List tickets (filter: status, priority, limit) |
| `POST` | `/tickets` | Create ticket |
| `GET` | `/tickets/{id}` | Ticket detail + decision logs + approvals |
| `PATCH` | `/tickets/{id}` | Update status / evidence / priority |
| `GET` | `/approval/pending` | List pending supervisor approvals |
| `GET` | `/approval/pending/intel` | Ranked pending approvals with urgency tiers and SLA fields |
| `POST` | `/approval/{log_id}` | Submit approved / denied / info_requested |
| `GET` | `/logs` | Audit log (filter: agent, ticket, status, pagination) |
| `GET` | `/logs/export` | Download full audit log as CSV |
| `GET` | `/kpis` | Live KPI metrics |
| `GET` | `/tickets/{id}/workflow/latest` | Reconstruct latest workflow outputs for a ticket |
| `GET` | `/tickets/{ticket_id}/workflow/timeline` | Timeline replay for latest workflow on a ticket |
| `GET` | `/workflows/{workflow_id}/events` | Workflow event stream replay |
| `GET` | `/workflows/{workflow_id}/status` | Current workflow stage/status snapshot |
| `GET` | `/tickets/{ticket_id}/story` | Deterministic narrative summary for a ticket |
| `GET` | `/analytics/overview` | Time-windowed KPI trend and distribution summary |
| `GET` | `/analytics/escalation-hotspots` | Escalation reason/location hotspot analytics |
| `GET` | `/analytics/agent-performance` | Agent latency and throughput metrics |
| `GET` | `/analytics/approval-sla` | Approval SLA trend and breach metrics |
| `GET` | `/health/detailed` | Readiness and subsystem health details |
| `POST` | `/admin/warmup` | Trigger model/readiness warmup |
| `GET` | `/demo/fallback/status` | Read deterministic fallback mode status |
| `POST` | `/demo/fallback/enable` | Enable deterministic fallback mode |
| `POST` | `/demo/fallback/disable` | Disable deterministic fallback mode |
| `POST` | `/sync/reconcile` | Replay offline mutations from field device |
| `POST` | `/frontend-errors` | Report frontend errors for monitoring (204 No Content) |
| `WS` | `/ws/{client_id}?role=tech\|supervisor` | Real-time push notifications |

---

## Design Decisions

**Why rule-based escalation instead of a third LLM?**  
Escalation logic must be deterministic, auditable, and impossible to "reason away" by the model. A rule-based agent guarantees that HIGH risk, low-confidence (<80%), or safety-critical recommended actions always trigger human review — regardless of how the LLM phrases its output.

**Why Mistral 7B locally instead of a cloud API?**  
Field service environments often have restricted or no internet access. Running the model locally via Ollama ensures the AI pipeline works in air-gapped conditions. Mistral 7B under Apache 2.0 also eliminates licensing concerns for commercial deployment.

**Why IndexedDB + sync queue instead of just disabling offline?**  
Field technicians at remote sites may lose connectivity mid-job. Losing ticket data is unacceptable. The offline-first approach with last-write-wins reconciliation ensures no data loss even if the device loses connectivity for extended periods.

---

## Synthetic Data Notice

All service tickets in `dataset/` are synthetically generated by `dataset/generate_synthetic.py`.  
Fault codes are sourced from public Cummins ISX documentation.  
No real vehicles, customers, or Cummins systems were used or referenced.
