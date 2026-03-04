# CumminsTech AI — Master Improvement Prompt

> **Purpose:** Paste this entire document into an AI coding assistant (Cursor, Copilot, etc.) as a single prompt. It describes **what** to build at every layer of the project, grounded in the exact current codebase. It does **not** prescribe implementation details — the AI should determine the best approach for each item.

---

## 0. CURRENT SYSTEM SNAPSHOT (read this first)

You are working on **CumminsTech AI**, an AI-assisted field service engineering workflow for Cummins diesel engines. The system helps junior field technicians diagnose faults and routes high-risk or low-confidence decisions to human supervisors for approval.

### Architecture

```
Field Device (React PWA) ──HTTPS/WSS──▶ FastAPI Backend ──▶ Ollama (Mistral 7B local)
                                              │
                                              ▼
                                     SQLite (decision_logs,
                                      service_tickets,
                                      approval_records,
                                      workflow_events)
                                              │
                                              ▼
                                  Supervisor Dashboard (React)
```

### Agent Pipeline (sequential orchestration via `POST /workflow/run`)

| Order | Agent | Type | File | What It Does |
|-------|-------|------|------|--------------|
| 0 | KnowledgeAgent | Deterministic (RAG dictionary lookup) | `xtern-agents/app/agents/knowledge_agent.py` | Looks up fault codes in `dataset/fault_codes.json` (35 ISX codes with J1939 SPN/FMI). Returns matched codes, severity, risk, and a context block for the next agent. |
| 1 | EvidenceAgent | LLM (Mistral 7B) | `xtern-agents/app/agents/evidence_agent.py` | Analyzes issue text and evidence. Returns missing evidence, suggested steps, and stop-and-escalate conditions. |
| 2 | TriageAgent | LLM (Mistral 7B) | `xtern-agents/app/agents/triage_agent.py` | Diagnoses root causes, assigns risk level and confidence (0–1), recommends next steps, adds safety notes. Uses Knowledge Agent context. |
| 3 | EscalationAgent | Rule-based (no LLM) | `xtern-agents/app/agents/escalation_agent.py` | Applies deterministic thresholds: confidence < 0.80 → escalate, risk == high → escalate, safety phrase detected → escalate, LLM unavailable → escalate. |

### Backend — 32 API Endpoints (FastAPI)

**File:** `xtern-agents/app/main.py` (~1,619 lines)

| Category | Endpoints |
|----------|-----------|
| Health | `GET /health`, `GET /health/detailed`, `POST /admin/warmup` |
| Demo Mode | `GET /demo/fallback/status`, `POST /demo/fallback/enable`, `POST /demo/fallback/disable` |
| WebSocket | `WS /ws/{client_id}` |
| Tickets | `GET /tickets`, `POST /tickets`, `GET /tickets/{ticket_id}`, `PATCH /tickets/{ticket_id}`, `GET /tickets/{ticket_id}/workflow/latest`, `GET /tickets/{ticket_id}/workflow/timeline`, `GET /tickets/{ticket_id}/story` |
| Workflows | `GET /workflows/{workflow_id}/events`, `GET /workflows/{workflow_id}/status` |
| Approval | `GET /approval/pending`, `GET /approval/pending/intel`, `POST /approval/{log_id}` |
| Logs | `GET /logs`, `GET /logs/export` |
| KPIs | `GET /kpis` |
| Analytics | `GET /analytics/overview`, `GET /analytics/escalation-hotspots`, `GET /analytics/agent-performance`, `GET /analytics/approval-sla` |
| Sync | `POST /sync/reconcile` |
| Agents (direct) | `POST /agent/knowledge`, `GET /knowledge/stats`, `POST /agent/evidence`, `POST /agent/triage`, `POST /agent/escalate` |
| Workflow | `POST /workflow/run` |

### Backend — Data Models

**File:** `xtern-agents/app/db/models.py`

| Model | Table | Key Columns |
|-------|-------|-------------|
| DecisionLog | `decision_logs` | id, timestamp, workflow_id, ticket_id, agent_name, agent_version, input_json, output_json, confidence, escalation_required, status, human_approver, notes |
| ServiceTicket | `service_tickets` | id, ticket_id, workflow_id, status (DRAFT→COLLECTING_EVIDENCE→TRIAGING→PENDING_APPROVAL→APPROVED→IN_PROGRESS→RESOLVED), priority, issue_text, location_context, assigned_tech, assigned_supervisor, evidence_json, offline_created, created_at, updated_at, synced_at |
| ApprovalRecord | `approval_records` | id, decision_log_id (FK), ticket_id, supervisor_id, supervisor_name, action (approved/denied/info_requested), notes, created_at |
| WorkflowEvent | `workflow_events` | id, timestamp, workflow_id, ticket_id, event_type, agent_name, stage, started_at, ended_at, duration_ms, confidence, risk_level, reason_codes_json, payload_json |

### Backend — Pydantic Schemas (11 files, ~30 models)

| File | Key Models |
|------|------------|
| `schemas/agent_outputs.py` | EvidenceOutput, TriageOutput, EscalationOutput, RetrievedFaultCode, KnowledgeAgentOutput, WorkflowRunOutput |
| `schemas/analytics.py` | TimeSeriesPoint, ConfidenceBin, NamedCount, AgentPerformanceRow, AnalyticsOverviewResponse, EscalationHotspotsResponse, AgentPerformanceResponse, ApprovalSlaResponse |
| `schemas/approval.py` | ApprovalRequest, TicketCreate, TicketUpdate, OfflineMutation, ReconcileRequest |
| `schemas/demo_mode.py` | DemoFallbackStatus, DemoFallbackToggleResponse |
| `schemas/events.py` | WorkflowEventView, WorkflowTimelineResponse, WorkflowStatusResponse |
| `schemas/health.py` | HealthDetailedResponse, WarmupResponse |
| `schemas/intel.py` | PendingApprovalIntelView |
| `schemas/story.py` | TicketStoryResponse |
| `schemas/ticket.py` | Ticket |
| `schemas/views.py` | SourceLogIds, WorkflowAgentOutputs, ApprovalSummary, PendingApprovalView, WorkflowLatestView |

