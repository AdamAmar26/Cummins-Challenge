# Technical Design Document

**Project:** CumminsTech AI — Field Service Engineering Workflow
**Version:** 1.0 | **Date:** 2025
**Team:** Xtern Cummins Challenge

---

## 1. System Architecture

```
┌─────────────────────────────────────────────┐
│              Field Device (PWA)             │
│  React + Vite + Tailwind (Mobile Browser)  │
│                                             │
│  ┌─────────────┐  ┌────────────────────┐   │
│  │  React UI   │  │  Dexie.js          │   │
│  │  4 screens  │  │  IndexedDB Cache   │   │
│  └──────┬──────┘  └────────┬───────────┘   │
│         │ Online            │ Offline       │
│  ┌──────┴───────────────────┴───────────┐  │
│  │    Sync Queue  (offline mutations)    │  │
│  │    Workbox Service Worker             │  │
│  └──────────────────────────────────────┘  │
└──────────────────┬──────────────────────────┘
                   │ HTTPS / WSS
┌──────────────────▼──────────────────────────┐
│              Backend (FastAPI)              │
│                                             │
│  POST /workflow/run  (orchestrator)         │
│  ┌────────────┐ ┌───────────┐ ┌──────────┐ │
│  │ Evidence   │ │  Triage   │ │Escalation│ │
│  │ Agent      │ │  Agent    │ │ Agent    │ │
│  │ (Mistral)  │ │ (Mistral) │ │ (Rules)  │ │
│  └────────────┘ └───────────┘ └──────────┘ │
│                                             │
│  ┌────────────────────┐ ┌────────────────┐ │
│  │ SQLite             │ │ WebSocket      │ │
│  │ decision_logs      │ │ /ws/{clientId} │ │
│  │ service_tickets    │ │ role=tech|sup  │ │
│  │ approval_records   │ └────────────────┘ │
│  └────────────────────┘                    │
│                                             │
│  Ollama (local) → Mistral 7B               │
└──────────────────┬──────────────────────────┘
                   │ WebSocket broadcast
┌──────────────────▼──────────────────────────┐
│           Back-Office (Web Browser)         │
│  React Supervisor Dashboard                 │
│  - Escalation Queue (approve/deny)          │
│  - Audit Log Viewer + CSV export            │
│  - KPI Dashboard                            │
└─────────────────────────────────────────────┘
```

---

## 2. Multi-Agent Design

The orchestrator (`POST /workflow/run`) runs three agents sequentially:

### Agent 1: Evidence Agent
- **Type:** LLM-powered (Mistral 7B via Ollama)
- **Input:** `issue_text`, `evidence` dict, `location_context`
- **Output:** `missing_evidence[]`, `steps[]`, `stop_and_escalate_if[]`
- **Method:** Structured output using `EvidenceOutput.model_json_schema()` as the Ollama `format` parameter
- **Prompt engineering:** Few-shot example with real Cummins ISX fault codes; safety-first framing; no irreversible action suggestion

### Agent 2: Triage Agent
- **Type:** LLM-powered (Mistral 7B via Ollama)
- **Input:** `issue_text`, `evidence` dict, `location_context`
- **Output:** `suspected_root_causes[]`, `risk_level`, `recommended_next_steps[]`, `confidence` (0–1), `safety_notes[]`
- **Method:** Structured output with `TriageOutput.model_json_schema()`; temperature=0 for determinism; 3-attempt retry with fallback
- **Prompt engineering:** Embedded fault code reference table; explicit confidence calibration rules; few-shot example with ISX codes 146 + 195

### Agent 3: Escalation Agent
- **Type:** Rule-based (no LLM) — intentionally deterministic
- **Input:** `TriageOutput`
- **Logic:**
  - `confidence < 0.80` → reason_code `LOW_CONFIDENCE`
  - `risk_level == "high"` → reason_code `HIGH_RISK`
  - Step contains safety-critical phrase → reason_code `SAFETY_ACTION`
- **Output:** `escalation_required`, `reason_codes[]`, `required_role`, `approval_required_for_actions[]`

