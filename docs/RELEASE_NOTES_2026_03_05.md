# Release Notes — March 5–6, 2026

**Project:** CumminsTech AI — Field Service Engineering Platform
**Period:** March 5 (morning) through March 6, 2026
**Contributors:** Mian Abdullah, Nikola Vujaklija

---

## Overview

This release introduces several major new capabilities to the CumminsTech AI platform, including AI-powered photo evidence analysis, an expanded supervisor analytics suite, field technician dashboards with personal performance metrics, and significant reliability improvements to the offline sync system. All features run entirely on open-source AI models with no external API costs.

---

## New Features

### 1. AI Photo Evidence Analysis

Technicians can now upload photographs directly within the ticket creation form — pictures of gauges, dashboards, error screens, engine bays, or any visual evidence from the field.

**How it works:**
- The technician taps "Take Photo / Upload Image" on the New Ticket screen.
- The image is sent to a local LLaVA vision model (running via Ollama) for real-time analysis.
- The AI identifies what the photo shows, detects any visible fault codes or abnormal readings, and assesses severity.
- Results appear inline with an "Apply to Ticket" button that auto-populates the fault codes and appends the description to the ticket.

**Technical highlights:**
- Uses LLaVA 1.5 (7B parameter vision model) via Ollama — fully local, no cloud dependency.
- Images are automatically converted to JPEG before analysis, ensuring compatibility regardless of the original format (WebP, HEIC, PNG, etc.).
- The vision prompt is tuned to prevent hallucination — the model only reports fault codes it can literally read in the image and defaults to honest uncertainty rather than fabricated data.
- Falls back to a simulated analysis when the vision model is unavailable, keeping the demo functional without Ollama.

**Backend endpoint:** `POST /analyze-image`

---

### 2. Supervisor Analytics Dashboard

A comprehensive analytics view for supervisors with both real-time data and contextual demo indicators.

**KPI Cards:**
- Total tickets, pending approvals, average AI confidence, resolved today, and Mean Time to Repair (MTTR).
- MTTR is computed from actual ticket timestamps when available, with intelligent fallback when data is insufficient.
- Customer Satisfaction (CSAT), technician utilization rate, and cost savings metrics provide operational context.

**Analytical Views:**
- Resolution trend charts (7-day rolling view).
- Escalation hotspots broken down by location.
- Risk distribution visualization (low / medium / high / critical).
- AI-generated weekly summary highlighting changes in escalation rates and workload.
- Predictive alerts panel showing equipment forecasted to need service soon.
- Fleet alarm overview and equipment health scoring.

**Tech Leaderboard:**
- Per-technician breakdown of tickets submitted and tickets resolved.
- Sourced from real backend data via `GET /analytics/tech-leaderboard`, with mock fallback for demo continuity.

**Export:**
- One-click CSV export of the full audit log for compliance and reporting.

---

### 3. Field Technician Dashboard Enhancements

The field technician's home screen now includes personalized performance data and operational context.

**Personal Stats (This Week):**
- Tickets assigned this week (filtered to 7-day rolling window — not all-time).
- Resolution rate percentage.
- Average time to resolve, computed only from tickets with meaningful resolution timestamps.

**Quick Tips:**
- Context-aware suggestions such as related tickets, parts availability at nearby depots, and high-priority items in the technician's area.

**Equipment Health:**
- At-a-glance health scores for tracked equipment units, color-coded by status (green / amber / red).

**Sync Queue Indicator:**
- Badge showing how many offline actions are pending synchronization, integrated with the navigation bar.

---

### 4. Cummins-Style Fault Priority Badges

Replaced generic risk labels with Cummins field service terminology throughout the application.

| Risk Level | Badge Label | Color |
|------------|-------------|-------|
| Critical / High | **Stop Now** | Red |
| Medium | **Service Soon** | Amber |
| Low | **Monitor** | Green |
| Informational | **Info** | Blue |

These labels appear on the Ticket Detail view, Escalation Queue, and Supervisor Dashboard.

---

### 5. Ticket Detail — Predictive Maintenance & Cost Estimation

The ticket detail view now displays richer AI output alongside the triage results:

- **Predictive Maintenance Insights** — Sensor threshold analysis, preventive maintenance schedule status, and fault recurrence history, with days-to-failure estimates when applicable.
- **Parts & Cost Estimate** — Fault-code-to-parts mapping with individual part costs, labor hours, and a total estimate. Each part shows real-time inventory status (In Stock / Low Stock / Order).

---

### 6. Inventory Visibility

Parts inventory status is now visible across multiple views:

- Ticket Detail shows per-part stock levels alongside the cost estimate.
- Supervisor Analytics includes a parts availability panel.
- Quick Tips on the field dashboard surface stock information for commonly needed parts.

---

## Reliability & Infrastructure Improvements

### Offline Sync System — End-to-End Fix

The offline synchronization system had a critical issue where the "Back online — 1 action queued for sync" banner would persist indefinitely, even after pressing "Sync now."

**Root causes identified and resolved:**

1. **Timeout mismatch.** The sync API call had a 30-second timeout, but the backend's `/sync/reconcile` endpoint runs the full 6-agent AI pipeline (Knowledge → Evidence → Triage → Escalation), which takes approximately 45–50 seconds via Ollama. The frontend always timed out before the backend finished, silently discarding the successful result.