### Backend — Services (10 modules)

| File | Purpose |
|------|---------|
| `services/analytics_service.py` | Analytics aggregation (overview, hotspots, performance, approval SLA) |
| `services/event_service.py` | Workflow event emission, retrieval, status, timeline |
| `services/fallback_workflow.py` | Fallback evidence/triage when LLM is unavailable |
| `services/logger.py` | Decision logging to DecisionLog table |
| `services/ollama_client.py` | Ollama HTTP client (POST to `/api/generate`, 300s timeout, 512 max tokens) |
| `services/priority_service.py` | Pending approval priority scoring and SLA |
| `services/story_service.py` | Ticket story construction from agent outputs |
| `services/sync_service.py` | Offline reconciliation of mutations from field devices |
| `services/ws_manager.py` | WebSocket connection manager with role-based broadcasts |

### Frontend — 10 Routes, 11 Pages

**File:** `frontend/src/App.tsx`

| Route | Component | Guard |
|-------|-----------|-------|
| `/login` | Login | Public |
| `/field` | Dashboard | RequireRole(tech) |
| `/field/new` | NewTicket | RequireRole(tech) |
| `/field/ticket/:ticketId` | TicketDetail | RequireRole(tech) |
| `/field/ticket/:ticketId/wait` | EscalationWait | RequireRole(tech) |
| `/supervisor` | SupervisorDashboard | RequireRole(supervisor) |
| `/supervisor/escalations` | EscalationQueue | RequireRole(supervisor) |
| `/supervisor/audit` | AuditLog | RequireRole(supervisor) |
| `/supervisor/live` | LiveOpsTheater | RequireRole(supervisor) |
| `/` and `*` | Redirect by role | — |

### Frontend — Components (6), Hooks (3), Services (4), Context (1)

**Components:** ConfidenceMeter, OfflineIndicator, RiskBadge, StatusBadge, SupervisorTabBar, SyncStatus
**Hooks:** useOnlineStatus, useSync, useWebSocket
**Services:** api.ts (Axios REST client), wsClient.ts (WebSocket with reconnect), offlineDb.ts (Dexie/IndexedDB), syncQueue.ts (offline mutation queue)
**Context:** AuthContext (user state, login/logout, localStorage)

### Frontend — Key Dependencies

React 18, Vite 6, TypeScript 5.6, Tailwind CSS 3, React Router DOM 6, Axios, Dexie 4, Lucide React (icons), UUID, vite-plugin-pwa + Workbox

### Testing (current state)

| Layer | Files | Coverage |
|-------|-------|----------|
| Backend | `tests/test_api_regressions.py`, `tests/test_demo_backend_upgrades.py`, `tests/conftest.py` | Partial — covers CRUD, sync, analytics, WebSocket, fallback mode |
| Frontend | `TicketDetail.test.tsx`, `SupervisorDashboard.test.tsx`, `EscalationQueue.test.tsx`, `LiveOpsTheater.test.tsx` | 4 of 11 pages |
| Eval | `xtern-agents/eval/evaluate_agents.py` | Accuracy/F1 per risk level against 75 synthetic tickets |

### Data

| File | Contents |
|------|----------|
| `dataset/fault_codes.json` | 35 Cummins ISX fault codes with J1939 SPN/FMI mappings, severity, system |
| `dataset/synthetic_tickets.json` | 75 synthetic service tickets across 6+ scenarios with expected_diagnosis |
| `dataset/generate_synthetic.py` | Deterministic ticket generator (seed=42) |
| `examples/decision_logs.json` | 3 complete workflow examples (escalated+approved, non-escalated, escalated+denied) |

### Infrastructure

| Component | Technology | Config File |
|-----------|-----------|-------------|
| Container orchestration | Docker Compose | `docker-compose.yml` (ollama + backend + frontend) |
| Backend container | Python 3.11-slim | `xtern-agents/Dockerfile` |
| LLM runtime | Ollama (local) | `ollama.env`, `.env.example` |
| Database | SQLite 3 via SQLAlchemy 2.0 | `xtern-agents/app/db/database.py` |
| Frontend build | Vite + React | `frontend/vite.config.ts` |
| PWA | vite-plugin-pwa + Workbox | Configured in `vite.config.ts` |

### Known Limitations (from docs/pitch_outline.md)

1. Synthetic data only — no real service records
2. Single LLM (Mistral 7B) — no fine-tuning on Cummins-specific language
3. SQLite for demo — not production-grade for concurrent users
4. No on-device LLM — offline techs get queued sync, not real-time AI
5. Fault code coverage: ISX series only (35 codes)
6. Auth is name-only — no passwords, no tokens, no SSO
7. Knowledge Agent is exact-match dictionary lookup, not semantic search

---

## 1. ML/AI PIPELINE — What to Build

### 1.1 Vector RAG for the Knowledge Agent

**Current state:** `knowledge_agent.py` does a dictionary key lookup on fault code strings from `fault_codes.json`. If the technician describes a symptom but doesn't provide an exact fault code, the agent finds nothing.

**What to build:** Replace the dictionary lookup with a vector embedding search. Embed all fault code descriptions, service bulletin excerpts, and historical resolution summaries into a local vector database. When a ticket comes in, embed the `issue_text` and `evidence` and retrieve the top-K most semantically similar knowledge base entries. Inject those into the Triage Agent prompt as context.

**Scope:**
- Embed the existing 35 fault codes as a starting point
- Add a `knowledge_base/` directory for service manual excerpts and bulletin text files
- Use an embedding model runnable locally via Ollama (e.g., `nomic-embed-text`)
- Use a lightweight vector store that runs embedded (ChromaDB or LanceDB) — no separate server
- The Knowledge Agent interface (`run_knowledge_agent`) should remain the same externally but accept `issue_text` alongside `fault_codes` for semantic search
- Return a `context_block` just as it does today, but now with semantically retrieved passages
- Fall back to the current dictionary lookup if the vector store is empty or unavailable

### 1.2 Supervised Fine-Tuning Pipeline

