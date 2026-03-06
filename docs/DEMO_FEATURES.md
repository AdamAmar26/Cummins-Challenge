# Demo Features — Implementation Summary

This document describes all demo features added to the CumminsTech AI field service platform for the Xtern Cummins Challenge.

---

## 1. Backend (Real Data)

### 1.1 Tech Leaderboard Endpoint

**Endpoint:** `GET /analytics/tech-leaderboard`

**Purpose:** Returns per-technician counts for tickets submitted and resolved.

**Response:**
```json
{
  "submitted": [{ "tech_name": "Morgan Chen", "count": 12 }, ...],
  "resolved": [{ "tech_name": "Morgan Chen", "count": 10 }, ...]
}
```

**Logic:** Groups `ServiceTicket` by `assigned_tech`; counts submitted (all tickets) and resolved (status = RESOLVED).

**File:** `xtern-agents/app/main.py`

---

### 1.2 Mean Time to Repair (MTTR)

**Endpoint:** Extended `GET /kpis` response with `avg_resolution_hours`

**Purpose:** Average hours from `created_at` to `updated_at` for RESOLVED tickets.

**Logic:** Computed from all resolved tickets with `updated_at` set.

**Files:** `xtern-agents/app/main.py`, `frontend/src/services/supabaseApi.ts` (Supabase also computes MTTR when available)

---

## 2. Supervisor Dashboard

### 2.1 KPI Cards (Real + Mock Fallbacks)

| Card | Source | Mock Fallback |
|------|--------|---------------|
| Total Tickets | Real (tickets.length) | — |
| Pending Approval | Real (pending.length) | — |
| Avg Confidence | Real (kpis.avg_confidence_pct) | — |
| Resolved Today | Real | — |
| **MTTR** | Real (kpis.avg_resolution_hours) | **4.2 hrs** (MOCK_MTTR_HOURS) |

### 2.2 Tech Leaderboard (Real + Mock Fallback)

- **Real:** From `GET /analytics/tech-leaderboard` when backend returns data.
- **Mock:** When no real data, shows `MOCK_TECH_LEADERBOARD` (Morgan Chen, Alex Rivera, Jordan Kim, etc.).

### 2.3 Mock KPI Cards (Placeholder)

| Card | Mock Value | Label |
|------|------------|-------|
| CSAT | 4.2 / 5 | Customer Satisfaction |
| Utilization | 85% | Technician Utilization |
| Cost Savings | $2,340 | AI Parts Savings (7d) |
| Predictive | 3 | Engines Need Service (7d) |

**Source:** `frontend/src/lib/mockDemoData.ts`

### 2.4 AI Summary Card

- Mock natural language summary: *"This week: 18% fewer escalations vs last week. Top issue: coolant temperature. MTTR improved by 12%."*
- **Source:** `MOCK_AI_SUMMARY` in `mockDemoData.ts`

### 2.5 Export CSV Button

- Opens `GET /logs/export` in a new tab (audit log CSV).
- **Location:** Header next to Refresh button.

### 2.6 Low Stock Alert (Mock)

- **Location:** Greeting subtitle, inline with "pending approvals · active tickets".
- **Content:** "X parts low stock, Y out of stock" — clickable link to `/supervisor/analytics` (Parts Availability card).
- **Source:** Counts from `MOCK_INVENTORY` by status.

### 2.7 Loading & Empty States

- **Loading:** Skeleton KPI cards during initial fetch.
- **Responsive:** Greeting/buttons wrap on small screens (`flex-col sm:flex-row`).

---

## 3. Supervisor Analytics Page

**Route:** `/supervisor/analytics`

### 3.1 Mock Charts

- **Resolution Trend:** Sparkline — 7-day mock data `[12, 15, 8, 22, 18, 14, 20]`
- **Escalation by Location:** Top 5 locations with counts (Remote Site A, Mine B, etc.)
- **Risk Distribution:** Pie chart — LOW 45%, MEDIUM 35%, HIGH 20%

### 3.2 Predictive Alerts Panel (Mock)

- Equipment X-7821 — Coolant pump wear likely in 5 days
- Engine B-4412 — Turbo inspection recommended
- Unit C-9901 — Recurring fault pattern detected

### 3.3 Fleet / Telematics Panel (Mock)

- **Active Alarms by Location:** Mine Alpha: 2, Remote Site B: 1
- **Equipment Health:** Grid of 4 equipment (X-7821, B-4412, C-9901, D-1122) with health % and status dots

### 3.4 Parts Availability Card (Mock)

- Compact list of ~8 parts with part number, name, status (In Stock / Low / Order), qty on hand.
- Summary line: "X parts low stock · Y parts out of stock" when applicable.

### 3.5 Export CSV Button

