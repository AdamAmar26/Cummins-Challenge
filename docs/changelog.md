# Changelog

**Project:** CumminsTech AI — Field Service Engineering Workflow  
**Last updated:** 2026-03-03

---

## 2026-03-03 — Backend intelligence, lifecycle parity, and premium dashboards

- **Backend intelligence platform**
  - Added persisted workflow telemetry (`workflow_events`) with replay/status endpoints.
  - Added supervisor intelligence ranking API (`/approval/pending/intel`) with urgency tiers, scoring reasons, and SLA timing fields.
  - Added executive analytics endpoints (`/analytics/overview`, `/analytics/escalation-hotspots`, `/analytics/agent-performance`, `/analytics/approval-sla`).
  - Added deterministic ticket narrative endpoint (`/tickets/{ticket_id}/story`).
  - Added readiness/warmup and demo fallback controls (`/health/detailed`, `/admin/warmup`, `/demo/fallback/*`).

- **Stability + parity fixes**
  - Enriched `GET /approval/pending` response with structured `knowledge`, `evidence`, `triage`, `escalation`, and `source_log_ids`.
  - Added `GET /tickets/{ticket_id}/workflow/latest` for reliable frontend state reconstruction after refresh.
  - Duplicate ticket creation now returns `409` with structured error (`TICKET_ID_EXISTS`) instead of unhandled `500`.
  - Improved sync conflict checks so stale client updates do not overwrite newer server state.
  - Updated risk-level compatibility to include `'unknown'` across backend/frontend contracts.
  - Improved triage confidence calibration logic so confidence varies by ticket evidence and severity.

- **Frontend workflow + dashboard upgrades**
  - Field new-ticket form now enforces required, backend-aligned evidence capture fields.
  - Field ticket lifecycle is explicit and actionable: `APPROVED -> IN_PROGRESS -> RESOLVED`.
  - Supervisor dashboard now surfaces lifecycle flow, active in-progress tickets, and richer analytics panels.
  - Added Bloomberg-style command-center visuals and trend cards for field/supervisor dashboards.

- **Quality gates**
  - Added regression tests for backend upgrade endpoints and lifecycle/parity behavior.
  - Added frontend tests for supervisor queue/dashboard and ticket detail reconstruction.
  - Verified local gates: `pytest -q`, `npm run test`, and `npm run build` all passing.

- **Documentation**
  - Added detailed release notes: `docs/upgrade_notes_2026_03_03.md`.
  - Updated `README.md` with latest-upgrade summary and expanded API reference.

- **Bugfixes**
  - Fixed a crash in `SupervisorDashboard` when analytics endpoints returned no data (e.g. fresh database or partially disabled analytics). All trend and hotspot panels now safely handle missing arrays and default to empty visual states instead of throwing `Cannot read properties of undefined (reading 'map')`.

## 2026-03-03 — Full-stack implementation & local dev hardening

- **Frontend implemented (React PWA)**
  - Added complete field technician flow: `NewTicket`, `Dashboard`, `TicketDetail`, `EscalationWait`.
  - Added supervisor flow: `SupervisorDashboard`, `EscalationQueue`, `AuditLog`.
  - Implemented offline-first behaviour using Dexie.js (IndexedDB) and a sync queue (`offlineDb.ts`, `syncQueue.ts`).
  - Implemented a WebSocket client (`wsClient.ts`) with auto-reconnect and role-aware message handling.
  - Styled UI with Tailwind CSS and added shared components (`ConfidenceMeter`, `RiskBadge`, `StatusBadge`, `SyncStatus`, `OfflineIndicator`).
  - Configured `vite.config.ts` with PWA plugin and **dev-time proxy** so all REST + WebSocket traffic to `localhost:5173` is forwarded to the backend on `127.0.0.1:8000` (avoids IPv4/IPv6 and CORS issues).

- **Backend robustness & deprecation clean-up**
  - Replaced deprecated `@app.on_event("startup")` with a FastAPI `lifespan` context manager that calls `init_db()` once at startup.
  - Migrated from `declarative_base()` to SQLAlchemy 2.0 `DeclarativeBase` in `db/database.py`.
  - Fixed SQLAlchemy boolean comparison from `DecisionLog.escalation_required == True` to `DecisionLog.escalation_required.is_(True)` to remove 2.x warnings.
  - Hardened Ollama client (`ollama_client.py`):
    - Increased HTTP timeout from 120s → 300s to account for model load on slow hardware.
    - Reduced `num_predict` from 1024 → 512 to reduce latency and avoid over-generation.
  - Added structured services:
    - `logger.py` for persisting `DecisionLog` entries.
    - `sync_service.py` for offline reconciliation (`/sync/reconcile`) with last-write-wins conflict handling.
    - `ws_manager.py` for tracking WebSocket connections and broadcasting by role (tech / supervisor).

- **Environment & configuration**
  - Added `.env.example` documenting:
    - `OLLAMA_BASE_URL` (default `http://localhost:11434`)
    - `OLLAMA_MODEL` (default `mistral`)
    - `SQLITE_PATH` (default `decision_logs.sqlite3`)
    - `ESCALATION_CONF_THRESHOLD` (default `0.80`)
  - Ensured `.env` and all `.env*` files are excluded from git.
  - Added `docker-compose.yml` and backend `Dockerfile` for one-command local deployment (Ollama + backend).

- **Repository hygiene**
  - Removed all `__pycache__` directories and `.pyc` files from git tracking; `.gitignore` updated to keep them out going forward.
  - Removed `decision_logs.sqlite3` from tracking; database is now created locally per environment.
  - Extended `.gitignore` to cover venvs, `node_modules`, build artefacts, logs, and editor files.

- **Documentation**
  - Rewrote `README.md` with:
    - Updated architecture diagram that matches the current code.
    - Step-by-step local setup guide (backend, frontend, Docker).
    - Golden-path demo script.
    - API reference table and design decisions.
    - Explicit note on Mistral 7B latency on CPU vs GPU.
  - Linked this `docs/changelog.md` from the README for future updates.