**Current state:** Mistral 7B is used with pure prompt engineering and few-shot examples. Every human-approved resolution in `decision_logs` is a wasted training signal.

**What to build:** A fine-tuning data pipeline that:
- Extracts (input, approved_output) pairs from `decision_logs` where `status == 'approved'` and `human_approver IS NOT NULL`
- Formats them as instruction-following training examples
- Supports LoRA fine-tuning of Mistral 7B using a memory-efficient library
- Exports the fine-tuned adapter as an Ollama Modelfile for hot-swapping
- Includes a before/after evaluation gate: run `evaluate_agents.py` against synthetic tickets with the base model and fine-tuned model, only deploy if F1 improves

**Scope:**
- A new `xtern-agents/training/` directory with extraction and formatting scripts
- A `training/finetune.py` that takes the formatted data and produces a LoRA adapter
- Integration with the eval harness to validate improvement
- Documentation on when to trigger re-training (e.g., every 100 approved tickets)

### 1.3 Confidence Calibration

**Current state:** The confidence score is raw LLM output — the model's self-reported certainty. A confidence of 0.80 does not mean "80% of the time this diagnosis is correct." It's uncalibrated.

**What to build:** A calibration layer that maps raw LLM confidence to empirically calibrated confidence:
- Use the evaluation harness results (predicted risk vs. expected risk) to build a calibration dataset
- Apply Platt scaling or isotonic regression to learn a mapping function
- Persist the calibration model as a small pickle/JSON artifact
- Apply the calibration function inside the Triage Agent before returning confidence
- Add a calibration reliability diagram to the evaluation output

**Scope:**
- A new `xtern-agents/calibration/` directory
- Calibration model trained on eval results, re-trained whenever the base model changes
- The Escalation Agent's threshold (0.80) becomes meaningful: it now means "80% empirical accuracy"

### 1.4 Model Routing / Ensemble

**Current state:** Every ticket — trivial or complex — goes through Mistral 7B, which takes 30–120 seconds on CPU.

**What to build:** A two-tier model system:
- Tier 1 (fast): A small model (e.g., Llama 3.2 3B, ~1.8 GB) classifies the ticket as low/medium/high complexity in <5 seconds
- Tier 2 (full): Mistral 7B runs the complete Evidence + Triage pipeline, but only for medium/high complexity tickets
- Low complexity tickets get a fast-path response from the small model with a disclaimer
- The Escalation Agent always runs on all tickets regardless of tier

**Scope:**
- A new `services/model_router.py` that decides which model to invoke
- Configuration via environment variables (`FAST_MODEL`, `FULL_MODEL`)
- Metrics tracking which tier served each ticket (add a field to WorkflowEvent)

### 1.5 Agentic Memory (Cross-Session Context)

**Current state:** Each ticket starts with a blank slate. The agents have no memory of prior tickets for the same engine, location, or technician.

**What to build:** A memory injection system:
- When a new ticket is submitted, query `service_tickets` for the last 3–5 resolved tickets matching the same `location_context` or equipment identifier
- Format those prior resolutions as a compact context block
- Inject this block into the Evidence Agent and Triage Agent prompts
- This simulates the "experienced tech who remembers this engine" behavior

**Scope:**
- A new `services/memory_service.py` that queries historical tickets
- Modified prompts in Evidence and Triage agents to accept a `history_context` parameter
- A similarity matching strategy (exact location match first, then fuzzy)

### 1.6 Streaming LLM Output

**Current state:** `POST /workflow/run` blocks for 30–120+ seconds while the pipeline runs. The client sees nothing until the full response.

**What to build:** Server-Sent Events (SSE) streaming from the workflow endpoint:
- As each agent starts, emit an SSE event: `{"stage": "knowledge", "status": "running"}`
- As each agent completes, emit: `{"stage": "knowledge", "status": "complete", "summary": "..."}`
- Stream the final WorkflowRunOutput as the last event
- The frontend shows a live progress indicator per agent stage

**Scope:**
- A new `POST /workflow/run/stream` endpoint (or modify the existing one with an `Accept: text/event-stream` header)
- Frontend `NewTicket.tsx` and `TicketDetail.tsx` updated to consume SSE
- Backward-compatible — the non-streaming endpoint still works

### 1.7 Prompt Versioning and A/B Testing

**Current state:** Prompts are hardcoded in agent files. Changing a prompt requires a code deployment.

**What to build:** A prompt registry:
- Store prompt templates in a `prompts/` directory as versioned text files (e.g., `evidence_v1.txt`, `evidence_v2.txt`)
- A configuration table or JSON file that maps `(agent_name, version)` to a prompt file
- A feature flag that routes X% of tickets to a new prompt version
- Log the prompt version used in `WorkflowEvent.payload_json` for A/B analysis
- A comparison view in the Supervisor Dashboard showing accuracy by prompt version

**Scope:**
- A new `xtern-agents/prompts/` directory
- A `services/prompt_registry.py` that loads and resolves prompt templates
- Modified agent files to load prompts from the registry instead of inline strings

### 1.8 Expanded Evaluation Harness

**Current state:** `evaluate_agents.py` runs against 75 synthetic tickets. Results are not tracked over time.

**What to build:**
- Expand the synthetic dataset to 500+ tickets with deliberate edge cases (missing evidence, contradictory fault codes, multi-system failures, ambiguous symptoms)
- Add evaluation dimensions: root cause accuracy (not just risk level), step quality scoring, safety note coverage
- Track evaluation metrics over time in a `eval/history/` directory as timestamped JSON files
- Add a regression gate: fail the CI build if overall F1 drops by more than 2 points from the previous run
- Add latency percentile tracking (p50, p95, p99) with alerting thresholds

**Scope:**
- Enhanced `generate_synthetic.py` with more scenarios and edge cases
- Enhanced `evaluate_agents.py` with richer metrics
- A `eval/compare.py` script that diffs two evaluation runs

---

## 2. DATA COLLECTION AND SCRAPING — What to Build

### 2.1 J1939 SPN/FMI Database Expansion