2. **Stale queue entries.** When a sync previously timed out on the client side, the backend still processed the ticket. On the next sync attempt, the server recognized the ticket already existed and returned a `SERVER_NEWER` conflict. The frontend only cleared items from the "results" list — it never cleared items from the "conflict_details" list, so those queue entries were permanently stuck.

**Fixes:** Sync timeout raised to 300 seconds (matching the workflow endpoint). Queue clearing logic now also removes items with a `SERVER_NEWER` conflict status, since the server already has the data and nothing was lost.

---

### Vercel ↔ Local Backend Connectivity

Resolved a series of connectivity issues preventing the Vercel-deployed frontend (HTTPS) from reaching the local backend (HTTP on localhost:8000).

**Issues resolved:**
- Chrome's Private Network Access (PNA) policy blocks HTTPS-to-localhost requests unless the server responds with specific headers on preflight. Added `PrivateNetworkAccessMiddleware` to the FastAPI backend.
- CORS preflight handling updated to return exact origin headers and proper 204 responses.
- Vite dev server proxy expanded to cover all backend routes including `/stats`, `/analyze-image`, and `/ingest`.
- `backendUrl.ts` updated to auto-default to `localhost:8000` in production builds, since the architecture requires a local backend.

---

### Image Format Compatibility

LLaVA only accepts PNG, JPEG, and GIF images. Modern browsers frequently save web images as WebP, which caused Ollama to return HTTP 500 errors. The frontend now converts all uploaded images to JPEG via an HTML canvas before sending them to the backend, guaranteeing format compatibility regardless of the original file.

---

### Vision Model Prompt Engineering

The initial LLaVA prompt included example fault codes ("111", "151") in its JSON template. The 7B-parameter model copied these examples verbatim into every response, producing confident but fabricated output. The prompt was rewritten to:
- Instruct the model to describe only what it actually observes.
- Only report fault codes that are literally readable in the image.
- Default to an empty code list and low severity as the neutral baseline.
- Explicitly prohibit fabricating information.

---

### Test Suite Stability

- Updated test expectations to match new Cummins-style badge labels (`"Stop Now"` instead of `"High Risk"`).
- Added default MSW (Mock Service Worker) handlers for all new API endpoints: `/analytics/tech-leaderboard`, `/stats`, `/agent/cost-estimate`, `/agent/predictive`.
- Corrected mock response structures to match TypeScript interface definitions, preventing `undefined` property errors.
- Added null coalescing guards in the Ticket Detail component for cost estimate fields.
- All 21 tests across 7 test files pass consistently.

---

### CI / Linting

- Removed unused variable assignments flagged by `ruff` (F841).
- Removed all hardcoded Windows-specific references (`START_BACKEND.ps1`) from user-facing error messages; replaced with platform-neutral wording.

---

## Models & Dependencies

| Model | Purpose | Added This Release |
|-------|---------|-------------------|
| `llama3` | Triage, Evidence, Escalation reasoning | Pre-existing |
| `mistral` | Alternative reasoning model | Pre-existing |
| `nomic-embed-text` | Semantic embeddings for RAG | Pre-existing |
| **`llava`** | **Photo evidence analysis (vision)** | **New** |

All models run locally via Ollama. No data leaves the machine.

---

## Files Modified or Created

| Area | Key Changes |
|------|-------------|
| Backend | `main.py` — `/analyze-image` endpoint, tech leaderboard, MTTR, vision prompt, PNA middleware |
| Backend | `ollama_client.py` — `generate_vision()` function for LLaVA integration |
| Frontend | `NewTicket.tsx` — Photo Evidence section with upload, preview, AI analysis, and apply-to-ticket |
| Frontend | `Dashboard.tsx` — Personal stats, quick tips, equipment health, weekly date filtering |
| Frontend | `SupervisorDashboard.tsx` — Full analytics suite with KPIs, charts, leaderboard, export |
| Frontend | `TicketDetail.tsx` — Predictive insights, cost estimate with inventory, null guards |
| Frontend | `syncQueue.ts` — 300s timeout, SERVER_NEWER conflict clearing |
| Frontend | `api.ts` — `analyzeImage()` function, platform-neutral error messages |
| Frontend | `backendUrl.ts` — Production default to localhost:8000 |
| Frontend | `mockDemoData.ts` — Centralized mock data for all demo indicators |
| Shared | `FaultPriorityBadge` component — Cummins-style risk terminology |
| Config | `.env` — `OLLAMA_VISION_MODEL=llava` |
| Docs | `README.md` — LLaVA model instructions, API endpoint table, model table |
| Docs | `PROJECT_SUMMARY.md` — Complete project capabilities overview |
| Docs | `DEMO_FEATURES.md` — Detailed implementation reference |

---

## Summary

This release transforms the platform from a backend-focused AI pipeline into a fully featured field service application with:

- **Real AI vision capabilities** — technicians can photograph problems and get instant AI analysis.
- **Comprehensive supervisor analytics** — KPIs, leaderboards, trends, and exportable audit logs.
- **Personalized field technician experience** — weekly stats, tips, and equipment health at a glance.
- **Rock-solid offline sync** — the sync banner now actually clears, even after timeout edge cases.
- **Production-grade connectivity** — Vercel HTTPS to local backend works seamlessly across browsers.
- **Honest AI output** — the vision model reports what it sees, not what the prompt implies.

All of this runs entirely on open-source models with zero cloud AI costs.

---

*CumminsTech AI — Xtern × Cummins Service Engineering Reboot Challenge — March 2026*
