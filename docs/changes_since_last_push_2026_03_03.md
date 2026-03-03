# Changes Since Last Push (2026-03-03)

This document records everything merged after the previous pushed baseline commit.

## Range
- Previous pushed baseline: `1bff240e` (`docs: add comprehensive upgrade documentation for backend intelligence and dashboard updates`)
- Current head: `b2188ecd` (`fix: resolve dashboard JSX wrapper merge artifact`)
- Compared range: `1bff240e..b2188ecd`

## Commits Included
1. `53453551` - feat: add live ops theater with workflow event streaming
2. `b2188ecd` - fix: resolve dashboard JSX wrapper merge artifact

## Diff Summary
- 17 files changed
- 1238 insertions
- 55 deletions

## File Inventory
- `frontend/src/App.tsx`
- `frontend/src/components/SupervisorTabBar.tsx` (new)
- `frontend/src/hooks/useWebSocket.ts`
- `frontend/src/pages/backoffice/AuditLog.tsx`
- `frontend/src/pages/backoffice/EscalationQueue.tsx`
- `frontend/src/pages/backoffice/LiveOpsTheater.tsx` (new)
- `frontend/src/pages/backoffice/LiveOpsTheater.test.tsx` (new)
- `frontend/src/pages/backoffice/SupervisorDashboard.tsx`
- `frontend/src/pages/backoffice/SupervisorDashboard.test.tsx`
- `frontend/src/pages/field/TicketDetail.tsx`
- `frontend/src/pages/field/TicketDetail.test.tsx`
- `frontend/src/services/api.ts`
- `frontend/src/services/wsClient.ts`
- `frontend/src/types/index.ts`
- `xtern-agents/app/main.py`
- `xtern-agents/app/services/event_service.py`
- `xtern-agents/tests/test_demo_backend_upgrades.py`

## Backend Changes (Simplified)
1. Added real-time workflow event broadcasting so every stage event can be persisted and streamed to supervisors.
2. Extended workflow event replay endpoint with incremental fetch (`after_event_id`) and bounded `limit`.
3. Added workflow status ETA support from recent stage duration history.
4. Added explicit fallback theater signaling:
   - `FALLBACK_ENGAGED` event
   - normalized error codes on agent failures
   - completion payload always includes source mode and status details.
5. Kept existing websocket message contracts (`ESCALATION_REQUIRED`, `APPROVAL_UPDATE`) backward compatible.

## Frontend Changes (Simplified)
1. Added Supervisor Live Ops War-Room page at `/supervisor/live` with stage rail timeline and live socket feed.
2. Added replay backfill logic to recover missing events after reconnect.
3. Added fallback visibility badges and workflow state indicators.
4. Added supervisor mobile tab entry for Live route and dashboard CTA integration.
5. Added compact field-side live workflow strip in ticket detail.
6. Updated API and websocket clients plus shared types for `WORKFLOW_EVENT` support.
7. Added tests for live theater rendering, field live strip behavior, and dashboard integrations.

## Fixes in Follow-up Commits
- Resolved a JSX wrapper merge artifact in `SupervisorDashboard.tsx` introduced during conflict resolution.
- Hardened `SupervisorDashboard` analytics panels to tolerate empty/missing arrays from `/analytics/*` and `/approval/sla` endpoints so that a fresh instance (no tickets yet) or partially disabled analytics does not crash the supervisor view. The dashboard now renders empty-state cards instead of throwing `Cannot read properties of undefined (reading 'map')`.

## Verification Notes
- Branch is currently synced: `main == origin/main == b2188ecd`.
- This document is intended as the audit trail of what changed since the previous push.