**Current state:** `fault_codes.json` has 35 Cummins ISX codes. There are thousands of J1939 SPNs across all engine families.

**What to build:** A scraper/aggregator that:
- Collects SAE J1939 SPN/FMI definitions from publicly available databases and documentation
- Structures them in the same JSON format as `fault_codes.json`
- Expands coverage from 35 to 500+ fault codes, covering ISX, ISB, ISL, QSK, and QSX engine families
- Validates entries against the SAE standard SPN list
- Merges results with the existing `fault_codes.json` without duplicates

**Scope:**
- A new `dataset/scrapers/j1939_scraper.py`
- A new `dataset/scrapers/merge_codes.py` that merges scraped codes with existing ones
- The output replaces `fault_codes.json` with an expanded version

### 2.2 Cummins Service Bulletin Corpus

**Current state:** No service bulletin text exists in the system. The Knowledge Agent has no procedural knowledge — only code definitions.

**What to build:** A text corpus of Cummins service bulletin content:
- Collect service bulletin summaries, repair procedures, and torque specifications
- Structure each bulletin as a text document with metadata (bulletin number, engine family, fault codes referenced, date)
- Store in `knowledge_base/bulletins/` as individual text or markdown files
- This corpus becomes the primary input for the Vector RAG system (Section 1.1)

**Scope:**
- A new `dataset/scrapers/bulletin_scraper.py` (Playwright-based for JavaScript-heavy portals)
- A new `knowledge_base/bulletins/` directory
- An indexing script that embeds all bulletins into the vector store

### 2.3 Forum and Community Data Mining

**Current state:** No community knowledge in the system.

**What to build:** A scraper for diesel engine technician forums:
- Target forums: cumminsforum.com, truckersreport.com, dieselhub.com
- Extract question-answer pairs related to specific fault codes or symptoms
- Clean and structure as `(symptom_description, community_resolution, fault_codes_mentioned)`
- Filter for high-quality answers (high upvote count, marked as solution)
- Store as a JSONL dataset in `dataset/community/`
- Use for few-shot examples in agent prompts and as fine-tuning data

**Scope:**
- A new `dataset/scrapers/forum_scraper.py`
- Respect robots.txt and rate limiting
- Data quality filtering pipeline
- Output: `dataset/community/forum_qa.jsonl`

### 2.4 Synthetic Telematics Feed Generator

**Current state:** Tickets are manually created with typed evidence. No simulation of real-time telematics.

**What to build:** A telematics simulator that:
- Generates periodic JSON payloads simulating Cummins INSITE output (active fault codes, engine hours, coolant temp, oil pressure, boost pressure, battery voltage)
- Pushes these to a new `/ingest/telematics` endpoint that auto-creates service tickets when thresholds are breached
- Simulates normal operation interspersed with fault events at configurable intervals
- Demonstrates the production INSITE integration path without needing actual INSITE API access

**Scope:**
- A new `dataset/telematics_simulator.py` (standalone script or background service)
- A new `POST /ingest/telematics` endpoint in main.py
- Configurable fault injection: "at T=30s, inject fault code 151 with coolant_temp=108C"
- Useful for demos: "watch as a simulated engine fault triggers the full AI pipeline automatically"

### 2.5 Equipment History Importer

**Current state:** No way to import existing maintenance records.

**What to build:** A CSV/JSON importer that:
- Accepts maintenance history exports from common fleet management systems (SAP PM, IBM Maximo, Fleetio, UpKeep)
- Maps their schemas to the `service_tickets` table
- Populates historical resolved tickets so the Agentic Memory system (Section 1.5) has context
- Handles deduplication and date normalization

**Scope:**
- A new `dataset/importers/` directory with per-system mappers
- A CLI tool: `python import_history.py --source fleetio --file export.csv`
- Schema mapping configs for each supported system

---

## 3. BACKEND IMPROVEMENTS — What to Build

### 3.1 PostgreSQL Migration

**Current state:** SQLite — single-writer, no concurrent access, no encryption at rest. Blocks production deployment.

**What to build:**
- Replace the SQLite connection string in `database.py` with PostgreSQL (configurable via `DATABASE_URL` env var)
- Add Alembic for schema migrations so database changes can be deployed without data loss
- Ensure all SQLAlchemy queries are PostgreSQL-compatible (they already should be)
- Add a migration script that transfers existing SQLite data to PostgreSQL
- Keep SQLite as a fallback for local development (`DATABASE_URL=sqlite:///...`)

**Scope:**
- Alembic init in `xtern-agents/alembic/`
- Modified `database.py` to support both SQLite and PostgreSQL
- A `scripts/migrate_sqlite_to_postgres.py` data transfer script
- Updated `docker-compose.yml` to add a PostgreSQL service
- Updated `.env.example` with `DATABASE_URL`

### 3.2 Async Task Queue

**Current state:** `POST /workflow/run` runs the entire 4-agent pipeline synchronously inside the HTTP request. If the LLM takes 120 seconds, the HTTP connection hangs for 120 seconds.

**What to build:**
- Move workflow execution to a background task queue (ARQ with Redis, or Celery)
- `POST /workflow/run` immediately returns `{ "workflow_id": "...", "status": "queued" }`
- The client polls `GET /workflows/{workflow_id}/status` or receives updates via the existing WebSocket
- Workers execute the pipeline asynchronously and update the database + emit WebSocket events
- Redis also serves as a cache for expensive analytics queries

**Scope:**
- Add Redis to `docker-compose.yml`
- A new `xtern-agents/app/workers/` directory with task definitions
- Modified `/workflow/run` to enqueue instead of execute
- Updated frontend `NewTicket.tsx` to poll or listen for completion
- Add `redis` and `arq` (or `celery`) to `requirements.txt`

### 3.3 JWT Authentication

**Current state:** `AuthContext.tsx` stores `{ name, role }` in localStorage. No passwords, no tokens. Any user can access any role. The backend has zero authentication.