- Same as Supervisor Dashboard.

---

## 4. Field Dashboard

### 4.1 Personal Stats Card

- **Your Tickets This Week:** From real tickets where `assigned_tech === user.name`, else mock 8.
- **Resolution Rate:** Calculated from real tickets when available, else 92%.
- **Avg Time to Resolve:** Calculated from resolved tickets when available, else 4.2 hrs.

### 4.2 Quick Tips (Mock)

- "Similar to ticket #T-442 — 2 parts commonly needed"
- "Thermostat #4910717 in stock at Main Depot"
- "3 high-risk tickets in your area today"

### 4.3 Equipment Health Card (Mock)

- Grid of 4 equipment IDs with health percentages (X-7821: 72%, B-4412: 88%, etc.) and status colors (green/amber/red).

### 4.4 Sync Queue Badge

- **Real:** Shows `queueLength()` from `syncQueue.ts` in TopBar when offline items are pending sync.

### 4.5 Offline Created Count

- **Real:** Count of tickets with `offline_created === true` in Operations Pulse grid.

---

## 5. Escalation Queue & Ticket Detail

### 5.1 Fault Priority Badges

**Component:** `frontend/src/components/FaultPriorityBadge.tsx`

**Mapping (Cummins-style):**

| risk_level | Label |
|------------|-------|
| high | Stop Now |
| medium | Service Soon |
| low | Info |

**Used in:** EscalationQueue cards, SupervisorDashboard pending approvals preview, TicketDetail AI Triage Result.

---

## 6. Parts Inventory (Mock)

### 6.1 Overview

When technicians or supervisors view a ticket with a Parts & Cost Estimate, each part shows its **inventory status** (In Stock / Low Stock / Order). Supervisors can see a Parts Availability overview in Analytics.

### 6.2 TicketDetail — Parts & Cost Estimate

- **Summary line:** "X of Y parts in stock" above the parts list.
- **Per-part badge:** In Stock (green), Low Stock (amber), or Order (gray) next to each part name.
- **Lookup:** Uses `getPartInventoryStatus(part_number)` against `MOCK_INVENTORY`.

### 6.3 Supervisor Analytics — Parts Availability Card

- **Location:** Bottom of `/supervisor/analytics` page.
- **Content:** Compact list of ~8 parts with part number, name, status (In Stock / Low / Order), and qty on hand.
- **Summary:** "X parts low stock · Y parts out of stock" when applicable.

### 6.4 Field Dashboard Quick Tips

- Added tip: "Thermostat #4910717 in stock at Main Depot" — reinforces inventory visibility.

### 6.5 Mock Data

**File:** `frontend/src/lib/mockDemoData.ts`

- `MOCK_INVENTORY` — part_number → { qty, status, location }
- `MOCK_INVENTORY_PART_NAMES` — part_number → display name
- `getPartInventoryStatus(partNumber)` — helper for lookups

---

## 7. Navigation Updates

**Analytics** added to `SUPERVISOR_NAV` in:

- SupervisorDashboard
- EscalationQueue
- AuditLog
- LiveOpsTheater

**Route:** `/supervisor/analytics`

---

## 8. Mock Data Constants

**File:** `frontend/src/lib/mockDemoData.ts`

| Constant | Value | Use |
|----------|-------|-----|
| MOCK_CSAT | 4.2 | CSAT card |
| MOCK_UTILIZATION_PCT | 85 | Utilization card |
| MOCK_COST_SAVINGS_USD | 2340 | Cost Savings card |
| MOCK_PREDICTIVE_ALERTS | 3 | Predictive card |
| MOCK_MTTR_HOURS | 4.2 | MTTR fallback |
| MOCK_TECH_LEADERBOARD | { submitted, resolved } | Tech Leaderboard fallback |
| MOCK_AI_SUMMARY | string | AI Summary card |
| MOCK_RESOLUTION_TREND | [12,15,8,...] | Resolution sparkline |
| MOCK_ESCALATION_BY_LOCATION | [...] | Escalation chart |
| MOCK_RISK_DISTRIBUTION | [...] | Risk pie chart |
| MOCK_PREDICTIVE_ALERTS_LIST | [...] | Predictive alerts panel |
| MOCK_FLEET_ALARMS_BY_LOCATION | [...] | Fleet panel |
| MOCK_EQUIPMENT_HEALTH | [...] | Equipment health grid |
| MOCK_INVENTORY | part_number → { qty, status, location } | Parts availability |
| MOCK_INVENTORY_PART_NAMES | part_number → name | Parts Availability card |
| getPartInventoryStatus(partNumber) | function | TicketDetail part badges |

---

## 9. Image Analysis (Photo Evidence)

### 9.1 Overview