**Why rule-based escalation?** A language model should not decide whether to escalate to a human. This decision must be deterministic, auditable, and immune to "reasoning away" by the LLM.

---

## 3. Context Store

**Database:** SQLite 3 (via SQLAlchemy 2.0)
**Location:** `decision_logs.sqlite3` (configurable via `SQLITE_PATH` env var)

### Tables

**`decision_logs`** — immutable audit trail
```sql
id, timestamp, workflow_id, ticket_id,
agent_name, agent_version,
input_json, output_json,
confidence, escalation_required,
status, human_approver, notes
```

**`service_tickets`** — field service ticket lifecycle
```sql
id, ticket_id, workflow_id,
status (DRAFT|COLLECTING_EVIDENCE|TRIAGING|PENDING_APPROVAL|APPROVED|IN_PROGRESS|RESOLVED),
priority, issue_text, location_context,
assigned_tech, assigned_supervisor,
evidence_json,
offline_created, created_at, updated_at, synced_at
```

**`approval_records`** — named human decisions (append-only)
```sql
id, decision_log_id, ticket_id,
supervisor_id, supervisor_name,
action (approved|denied|info_requested),
notes, created_at
```

---

## 4. Offline Strategy

### Field Device
- **Local store:** Dexie.js (IndexedDB wrapper) maintains a local copy of tickets and a sync queue
- **Sync queue:** Each mutation (create_ticket, update_ticket, add_evidence) is stored with `operation`, `payload`, `client_timestamp`, `local_id`
- **Service Worker:** Workbox intercepts API calls; failed requests (network error) are captured in the sync queue
- **Online detection:** `navigator.onLine` + `online`/`offline` window events; persistent banner shown when offline

### On Reconnect
1. Frontend calls `POST /sync/reconcile` with all queued mutations
2. Server replays mutations in order
3. **Conflict strategy:** Last-write-wins based on `client_timestamp` vs server `updated_at`; ties and ambiguous conflicts flagged as `SERVER_NEWER` and returned to client for manual review
4. Successfully processed mutations are removed from the IndexedDB sync queue
5. Triage analysis is run server-side on reconnect (no on-device LLM in this implementation)

---

## 5. Security Summary

| Concern | Control |
|---|---|
| Encryption in transit | HTTPS / WSS required in production |
| Encryption at rest | SQLCipher (AES-256) for production SQLite; plain SQLite for dev/demo |
| Secrets management | Environment variables only; `.env` excluded from git via `.gitignore` |
| LLM data boundary | Ollama runs locally; no prompts or evidence data sent to external APIs |
| Input validation | Pydantic v2 schemas enforce type, shape, and range for all API inputs |
| CORS | Configured to `*` for dev; must be restricted to frontend origin in production |
| PII | Synthetic data only in demo; production plan uses tokenization + LDAP for identity |

---

## 6. Model License Declaration

| Model | Version | License | Commercial Use |
|---|---|---|---|
| Mistral 7B Instruct | v0.3 | Apache 2.0 | ✅ Permitted |
| Llama 3.2 3B | (fallback) | Meta Community License | ✅ Permitted (< 700M MAU) |

Mistral 7B is the primary model. The Apache 2.0 license permits commercial use, modification, and distribution without restriction.

---

## 7. Technology Stack

| Layer | Technology |
|---|---|
| LLM runtime | Ollama (local) |
| LLM model | Mistral 7B Instruct |
| Backend framework | FastAPI 0.133 |
| Backend language | Python 3.11 |
| ORM | SQLAlchemy 2.0 |
| Database | SQLite 3 |
| Schema validation | Pydantic 2 |
| WebSocket | FastAPI native + websockets library |
| Frontend framework | React 18 + Vite |
| Frontend language | TypeScript |
| Styling | Tailwind CSS 3 |
| Offline storage | Dexie.js (IndexedDB) |
| PWA | vite-plugin-pwa + Workbox |
| Routing | React Router v6 |
| HTTP client | Axios |
| Synthetic data | Python 3 (generate_synthetic.py) |
| Container | Docker + docker-compose |