**What to build:**
- A `POST /auth/login` endpoint that accepts `{ username, password }` and returns a JWT access token + refresh token
- JWT claims include `sub` (user ID), `role` (tech/supervisor/admin), `exp`
- Every protected endpoint checks the JWT via a FastAPI dependency
- Refresh token rotation via `POST /auth/refresh`
- A user management system: `users` table with hashed passwords (bcrypt)
- A `POST /auth/register` endpoint for demo purposes (disable in production)
- Frontend `AuthContext.tsx` updated to store JWT, attach it to Axios headers, handle token refresh

**Scope:**
- A new `xtern-agents/app/auth/` directory with JWT creation, verification, and user model
- A new `users` SQLAlchemy model
- A FastAPI dependency (`get_current_user`) injected into all protected routes
- Updated frontend Axios interceptor for token management
- Updated frontend login page with password field

### 3.4 SSO / OIDC Integration

**Current state:** No SSO support.

**What to build:**
- An OIDC connector that supports Okta, Azure AD, and Google Workspace as identity providers
- `GET /auth/sso/login` redirects to the IdP
- `GET /auth/sso/callback` receives the OIDC code, exchanges it for tokens, creates a local JWT
- User provisioning: first login auto-creates a local user record with role from IdP claims
- Configurable via environment variables: `OIDC_ISSUER_URL`, `OIDC_CLIENT_ID`, `OIDC_CLIENT_SECRET`

**Scope:**
- A new `xtern-agents/app/auth/oidc.py` module
- Updated `.env.example` with OIDC settings
- Frontend login page shows "Sign in with SSO" button when OIDC is configured

### 3.5 Rate Limiting and Input Sanitization

**Current state:** No rate limiting. No prompt injection protection.

**What to build:**
- Rate limiting on all endpoints (especially `/workflow/run` — expensive LLM calls) using a FastAPI-compatible rate limiter backed by Redis
- Prompt injection sanitization: regex-based input cleaning on all Pydantic fields that flow into LLM prompts (`issue_text`, `evidence`, `location_context`, `notes`)
- Block known injection patterns: "ignore previous instructions", "system:", "assistant:", etc.
- Log sanitization events for audit

**Scope:**
- A new `xtern-agents/app/middleware/rate_limiter.py`
- A new `xtern-agents/app/middleware/sanitizer.py`
- Applied as FastAPI middleware or Pydantic validators

### 3.6 Structured Logging and Observability

**Current state:** Standard Python logging with unstructured messages.

**What to build:**
- Structured JSON logging via `structlog` with correlation IDs (workflow_id, ticket_id) on every log line
- Prometheus metrics endpoint (`GET /metrics`) exposing: request count, latency histogram per endpoint, active WebSocket connections, LLM call duration, queue depth
- A Grafana dashboard definition (JSON) that visualizes these metrics
- Distributed tracing headers (OpenTelemetry) so a single ticket's journey can be traced across agents

**Scope:**
- Add `structlog`, `prometheus-fastapi-instrumentator` to `requirements.txt`
- A new `xtern-agents/app/middleware/logging.py`
- A `monitoring/grafana/dashboard.json` file
- Updated `docker-compose.yml` to optionally include Prometheus + Grafana

### 3.7 Webhook System for External Integrations

**Current state:** No outbound notifications except WebSocket.

**What to build:**
- A `webhooks` table: `id`, `tenant_id`, `event_type` (ticket.created, ticket.escalated, ticket.approved, ticket.resolved), `target_url`, `secret`, `active`
- A webhook delivery service that POST-s JSON payloads to registered URLs when events occur
- HMAC signature verification so customers can validate payloads
- Retry logic with exponential backoff (3 retries, then dead-letter)
- A webhook management API: `POST /webhooks`, `GET /webhooks`, `DELETE /webhooks/{id}`

**Scope:**
- A new `xtern-agents/app/services/webhook_service.py`
- A new `Webhook` and `WebhookDelivery` SQLAlchemy model
- New endpoints in `main.py`

### 3.8 Multi-Tenant Architecture

**Current state:** Single-tenant. All data in one flat namespace.

**What to build:**
- Add a `tenant_id` column to every database table
- A tenant resolution middleware that extracts `tenant_id` from JWT claims
- All queries automatically scoped by `tenant_id` (via a SQLAlchemy query filter mixin)
- Tenant management API: `POST /tenants`, `GET /tenants/{id}`
- Data isolation validation: no cross-tenant data leakage in any query

**Scope:**
- Modified every SQLAlchemy model with `tenant_id` column
- A new `xtern-agents/app/middleware/tenant.py`
- Alembic migration to add `tenant_id` to existing tables
- Updated all queries to include tenant filter

---

## 4. FRONTEND IMPROVEMENTS — What to Build

### 4.1 Error Boundaries on Every Page

**Current state:** A single undefined property crashes the entire app to a white screen (the SupervisorDashboard crash was exactly this).

**What to build:**
- A reusable `ErrorBoundary` component that catches React render errors and shows a user-friendly fallback
- Wrap every top-level page component in an ErrorBoundary
- The fallback shows "Something went wrong" with a "Reload" button and the error message in a collapsible detail
- Log caught errors to the backend via a `POST /frontend-errors` endpoint for monitoring

**Scope:**
- A new `frontend/src/components/ErrorBoundary.tsx`
- Updated `App.tsx` to wrap each route's component
- A new backend endpoint for frontend error reporting

### 4.2 Real-Time KPI Dashboard

**Current state:** SupervisorDashboard fetches analytics once on page load. Data is stale until manual refresh.

**What to build:**
- KPI tiles that update in real time via WebSocket pushes
- When any ticket event occurs (created, triaged, escalated, approved, resolved), the backend broadcasts a `kpi_update` event via WebSocket
- The SupervisorDashboard listens for these events and updates the relevant tiles without a full page reload
- Add a "last updated" timestamp on each tile

**Scope:**
- Modified `ws_manager.py` to broadcast KPI delta events
- Modified `SupervisorDashboard.tsx` to consume WebSocket events alongside REST data
- Backend emits KPI events in the workflow pipeline

### 4.3 Push Notifications for Supervisors

**Current state:** Supervisors only see escalations when they have the app open. No notification when the tab is closed.