Field technicians can upload a photo (engine gauge, error screen, dashboard, engine bay) directly within the New Ticket form. The image is analyzed by a vision AI model (LLaVA via Ollama) to detect fault codes, describe what the image shows, and assess severity. Results can be applied to the ticket with one tap.

### 9.2 Backend: POST /analyze-image

**File:** `xtern-agents/app/main.py`

**Request:**
```json
{
  "image_base64": "<base64-encoded JPEG/PNG>",
  "context": "optional issue text for better analysis"
}
```

**Response:**
```json
{
  "description": "Dashboard photo detected: Engine temperature gauge...",
  "detected_codes": ["151"],
  "severity_hint": "critical",
  "is_mock": false
}
```

**Vision Model:** Uses `OLLAMA_VISION_MODEL` env var (default: `llava`). Requires `ollama pull llava` to use real analysis. Falls back to a realistic mock analysis when LLaVA is unavailable.

**File:** `xtern-agents/app/services/ollama_client.py` — new `generate_vision()` function using `/api/chat` with `images[]`.

### 9.3 Frontend: Photo Evidence Section

**File:** `frontend/src/pages/field/NewTicket.tsx`

- Collapsible "Photo Evidence" card (collapsed by default).
- Camera icon + "Take Photo / Upload Image" dropzone (uses `capture="environment"` for mobile rear camera).
- Image preview thumbnail with remove button.
- "Analyze with AI" button — calls `POST /analyze-image` with base64 image and current issue text as context.
- Analysis result card showing: description, detected fault codes as badges, severity badge.
- "Apply to Ticket" button: appends AI description to issue text, auto-selects detected fault codes.
- Falls back to a mock analysis on the frontend if the backend is unreachable.

### 9.4 API Client

**File:** `frontend/src/services/api.ts` — `analyzeImage()` function with 120s timeout.

### 9.5 Configuration

**File:** `xtern-agents/.env`

```
OLLAMA_VISION_MODEL=llava
```

To use real image analysis: `ollama pull llava` (downloads ~4.7 GB). Without it, the mock fallback provides a realistic Cummins-themed analysis for demos.

### 9.6 Demo Notes

- The `is_mock` flag shows a "Simulated" badge so the presenter knows it's a mock.
- Images are analyzed in-flight only — they are NOT stored or sent with the ticket.
- Mobile-first: `capture="environment"` opens the rear camera directly on phones.

---

## 10. Files Modified / Created

| File | Changes |
|------|---------|
| `xtern-agents/app/main.py` | Tech Leaderboard endpoint, MTTR in KPIs, `POST /analyze-image` vision endpoint |
| `xtern-agents/app/services/ollama_client.py` | `generate_vision()` for LLaVA image analysis |
| `xtern-agents/.env` | Added `OLLAMA_VISION_MODEL=llava` |
| `frontend/src/types/index.ts` | TechLeaderboardResponse, KPIs.avg_resolution_hours |
| `frontend/src/services/api.ts` | fetchTechLeaderboard(), analyzeImage() |
| `frontend/src/services/dataService.ts` | Re-export fetchTechLeaderboard |
| `frontend/src/services/supabaseApi.ts` | avg_resolution_hours in supabaseFetchKPIs |
| `frontend/src/lib/mockDemoData.ts` | **New** — all mock constants |
| `frontend/src/components/FaultPriorityBadge.tsx` | **New** — Cummins-style priority badges |
| `frontend/src/pages/backoffice/SupervisorDashboard.tsx` | KPIs, Leaderboard, mock cards, AI Summary, Export, loading, Low Stock alert |
| `frontend/src/pages/backoffice/SupervisorAnalytics.tsx` | **New** — analytics page with charts, Parts Availability card |
| `frontend/src/pages/backoffice/EscalationQueue.tsx` | FaultPriorityBadge, Analytics nav |
| `frontend/src/pages/backoffice/AuditLog.tsx` | Analytics nav |
| `frontend/src/pages/backoffice/LiveOpsTheater.tsx` | Analytics nav |
| `frontend/src/pages/field/Dashboard.tsx` | Personal stats, Quick Tips, Equipment Health, sync badge, inventory tip |
| `frontend/src/pages/field/TicketDetail.tsx` | FaultPriorityBadge, inventory badges per part, "X of Y in stock" summary |
| `frontend/src/pages/field/NewTicket.tsx` | Photo Evidence section (upload, preview, AI analysis, apply to ticket) |
| `frontend/src/App.tsx` | Route `/supervisor/analytics` |
| `frontend/src/components/Skeleton.tsx` | Responsive grid for 5 KPI skeletons |

---

## 11. How to Tweak Demo Values

Edit `frontend/src/lib/mockDemoData.ts` to change any mock value for different demo scenarios. All mock constants are centralized there.
