# Upgrade Notes — March 3, 2026

This document summarizes all major changes implemented in the latest upgrade cycle, including backend platform upgrades, frontend/backend parity fixes, lifecycle improvements, and premium dashboard enhancements.

## 1. What Changed

### Backend (platform + reliability)
- Added persisted workflow telemetry (`workflow_events`) for replayable stage timelines.
- Added deterministic fallback mode controls so demo/runtime can continue if model service degrades.
- Added supervisor intelligence and executive analytics APIs for real operational metrics.
- Added story/narrative endpoint for ticket-level context reconstruction.
- Added detailed health/warmup endpoints for readiness checks.
- Added robust parity endpoints so frontend can rebuild full workflow state after reload.
- Added controlled duplicate ticket handling (`409`) instead of unhandled `500`.
- Improved sync conflict handling so stale client updates do not overwrite newer server data.
- Improved ticket ordering by latest activity (`updated_at` fallback `created_at`) to surface active work.
- Improved triage confidence calibration prompt so confidence is evidence-driven and not fixed around 85%.

### Frontend (field + supervisor UX)
- Supervisor dashboard now includes:
  - lifecycle pipeline counts,
  - active/in-progress flow visibility,
  - command-center analytics panels (trends, hotspots, risk mix, agent latency, workflow mode mix).
- Field ticket detail now enforces explicit status progression:
  - `APPROVED -> IN_PROGRESS -> RESOLVED`.
- New ticket form now captures a broader, backend-aligned evidence payload and requires completion of key fields before submission.
- Frontend contracts now include analytics responses and richer typed models.
- Added/expanded regression tests for supervisor and field flows.

## 2. New/Updated API Endpoints

## Added
- `GET /tickets/{ticket_id}/workflow/latest`
- `GET /workflows/{workflow_id}/events`
- `GET /tickets/{ticket_id}/workflow/timeline`
- `GET /workflows/{workflow_id}/status`
- `GET /tickets/{ticket_id}/story`
- `GET /approval/pending/intel`
- `GET /analytics/overview`
- `GET /analytics/escalation-hotspots`
- `GET /analytics/agent-performance`
- `GET /analytics/approval-sla`
- `GET /health/detailed`
- `POST /admin/warmup`
- `GET /demo/fallback/status`
- `POST /demo/fallback/enable`
- `POST /demo/fallback/disable`

## Updated behavior
- `GET /approval/pending` now includes additive enriched fields:
  - `knowledge`, `evidence`, `triage`, `escalation`, `source_log_ids`.
- `POST /tickets` duplicate `ticket_id` now returns `409` with:
  - `error: "TICKET_ID_EXISTS"`, `ticket_id`.

## 3. Data Contract and Type Changes

- Frontend `RiskLevel` expanded to include `'unknown'`.
- Added frontend analytics contracts:
  - `AnalyticsOverviewResponse`
  - `EscalationHotspotsResponse`
  - `AgentPerformanceResponse`
  - `ApprovalSlaResponse`
- Added backend schema modules for:
  - events, analytics, intel, story, health, demo mode, enriched views.

## 4. Field Evidence Capture Upgrade

The New Ticket form now collects richer evidence fields aligned with backend triage/evidence logic:
- `fault_codes` / `fault_codes_from_ecm`
- `coolant_temp_c` / `engine_coolant_temp_reading`
- `oil_temp_c`
- `oil_level`
- `coolant_level_visual`
- `radiator_cap_condition`
- `hose_leak_inspection`
- `fan_belt_tension`
- `oil_color_check`
- `oil_level_and_colour`
- `visible_leak_inspection`
- `ambient_temp_c`
- `battery_voltage`
- `engine_hours`
- `rpm_at_fault`
- `load_pct`
- `technician_notes`

This improves risk calibration and confidence quality by reducing sparse/ambiguous inputs.

## 5. Dashboard Upgrade Summary

### Supervisor dashboard
- Added analytics window selector (`24h`, `7d`, `30d`).
- Added trend cards:
  - escalations,
  - confidence,
  - approval SLA,
  - resolved throughput.
- Added distribution/hotspot panels:
  - risk distribution,
  - escalation reason hotspots,
  - top locations.
- Added performance observability:
  - agent latency (`p50`, `p95`),
  - workflow mode split (`llm` vs fallback).

### Field dashboard
- Added operations pulse section with sparkline trends.
- Added workflow and priority distribution bars.
- Added derived metrics:
  - evidence quality score,
  - escalation exposure,
  - readiness index,
  - throughput and same-day resolution indicators.

## 6. Tests Added/Updated

### Backend
- `xtern-agents/tests/test_demo_backend_upgrades.py`
- `xtern-agents/tests/test_api_regressions.py`

### Frontend
- `frontend/src/pages/backoffice/EscalationQueue.test.tsx`
- `frontend/src/pages/backoffice/SupervisorDashboard.test.tsx`
- `frontend/src/pages/field/TicketDetail.test.tsx`

## 7. Validation Run Results (latest)

- Backend: `pytest -q xtern-agents/tests` -> pass
- Frontend: `npm run test` -> pass
- Frontend: `npm run build` -> pass

## 8. Recommended Next Enhancements

- Backend-driven dynamic evidence schema endpoint so the form is generated from server config.
- Per-location and per-fault-code anomaly scoring from historical ticket patterns.
- Analyst mode with cohort comparisons (site vs fleet baseline).
- Confidence calibration monitoring (drift detection + retraining prompts/evals).
- Role-based permissions for admin/demo-mode toggles in non-demo environments.