**What to build:**
- Web Push API integration using the service worker that already exists (vite-plugin-pwa + Workbox)
- When a ticket is escalated, the backend sends a push notification to all connected supervisors
- Notification body: "New escalation: TKT-12345 — Engine overheating, confidence 0.45"
- Clicking the notification opens the Escalation Queue page
- A notification preferences screen where supervisors can enable/disable push

**Scope:**
- Backend: VAPID key generation, subscription storage, push endpoint
- Frontend: Push subscription flow in `useWebSocket` or a new `usePush` hook
- Service worker: push event handler in the Workbox config

### 4.4 Progressive Disclosure Wizard for Ticket Creation

**Current state:** `NewTicket.tsx` shows all fields at once — issue text, location, priority, fault codes, temperatures, pressures, etc. Overwhelming for junior techs.

**What to build:**
- A multi-step wizard:
  - Step 1: "Describe what's happening" (issue_text + location)
  - Step 2: AI suggests what evidence to collect based on the issue description (driven by Evidence Agent `missing_evidence` output)
  - Step 3: Technician fills in the suggested evidence fields
  - Step 4: Review and submit
- A progress bar showing which step the tech is on
- "Save as draft" at any step (stored in Dexie for offline support)

**Scope:**
- Refactored `NewTicket.tsx` with a multi-step form
- A new `/agent/evidence/suggest` lightweight endpoint that returns evidence suggestions without running the full pipeline
- Animated transitions between steps

### 4.5 Camera-Based Evidence Upload

**Current state:** All evidence is typed text or numbers. No image support.

**What to build:**
- A photo capture button on the NewTicket form that accesses the device camera
- Captured photos stored as base64 or uploaded to a `/uploads/evidence` endpoint
- Photos attached to the ticket's `evidence_json` and displayed in TicketDetail
- Optional: OCR on uploaded photos to extract fault code numbers from engine displays
- Stored in the offline Dexie DB when offline, uploaded on reconnect

**Scope:**
- Frontend: Camera access via `navigator.mediaDevices.getUserMedia()` or `<input type="file" capture>`
- Backend: A new `/uploads/evidence` endpoint with file storage
- Updated `evidence_json` schema to support `{ type: "image", url: "..." }` entries
- Updated TicketDetail to render evidence images

### 4.6 Internationalization (i18n)

**Current state:** All UI strings are hardcoded in English.

**What to build:**
- Integration with `react-i18next` for multi-language support
- Extract all user-facing strings into translation files
- Initial support for English, Spanish, and Portuguese (primary fleet operator markets)
- Language selector in the login page or user settings
- Persisted in localStorage alongside auth state

**Scope:**
- Add `react-i18next` and `i18next` to `package.json`
- A new `frontend/src/i18n/` directory with locale JSON files
- Wrap all user-facing strings with `t('key')`

### 4.7 Mobile-First Redesign for Field Technicians

**Current state:** UI is desktop-first. Field techs use this on mobile in dirty, gloved conditions.

**What to build:**
- A dedicated mobile layout for technician screens only (`/field/*` routes)
- Large tap targets (minimum 48x48px)
- Bottom navigation bar (replacing top nav)
- Thumb-zone optimized button placement
- Swipe gestures for common actions (swipe right to mark step complete)
- High-contrast mode for outdoor/bright sun readability

**Scope:**
- Responsive breakpoints in Tailwind for mobile-specific layouts
- A new `MobileLayout.tsx` wrapper for field routes
- Gesture handling via a lightweight touch library

### 4.8 Skeleton Loading States

**Current state:** Pages show blank white space while data loads, which caused confusion during the SupervisorDashboard incident.

**What to build:**
- Skeleton placeholder components (pulsing gray rectangles) that appear while data is fetching
- Applied to every page that fetches data on mount: Dashboard, TicketDetail, SupervisorDashboard, EscalationQueue, AuditLog
- Skeleton shapes match the final rendered layout to prevent layout shift

**Scope:**
- A new `frontend/src/components/Skeleton.tsx` with variants (text, card, table-row, chart)
- Updated every page to show skeletons during loading state

### 4.9 Dark Mode

**Current state:** Single light theme. The `theme_color` is `#1e3a5f` (dark navy) but the app body is light.

**What to build:**
- A dark mode toggle stored in localStorage
- Tailwind `dark:` variants applied to all components
- System preference detection via `prefers-color-scheme: dark`
- Toggle button in the header or user menu

**Scope:**
- Updated `tailwind.config` with `darkMode: 'class'`
- Updated `index.css` with dark mode CSS variables
- A toggle component and a `useTheme` hook

### 4.10 Virtualized Lists

**Current state:** All ticket lists and audit logs render every row in the DOM. With hundreds of tickets, this causes jank.

**What to build:**
- Virtualized list rendering for the ticket list (Dashboard), audit log (AuditLog), and decision log table
- Only the visible rows are rendered in the DOM
- Smooth scrolling with overscan

**Scope:**
- Add `@tanstack/react-virtual` or `react-window` to `package.json`
- Updated list components to use virtualization

---

## 5. TESTING AND QUALITY — What to Build

### 5.1 End-to-End Test Suite

**Current state:** No E2E tests. Everything is tested manually.

**What to build:**
- A Playwright (or Cypress) test suite that covers the critical path:
  1. Tech logs in → creates ticket → evidence filled → AI workflow runs → escalation triggered
  2. Supervisor logs in → sees escalation → approves with notes → tech sees approval
  3. Tech marks ticket resolved → appears in audit log
- Run against a fresh backend with a test database
- Integrate into CI/CD as a required check

**Scope:**
- A new `e2e/` directory at the project root
- Test fixtures that seed the database with known state
- CI configuration to start backend + frontend, run tests, tear down

### 5.2 Backend Test Coverage Expansion

**Current state:** 2 test files covering partial endpoint coverage.

**What to build:**
- Tests for every one of the 32 endpoints with both success and error cases
- Agent unit tests: mock the Ollama client and test each agent's logic in isolation
- Service unit tests: analytics calculations, priority scoring, story construction
- Integration tests: full workflow pipeline with mocked LLM responses
- Coverage target: 80%+

