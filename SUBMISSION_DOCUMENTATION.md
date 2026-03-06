# Cummins AI-Powered Service Ticket System — Submission Documentation

**Team:** Mian Abdullah  
**Challenge:** Xtern × Cummins Service Engineering Reboot  
**Stack:** React + Vite (Vercel) | FastAPI + SQLite (local) | Supabase Auth | Ollama (open-source LLM)

---

## Table of Contents

1. [Project Overview](#1-project-overview)
2. [Architecture](#2-architecture)
3. [Frontend (React + Vite)](#3-frontend)
4. [Backend (FastAPI)](#4-backend)
5. [AI Agent Pipeline](#5-ai-agent-pipeline)
6. [Data Layer](#6-data-layer)
7. [Evaluation & Quality Assurance](#7-evaluation--quality-assurance)
8. [How to Run (Local Setup)](#8-how-to-run-local-setup)
9. [Key Features Summary](#9-key-features-summary)
10. [Design Decisions & Trade-offs](#10-design-decisions--trade-offs)

---

## 1. Project Overview

This system replaces a paper-based / legacy service ticketing process for Cummins field technicians with an **AI-assisted end-to-end workflow**. A field tech reports an engine fault; the system automatically:

- Looks up fault codes from a 170-entry knowledge base
- Performs semantic vector search over troubleshooting guides
- Evaluates evidence sufficiency
- Triages risk level (low / medium / high) with calibrated confidence
- Escalates to supervisors when safety-critical faults are detected
- Provides predictive maintenance forecasts
- Estimates parts & repair costs before work begins
- Auto-ingests tickets from telematics sensor alarms

**All AI runs locally using open-source models via [Ollama](https://ollama.ai/) — no paid LLM APIs required.**

---

## 2. Architecture

```
┌──────────────────────────────┐      HTTPS      ┌─────────────────────┐
│  Vercel (Frontend)           │◄───────────────►│  Supabase           │
│  React + Vite + Tailwind     │                  │  - Auth (JWT)       │
│  https://xtern-cummins-      │                  │  - PostgreSQL DB    │
│  challenge.vercel.app        │                  └─────────────────────┘
│                              │      HTTP       ┌─────────────────────┐
│                              │◄───────────────►│  Local Backend      │
└──────────────────────────────┘   localhost:8000 │  FastAPI + SQLite   │
                                                  │  + AI Agents        │
                                                  │  + Ollama (LLM)     │
                                                  └─────────────────────┘
```

**Why local backend?**
- Ollama cannot run on free Render/Railway instances (requires GPU / enough RAM)
- Local execution gives sub-second LLM response for demos
- Supabase handles auth so the local backend stays stateless-ish

---

## 3. Frontend

**Location:** `frontend/`  
**Deployed at:** Vercel (see `.env.production`)

### Pages

| Route | Component | Description |
|-------|-----------|-------------|
| `/` | `Home.tsx` | Public landing page (Cummins branding) |
| `/about` | `About.tsx` | Company / mission page |
| `/services` | `Services.tsx` | Engine service capabilities |
| `/contact` | `Contact.tsx` | Contact form |
| `/login` | `Login.tsx` | Supabase JWT login |
| `/field` | `Dashboard.tsx` | Field tech dashboard with AI system panel |
| `/field/new` | `NewTicket.tsx` | Multi-step ticket submission |
| `/field/ticket/:id` | `TicketDetail.tsx` | Full AI triage results + predictive + cost estimate |
| `/supervisor` | `SupervisorDashboard.tsx` | Pending approvals, escalation queue |
| `/supervisor/escalations` | `EscalationQueue.tsx` | High-risk ticket management |
| `/supervisor/live` | `LiveOpsTheater.tsx` | Real-time WebSocket ops view |
| `/supervisor/audit` | `AuditLog.tsx` | Full decision log audit trail |

### Key Frontend Components

- **`ConfidenceMeter`** — Animated progress bar showing Platt-calibrated AI confidence (0–100%)
- **`RiskBadge`** — Color-coded low/medium/high risk indicator
- **`StatusBadge`** — Ticket lifecycle stepper (DRAFT → TRIAGING → APPROVED → IN_PROGRESS → RESOLVED)
- **`AppShell` / `TopBar`** — Consistent layout with dark mode, online/offline indicator
- **AI System Panel (Dashboard)** — Shows live count of fault codes (170), training tickets (424), knowledge docs, and all 6 active agents
- **Predictive Insights Panel (TicketDetail)** — Real-time output from the `PredictiveAgent` after triage completes
- **Parts & Cost Estimate Panel (TicketDetail)** — Parts list with part numbers and total repair cost from `CostAgent`
- **Telematics Source Badge** — Identifies auto-ingested tickets from sensor alarms

### Offline Support

Uses **Dexie.js (IndexedDB)** to store tickets locally. A sync queue uploads offline tickets when connectivity is restored. The `useOnlineStatus` hook and `useBackendStatus` hook drive the offline/waking UI states.

---

## 4. Backend

**Location:** `xtern-agents/`  
**Start command:** `.\START_BACKEND.ps1` (Windows PowerShell)

### Core API Endpoints

| Method | Path | Description |
|--------|------|-------------|
| `GET` | `/health` | Backend liveness + WebSocket client count |
| `GET` | `/health/detailed` | DB connectivity, model availability |
| `GET` | `/stats` | Fault code count, ticket count, knowledge doc count, agent list |
| `POST` | `/tickets` | Create a new service ticket |
| `GET` | `/tickets` | List tickets (filterable by status/priority) |
| `GET` | `/tickets/{id}` | Ticket detail with decision logs |
| `PATCH` | `/tickets/{id}` | Update ticket status/evidence |
| `POST` | `/workflow/run` | Run full AI pipeline for a ticket |
| `GET` | `/workflow/run/stream` | SSE stream for real-time agent progress |
| `POST` | `/ingest/telematics` | Auto-create ticket from sensor alarm payload |
| `POST` | `/agent/predictive` | Run Predictive Maintenance Agent standalone |
| `POST` | `/agent/cost-estimate` | Run Parts & Cost Estimation Agent standalone |
| `GET` | `/approval/pending` | Supervisor approval queue |
| `POST` | `/approval/{log_id}` | Submit approve/deny/info-request |
| `GET` | `/analytics/overview` | Time-series: escalations, confidence, resolution |
| `GET` | `/analytics/agent-performance` | Per-agent latency (p50/p95) |
| `GET` | `/logs` | Full decision log with pagination |
| `GET` | `/kpis` | High-level KPIs for supervisor dashboard |
| `WS` | `/ws/{role}` | WebSocket for real-time ticket events |

### Authentication

Every protected endpoint uses `Depends(get_current_user)` which validates the **Supabase JWT** passed in `Authorization: Bearer <token>`. The token is obtained by the React frontend via `supabase.auth.getSession()` and attached by an Axios request interceptor.

### Database

SQLite (`service_data.db`) via SQLAlchemy ORM. Schema:

- `service_tickets` — core ticket data + `equipment_id`, `source`, `triage_risk_level`, `triage_confidence`
- `decision_logs` — per-agent input/output JSON, confidence, escalation flag
- `approval_logs` — supervisor actions with notes
- `workflow_events` — granular per-stage timeline (used for live ops view)

---

## 5. AI Agent Pipeline

All agents are in `xtern-agents/app/agents/`. They run locally using **Ollama** (no OpenAI API key needed).

### Agent 1: Knowledge Agent (`knowledge_agent.py`)

**Purpose:** Look up fault codes and retrieve relevant documentation.

- Loads `dataset/fault_codes.json` (170 Cummins fault codes: ISX, X15, B6.7, L9, ISB, ISL families)
- Each code includes: description, severity, SPN/FMI numbers, engine family, recommended action, derate behavior, SAE J1939 reference
- **NEW: ChromaDB Vector RAG** — embeds all fault codes + knowledge base Markdown files using `nomic-embed-text` (via Ollama). Enables semantic search: "engine getting hot" finds coolant-related codes without exact keyword match
- **Fallback:** TF-IDF keyword search when Ollama/ChromaDB is unavailable — system never fails

**Output:** Matched fault codes, highest implied risk, context block for downstream agents.

### Agent 2: Evidence Agent (`evidence_agent.py`)

**Purpose:** Identify missing diagnostic data that would improve triage accuracy.

- Analyzes provided evidence (sensor readings, fault codes, maintenance history)
- Returns: missing fields, data collection steps, stop-and-escalate triggers
- Uses Ollama LLM with a structured prompt and JSON output format

### Agent 3: Triage Agent (`triage_agent.py`)

**Purpose:** Determine root cause and risk level.

- Receives: issue text, fault code context, evidence analysis, memory context
- Returns: suspected root causes (ranked), risk level, recommended repair steps, safety notes
- **NEW: Platt Scaling Calibration** — raw LLM confidence is passed through a logistic regression calibrator (fitted on historical evaluation data) to produce empirically accurate probabilities. An LLM claiming "90% confidence" may only be right 75% of the time; calibration corrects this.
- **NEW: Memory Service** — injects historical resolved tickets for the same equipment ID or fault family, so the agent learns from past repairs

### Agent 4: Escalation Agent (`escalation_agent.py`)

**Purpose:** Decide if supervisor approval is required before work begins.

- Hard-coded rules for STOP ENGINE faults (codes 151, 415, etc.) always escalate
- LLM reasoning for ambiguous cases
- Returns: escalation required (bool), reason codes, required role, approval-required actions

### Agent 5: Predictive Maintenance Agent (`predictive_agent.py`) — NEW

**Purpose:** Proactive health monitoring beyond the current fault.

- **Rule-based** (no LLM required — runs in milliseconds)
- Checks sensor readings against threshold profiles from `dataset/sensor_profiles.json`
- Cross-references PM schedule (oil change, coolant flush, DPF regen) against engine hours
- Counts fault recurrences for same equipment using `memory_service.py`
- Returns: overall health (good/fair/poor/critical), specific findings, estimated days to failure, proactive recommendations

### Agent 6: Parts & Cost Estimation Agent (`cost_agent.py`) — NEW

**Purpose:** Give technicians and supervisors a repair cost estimate before ordering parts.

- **Rule-based** (no LLM required)
- Looks up `dataset/parts_catalog.json` by fault code → maps to parts with:
  - Part name, Cummins part number(s), unit cost, labor hours
- Calculates: parts cost + labor cost (at $125/hr) = total estimate
- Confidence level based on how many fault codes had matching parts

### Memory Service (`services/memory_service.py`) — NEW

Queries the database for recently resolved tickets matching:
1. Same equipment ID
2. Same location context
3. Same fault code family

Formats a compact context block injected into Triage Agent prompts. Also provides `count_recent_recurrences()` used by the Predictive Agent.

### Vector Store (`services/vector_store.py`) — NEW

ChromaDB-backed persistent vector index:
- Documents: all fault code descriptions + all knowledge base Markdown files
- Embeddings: `nomic-embed-text` via Ollama (384-dim)
- Fallback: TF-IDF with cosine similarity (pure Python, no external dependencies)
- Used by: Knowledge Agent for semantic similarity search

---

## 6. Data Layer

### Fault Codes (`dataset/fault_codes.json`)

**170 codes** across Cummins engine families (ISX, X15, B6.7, L9, ISB, ISL, QSB, QSL).

Fields per code:
- `code`, `description`, `severity` (low/medium/high/critical)
- `system` (ECM, cooling, fuel, aftertreatment, turbo, electrical, oil)
- `spn`, `fmi` — SAE J1939 identifiers
- `engine_family` — list of applicable engines
- `recommended_action` — exact technician instruction
- `derate_behavior` — power reduction / shutdown behavior
- `source_ref` — SAE J1939 standard reference

Generator script: `dataset/scrapers/expand_fault_codes.py`

### Sensor Profiles (`dataset/sensor_profiles.json`)

Realistic sensor reading ranges for 10 fault conditions:
`normal`, `overheating`, `low_oil_pressure`, `turbo_fault`, `aftertreatment_fault`, `electrical_fault`, `multi_fault`, `compression_reduction`, `intake_pressure_reduction`, `fuel_injection_reduction`

17 sensor channels including: coolant temp, oil pressure, boost pressure, DPF differential pressure, DEF level, EGR position, exhaust gas temp.

Also includes `fault_code_sensor_signatures` — maps specific fault codes to their primary sensor deviations.

### Synthetic Training Tickets (`dataset/synthetic_tickets.json`)

**424 tickets** across 20 fault scenarios:
overheating, low oil pressure, turbo faults, aftertreatment/DPF/SCR, fuel system, electrical/ECM, cooling system, EGR, oil cooling, transmission, air intake, battery/charging, fuel contamination, injector balance, DPF regen failure, intermittent faults, environmental edge cases, contradictory evidence, repeat offenders, cascading multi-faults.

Each ticket includes `_meta.expected_root_cause` and `_meta.expected_safety_notes` for evaluation scoring.

### Knowledge Base (`knowledge_base/`)

12 Markdown documents organized into:

**Troubleshooting Guides:**
- `overheating.md` — Fault codes 144/145/146/151/195/196/278/488/4001/5006/5007; STOP ENGINE conditions
- `low_oil_pressure.md` — Codes 415/197/227; normal pressure ranges; diagnostic steps
- `turbocharger_faults.md` — Under-boost, over-boost, oil starvation, oil leakage
- `aftertreatment_dpf_scr.md` — DPF soot load thresholds, forced regen procedure, EPA inducement
- `fuel_system.md` — HPCR rail pressure, injector faults, water-in-fuel, safety warnings
- `electrical_ecm.md` — ECM critical failures, J1939 CAN bus, voltage sensor supply
- `intermittent_faults.md` — Wiring, thermal expansion, vibration, data logging guidance

**Procedures:**
- `coolant_system_inspection.md` — Step-by-step inspection checklist
- `dpf_forced_regeneration.md` — Cummins INSITE procedure, safety checklist

**Safety:**
- `high_pressure_fuel_safety.md` — HPCR injection wound risk (medical emergency), PPE requirements
- `high_voltage_precautions.md` — Generator set, arc flash, emergency response

### Parts Catalog (`dataset/parts_catalog.json`)

85+ parts across systems: cooling, lubrication, fuel, aftertreatment, turbo, electrical, filters.

Each entry: part name, part numbers, unit cost (USD), labor hours, applicable fault codes, notes.

Labor operations library: standard jobs with time estimates (oil change 0.75h, DPF forced regen 2.5h, ECM replacement 4.0h, etc.)

### Telematics Simulator (`dataset/telematics_simulator.py`)

Simulates Cummins Connected Solutions sensor streams. Configurable fault scenarios. Sends `POST /ingest/telematics` when alarm thresholds breach, auto-creating high-priority tickets.

Usage:
```bash
cd dataset
python telematics_simulator.py --scenario overheating --backend http://localhost:8000
```

---

## 7. Evaluation & Quality Assurance

**Location:** `xtern-agents/eval/`

### Evaluation Harness (`evaluate_agents.py`)

Runs the full AI pipeline against the 424 synthetic tickets and measures:

| Metric | Description |
|--------|-------------|
| Risk Classification Accuracy | Predicted vs. expected risk level (low/medium/high) |
| Macro F1 Score | Balanced across all risk classes |
| Root Cause Quality | Fuzzy overlap between predicted and expected root causes |
| Safety Coverage | Fraction of expected safety notes captured |
| Step Actionability | % of recommended steps containing concrete action verbs |
| Confidence Calibration | ECE (Expected Calibration Error) after Platt scaling |
| Latency (p50/p95/p99) | Pipeline duration percentiles in milliseconds |

Saves timestamped history to `eval/history/` and exports calibration data to `eval/calibration_data.json`.

**Regression Gate:** Fails build if Macro F1 drops >2 percentage points from previous run.

### Comparison Tool (`eval/compare.py`)

```bash
cd xtern-agents
python -m eval.compare --latest    # compare last 2 runs
python -m eval.compare a.json b.json  # compare specific runs
```

### Confidence Calibration (`calibration/calibrate.py`)

Fits Platt scaling (logistic regression: `σ(a·x + b)`) on `(raw_confidence, correct)` pairs.

```bash
cd xtern-agents
python -m calibration.calibrate --fit    # fit and save model
python -m calibration.calibrate --eval   # show calibration curve
```

Fitted parameters saved to `calibration/model.json`.

---

## 8. How to Run (Local Setup)

### Prerequisites

- Python 3.11+
- Node.js 18+
- [Ollama](https://ollama.ai/) installed and running (`ollama serve`)
- Ollama models: `ollama pull llama3` and `ollama pull nomic-embed-text`

### Step 1: Backend

```powershell
# From project root
.\START_BACKEND.ps1
```

This script:
1. Creates/activates the Python venv at `xtern-agents/.venv`
2. Installs requirements
3. Starts uvicorn on `http://localhost:8000`

### Step 2: Frontend (local dev)

```powershell
cd frontend
npm install
npm run dev
# Opens at http://localhost:5173
```

### Step 3: Run Evaluation (optional)

```powershell
cd xtern-agents
python -m eval.evaluate_agents --dry-run   # fast smoke test
python -m eval.evaluate_agents             # full eval (requires Ollama)
```

### Step 4: Run Telematics Simulator (optional)

```powershell
cd dataset
python telematics_simulator.py --scenario low_oil_pressure
```

### Environment Variables

**Frontend** (`.env.local`):
```
VITE_SUPABASE_URL=https://iferxttshbljsxrkedpk.supabase.co
VITE_SUPABASE_ANON_KEY=<anon key>
VITE_BACKEND_BASE_URL=http://localhost:8000
```

**Backend** (`xtern-agents/.env`):
```
SUPABASE_URL=https://iferxttshbljsxrkedpk.supabase.co
SUPABASE_ANON_KEY=<anon key>
SUPABASE_SERVICE_ROLE_KEY=<service role key>
SECRET_KEY=<any random string>
OLLAMA_BASE_URL=http://localhost:11434
OLLAMA_MODEL=llama3
DATABASE_URL=sqlite:///./service_data.db
```

---

## 9. Key Features Summary

### Core Workflow
- [x] Field tech submits ticket with fault codes, sensor readings, location
- [x] AI pipeline runs automatically (Knowledge → Evidence → Triage → Escalation)
- [x] Real-time SSE stream shows agent progress in the UI
- [x] Supervisor approves/denies via approval queue
- [x] Tech marks ticket resolved; full audit trail preserved

### Intelligence Features
- [x] 170 Cummins fault codes (ISX/X15/B6.7/L9/ISB/ISL) with SAE J1939 references
- [x] ChromaDB semantic vector search over fault codes + knowledge base
- [x] TF-IDF fallback when Ollama is offline
- [x] Platt-scaled confidence calibration (not just raw LLM overconfidence)
- [x] Memory service injects historical context from same equipment
- [x] Predictive Maintenance Agent (rule-based, <10ms) with sensor threshold analysis
- [x] Parts & Cost Estimation Agent with Cummins parts catalog

### Data & Evaluation
- [x] 424 synthetic tickets across 20 fault scenarios
- [x] 12 Markdown knowledge base documents (troubleshooting + procedures + safety)
- [x] Multi-dimensional evaluation: accuracy, safety coverage, root cause, latency
- [x] Regression gate: CI fails if Macro F1 drops >2%
- [x] Calibration data export and comparison tool

### Operations
- [x] Offline-first PWA with IndexedDB sync queue
- [x] WebSocket real-time ops theater for supervisors
- [x] Telematics ingestion endpoint for auto-ticket creation
- [x] Telematics simulator for demo/testing
- [x] Dark mode throughout
- [x] Full audit log with per-agent decision JSON

---

## 10. Design Decisions & Trade-offs

### Why open-source LLMs (Ollama) instead of GPT-4?

1. **Cost:** No per-token charges. Critical for a production system processing thousands of tickets.
2. **Data privacy:** Engine fault data and fleet location never leave the company's infrastructure.
3. **Availability:** No internet dependency during field operations in low-connectivity areas.
4. **Predictability:** Model version is pinned; no surprise behavior changes from provider updates.

**Trade-off:** Smaller models (llama3:8b) produce lower-quality reasoning than GPT-4. Mitigated by:
- Structured JSON prompts with explicit schema validation
- Hard rule overrides for safety-critical decisions (STOP ENGINE faults)
- Calibrated confidence so uncertain outputs are appropriately flagged

### Why a rule-based Predictive Agent instead of LLM?

Sensor threshold analysis is deterministic — "coolant temp > 104°C = overheating" needs no language model. Rule-based execution is:
- Instantaneous (no GPU required)
- Fully explainable (every finding has a specific threshold reference)
- Reliable under all conditions

### Why SQLite locally instead of Postgres in production?

For the demo/competition setup, SQLite eliminates all networking complexity. In a production Cummins deployment, the backend would use Supabase Postgres directly (all the SQLAlchemy models are compatible).

### Why Platt Scaling instead of temperature scaling?

Temperature scaling requires a held-out validation set and GPU access for parameter fitting. Platt scaling fits a simple 2-parameter sigmoid on any (score, label) pairs, making it practical to run locally on evaluation data and update as new tickets are resolved.

---

## File Structure

```
Xtern-Cummins-Challenge/
├── frontend/                     # React + Vite frontend
│   └── src/
│       ├── pages/
│       │   ├── field/            # Tech-facing pages
│       │   ├── backoffice/       # Supervisor-facing pages
│       │   └── public/           # Marketing pages
│       ├── components/           # Shared UI components
│       ├── services/             # API layer (api.ts, dataService.ts)
│       └── types/index.ts        # All TypeScript types
│
├── xtern-agents/                 # FastAPI backend + AI agents
│   ├── app/
│   │   ├── main.py               # All API routes
│   │   ├── agents/               # 6 AI agents
│   │   ├── services/             # vector_store.py, memory_service.py
│   │   └── db/models.py          # SQLAlchemy models
│   ├── calibration/              # Platt scaling calibrator
│   └── eval/                     # Evaluation harness + history
│
├── dataset/
│   ├── fault_codes.json          # 170 Cummins fault codes
│   ├── synthetic_tickets.json    # 424 training/eval tickets
│   ├── sensor_profiles.json      # Realistic sensor ranges per fault condition
│   ├── parts_catalog.json        # Parts + labor cost catalog
│   ├── telematics_simulator.py   # Sensor stream simulator
│   └── scrapers/
│       ├── expand_fault_codes.py # Fault code generator script
│       └── generate_synthetic.py # Synthetic ticket generator
│
├── knowledge_base/
│   ├── troubleshooting/          # 7 engine fault guides
│   ├── procedures/               # 2 step-by-step procedure docs
│   └── safety/                   # 2 safety warning documents
│
├── START_BACKEND.ps1             # One-click backend launcher
└── SUBMISSION_DOCUMENTATION.md   # This file
```

---

*Submitted for the Xtern × Cummins Service Engineering Challenge — March 2026*