**Scope:**
- Expanded `tests/` directory with per-module test files
- A `tests/fixtures/` directory with mock LLM responses and sample data
- Coverage reporting in CI

### 5.3 Frontend Test Coverage Expansion

**Current state:** 4 of 11 pages have tests.

**What to build:**
- Tests for the remaining 7 pages: Login, Dashboard, NewTicket, EscalationWait, AuditLog, and edge cases for existing tested pages
- Hook tests: useOnlineStatus, useSync, useWebSocket
- Service tests: api.ts error handling, syncQueue flush logic, offlineDb operations
- Component tests: ConfidenceMeter at various values, RiskBadge colors, StatusBadge states

**Scope:**
- New test files alongside each untested component/page
- MSW handlers for all backend endpoints
- Coverage target: 70%+

### 5.4 Load Testing

**Current state:** No performance testing. SLA claims of "99.5% uptime" and "<5 second response time" in `integration_sla.md` are unvalidated.

**What to build:**
- A k6 or Locust load test script that simulates:
  - 50 concurrent technicians creating tickets
  - 10 concurrent supervisors reviewing escalations
  - Continuous WebSocket connections
  - Periodic workflow runs (with mocked LLM for speed)
- Measure: p50/p95/p99 latency, error rate, throughput, WebSocket stability
- Validate against the SLA claims

**Scope:**
- A new `load-tests/` directory
- Test scripts per scenario
- Integration with CI (run on every release candidate)

### 5.5 Continuous Evaluation Pipeline

**Current state:** `evaluate_agents.py` runs manually. No trend tracking.

**What to build:**
- A CI job (GitHub Actions) that runs the evaluation harness nightly or on every model/prompt change
- Stores results in `eval/history/` as timestamped JSON files
- Compares against the previous run and fails the build if F1 drops by > 2 points
- Publishes a summary as a GitHub Actions artifact or comment on the PR

**Scope:**
- A new `.github/workflows/evaluate.yml`
- A `eval/compare.py` script that diffs runs
- An `eval/thresholds.json` with minimum acceptable metrics

---

## 6. INFRASTRUCTURE AND DEVOPS — What to Build

### 6.1 GitHub Actions CI/CD

**Current state:** No CI/CD. Everything is manual.

**What to build:**
- A CI pipeline triggered on every push to `main` and every PR:
  - Backend: lint (`ruff`), type check (`mypy`), test (`pytest`), coverage report
  - Frontend: lint (`eslint`), type check (`tsc --noEmit`), test (`vitest`), build (`vite build`)
  - Eval: dry-run evaluation (Knowledge Agent only, no LLM needed)
- A CD pipeline triggered on tagged releases:
  - Build and push Docker images to GitHub Container Registry
  - Create a GitHub Release with changelog

**Scope:**
- A new `.github/workflows/ci.yml`
- A new `.github/workflows/release.yml`
- Updated `package.json` with lint/typecheck scripts if missing

### 6.2 Kubernetes Helm Chart

**Current state:** Docker Compose only.

**What to build:**
- A Helm chart that deploys:
  - FastAPI service (horizontally scalable, stateless)
  - PostgreSQL (StatefulSet or managed service)
  - Redis (for task queue and caching)
  - Ollama (with GPU node affinity label)
  - Ingress controller with TLS termination
- Configurable via `values.yaml`: replica count, resource limits, model name, database URL
- Health check probes (liveness: `/health`, readiness: `/health/detailed`)

**Scope:**
- A new `helm/cumminstech/` directory with standard Helm chart structure
- A `values.yaml` with sensible defaults
- Documentation in the chart's `README.md`

### 6.3 Edge Deployment Package

**Current state:** Setup requires multiple manual steps.

**What to build:**
- A single-command setup script for depot edge servers:
  - Checks prerequisites (Docker installed, minimum RAM, disk space)
  - Pulls Docker images
  - Downloads the Mistral model via Ollama
  - Generates a `.env` file with prompted configuration
  - Starts all services via Docker Compose
  - Runs a health check to verify everything is working
  - Total time: <15 minutes for a non-technical IT admin

**Scope:**
- A new `deploy/edge-setup.sh` (Linux) and `deploy/edge-setup.ps1` (Windows) script
- A preflight check function
- Post-deployment health verification

### 6.4 Automated Backups

**Current state:** No backup strategy.

**What to build:**
- A backup service that:
  - Dumps the PostgreSQL database daily (or SQLite file copy for dev)
  - Compresses and encrypts the dump (AES-256)
  - Uploads to S3-compatible storage (AWS S3, MinIO for on-premise)
  - Retains backups for 7 years (per governance policy in `governance_safety.md`)
  - Provides a restore script
- Configurable via environment variables: `BACKUP_S3_BUCKET`, `BACKUP_ENCRYPTION_KEY`, `BACKUP_SCHEDULE`

**Scope:**
- A new `deploy/backup.py` script
- A Kubernetes CronJob definition (or cron config for Docker Compose)
- A `deploy/restore.py` script

### 6.5 Monitoring Stack

**Current state:** No monitoring. Errors discovered only by users.

**What to build:**
- A Prometheus instance that scrapes the FastAPI `/metrics` endpoint
- A Grafana instance with pre-built dashboards:
  - API latency per endpoint (p50, p95, p99)
  - Active WebSocket connections
  - LLM call duration and success rate
  - Ticket throughput (created/resolved per hour)
  - Error rate
  - Queue depth (if async task queue is implemented)
- Alerting rules: p95 latency > 5s, error rate > 1%, LLM availability < 99%

**Scope:**
- Updated `docker-compose.yml` with optional Prometheus + Grafana services
- A `monitoring/` directory with Prometheus config and Grafana dashboard JSON
- Alert rules in `monitoring/alerts.yml`

---

## 7. SECURITY HARDENING — What to Build

### 7.1 Encryption at Rest

**Current state:** SQLite with no encryption. Audit logs containing diagnostic data stored in plaintext.

**What to build:**
- SQLCipher for SQLite (development/edge deployments)
- PostgreSQL with TDE or pgcrypto for column-level encryption (production)
- Encrypted backup storage (Section 6.4)

### 7.2 Prompt Injection Defense

**Current state:** User input flows directly into LLM prompts.

**What to build:**
- A sanitization layer in `schemas/approval.py` and `schemas/ticket.py` Pydantic validators
- Regex patterns that detect and strip: instruction overrides, role injections, system prompt leaks
- Log all sanitized inputs for security audit
- A canary test in the eval harness: inject known attack prompts and verify they don't affect output

### 7.3 Audit Log Integrity

**Current state:** `decision_logs` is append-only by convention but not cryptographically protected.

**What to build:**
- A hash chain on `decision_logs`: each row's hash includes the previous row's hash
- A verification endpoint: `GET /logs/verify` that checks the chain integrity
- Tamper detection alerts if any row's hash doesn't match

### 7.4 Dependency Vulnerability Scanning

**Current state:** No automated dependency scanning.

**What to build:**
- Dependabot or Snyk integration for both `requirements.txt` and `package.json`
- Automated PRs for security patches
- CI gate: fail the build if critical vulnerabilities exist

---

## 8. PRODUCT AND COMMERCIALIZATION — What to Build

### 8.1 Usage Analytics and Billing Hooks

**What to build:**
- A `usage_events` table tracking per-tenant: API calls, LLM inference seconds, active users, tickets processed
- Aggregation endpoints for billing: `GET /admin/usage/{tenant_id}?period=monthly`
- Export to CSV for invoice generation

### 8.2 Customer-Facing API with Webhook Support

**What to build:** (See Section 3.7 for webhook details)
- A public API documentation portal (auto-generated from FastAPI's OpenAPI spec)
- API key management: `POST /api-keys`, key rotation, per-key rate limits
- SDKs or code examples for common integration patterns (Python, JavaScript, cURL)

### 8.3 White-Label Theming

**What to build:**
- A theming system that allows customers to customize: logo, primary/secondary colors, app name
- Stored per-tenant in a `tenant_config` table
- CSS custom properties injected at runtime based on tenant config
- A theme editor in the admin portal

### 8.4 Admin Portal

**What to build:**
- A new `admin` role with access to:
  - Tenant management (create, configure, deactivate)
  - User management (invite, assign roles, deactivate)
  - System health dashboard (Grafana embed or custom)
  - Feature flag management
  - Usage/billing overview

### 8.5 Onboarding Wizard

**What to build:**
- A first-run experience for new tenants:
  - Step 1: Company info and branding
  - Step 2: Upload fault code database (or use default ISX codes)
  - Step 3: Configure escalation thresholds
  - Step 4: Invite initial users (techs + supervisors)
  - Step 5: Run a demo ticket through the pipeline to verify everything works

---

## 9. DOCUMENTATION — What to Build

### 9.1 API Reference Portal

**What to build:**
- Auto-generated API docs from FastAPI's OpenAPI spec (already at `/docs` but needs polish)
- Hosted documentation with code examples for every endpoint
- Authentication guide (JWT flow, SSO flow)
- Webhook event catalog with payload examples
- Rate limit documentation

### 9.2 User Guides

**What to build:**
- Field Technician Guide: how to create tickets, understand AI recommendations, interpret confidence scores
- Supervisor Guide: how to review escalations, approve/deny with notes, read the audit log
- Admin Guide: how to manage users, configure thresholds, view analytics
- Troubleshooting Guide: common errors and how to resolve them

### 9.3 Architecture Decision Records (ADRs)

**What to build:**
- Formal ADRs for every major design decision:
  - Why rule-based escalation instead of LLM-based
  - Why local Ollama instead of cloud LLM
  - Why SQLite for demo and PostgreSQL for production
  - Why structured output (JSON schema) instead of free-text LLM responses
  - Why deterministic Knowledge Agent instead of LLM-based retrieval (and the planned upgrade)

---

## 10. PRIORITIZED ROADMAP

### Tier 1 — Immediate (This Week)
These require minimal effort and have outsized impact on demo quality and stability:
- Error boundaries on every page (Section 4.1)
- Skeleton loading states (Section 4.8)
- Streaming LLM output via SSE (Section 1.6)
- Expand synthetic dataset to 200+ tickets (Section 1.8)
- GitHub Actions CI pipeline (Section 6.1)

### Tier 2 — Short-Term (2–4 Weeks)
These unlock production readiness and significantly improve AI quality:
- Vector RAG for Knowledge Agent (Section 1.1)
- PostgreSQL migration with Alembic (Section 3.1)
- JWT authentication (Section 3.3)
- Async task queue with Redis (Section 3.2)
- J1939 fault code database expansion via scraping (Section 2.1)
- Backend test coverage to 80% (Section 5.2)
- E2E test suite (Section 5.1)

### Tier 3 — Medium-Term (1–3 Months)
These differentiate the product for serious pilot customers:
- Fine-tuning pipeline (Section 1.2)
- Confidence calibration (Section 1.3)
- Forum and service bulletin scraping (Sections 2.2, 2.3)
- SSO/OIDC integration (Section 3.4)
- Push notifications for supervisors (Section 4.3)
- Mobile-first redesign for field techs (Section 4.7)
- Kubernetes Helm chart (Section 6.2)
- Camera-based evidence upload (Section 4.5)
- Load testing (Section 5.4)

### Tier 4 — Long-Term (3–6 Months)
These scale the product from pilot to multi-customer SaaS:
- Multi-tenant architecture (Section 3.8)
- Webhook system (Section 3.7)
- Model routing / ensemble (Section 1.4)
- Agentic memory (Section 1.5)
- White-label theming (Section 8.3)
- Admin portal (Section 8.4)
- Usage analytics and billing (Section 8.1)
- Telematics feed simulator (Section 2.4)
- Internationalization (Section 4.6)
- Edge deployment package (Section 6.3)
- Automated backups (Section 6.4)
- Monitoring stack with Grafana (Section 6.5)

---

**End of prompt. Use this document as a single instruction to systematically improve CumminsTech AI. Start with Tier 1, validate with tests, and progress through the tiers.**
