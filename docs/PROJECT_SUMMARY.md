# CumminsTech AI — Project Summary

**Project:** Xtern x Cummins Service Engineering Reboot Challenge
**Date:** March 2026

---

## What We Built

An AI-powered field service platform that helps Cummins diesel engine technicians diagnose, triage, and resolve engine faults in the field — with supervisor oversight, predictive maintenance, and cost estimation — all running on open-source AI models with zero cloud API costs.

---

## Platform Capabilities

### 1. AI-Powered Ticket Pipeline

- Technicians submit a service ticket describing the engine issue along with fault codes, sensor readings, and field observations.
- A 6-agent AI pipeline automatically processes each ticket:
  - **Knowledge Agent** — Looks up fault codes from a 170-entry Cummins database and performs semantic search across 12 troubleshooting guides.
  - **Evidence Agent** — Identifies missing diagnostic data and recommends what the technician should check next.
  - **Triage Agent** — Determines root cause, assigns a risk level (low / medium / high), and provides repair recommendations.
  - **Escalation Agent** — Decides whether supervisor approval is needed before work can begin (always escalates for safety-critical faults).
  - **Predictive Maintenance Agent** — Analyzes sensor thresholds, PM schedules, and fault recurrence history to forecast upcoming failures.
  - **Cost Estimation Agent** — Maps fault codes to a parts catalog and calculates an estimated repair cost (parts + labor).

### 2. Semantic Search (RAG)

- All 170 fault codes and 12 knowledge base documents are indexed in a vector database (ChromaDB) using open-source embeddings.
- Technicians can describe problems in plain language ("engine getting hot") and the system finds relevant fault codes without needing exact code numbers.
- Automatic fallback to keyword search if the vector database is unavailable.

### 3. Confidence Calibration

- Raw AI confidence scores are mathematically calibrated using Platt scaling so that when the system says "90% confident," it is actually correct ~90% of the time.
- Reduces the risk of overconfident AI recommendations in safety-critical scenarios.

### 4. Supervisor Approval Workflow

- High-risk tickets are automatically escalated to supervisors for review.
- Supervisors can approve, deny, or request more information — with notes that become part of the audit trail.
- Real-time WebSocket notifications alert supervisors the moment a ticket needs attention.

### 5. Offline-First Mobile Support

- Technicians can create tickets without internet connectivity (common on remote job sites).
- Tickets are saved locally on the device and automatically sync when connectivity returns.
- Visual indicators show offline status and pending sync count.

### 6. Telematics Integration

- An ingestion endpoint accepts sensor alarm data from Cummins Connected Solutions (or simulated telematics).
- When sensor readings breach thresholds, a ticket is automatically created — no human intervention needed.
- A built-in telematics simulator allows live demo of this capability.

### 7. Photo Evidence & AI Image Analysis

- Technicians can photograph gauges, dashboards, error screens, or engine bays directly within the ticket form.
- The image is analyzed by a vision AI model (LLaVA) that identifies what the photo shows, detects any visible fault codes or abnormal readings, and assesses severity.
- Analysis results can be applied to the ticket with one tap — detected fault codes are auto-selected.
- Falls back to a realistic simulated analysis when the vision model is not available.

### 8. Supervisor Dashboard & KPIs

- Real-time KPI cards: total tickets, pending approvals, average AI confidence, resolved today, and Mean Time to Repair (MTTR).
- Tech Leaderboard showing per-technician ticket and resolution counts.
- AI-generated weekly summary (e.g., "18% fewer escalations vs. last week").
- Customer satisfaction, technician utilization, and cost savings indicators.
- One-click CSV export of the full audit log.

### 9. Supervisor Analytics Page

- Resolution trend charts (7-day view).
- Escalation hotspots by location.
- Risk distribution breakdown (low / medium / high).
- Predictive alerts panel showing equipment forecasted to need service.
- Fleet health and telematics alarm overview.
- Parts availability dashboard showing inventory status across key parts.

### 10. Field Technician Dashboard

- Personal stats: tickets this week, resolution rate, average time to resolve.
- Quick tips surfacing relevant inventory and ticket information.
- Equipment health overview with status indicators.
- Sync queue badge for offline items awaiting upload.

### 11. Ticket Detail View

- Full AI triage results with Cummins-style priority badges (Stop Now / Service Soon / Info).
- Predictive maintenance insights displayed alongside the triage.
- Parts and cost estimate with per-part inventory status (In Stock / Low Stock / Order).
- Complete workflow timeline showing every AI agent's decision.

### 12. Live Operations Theater

- Real-time WebSocket-driven view of all ticket activity.
- Supervisors can monitor the entire operation as events happen.

### 13. Full Audit Trail

- Every AI agent decision is logged with full input, output, confidence, and timestamps.
- Supervisor approval actions are recorded with notes.
- Paginated, searchable audit log accessible from the supervisor interface.

---

## Data Assets

| Asset | Details |
|-------|---------|
| Fault Code Database | 170 Cummins fault codes across ISX, X15, B6.7, L9, ISB, ISL engine families |
| Synthetic Tickets | 424 training/evaluation tickets across 20 fault scenarios |
| Knowledge Base | 12 documents: 7 troubleshooting guides, 2 procedures, 2 safety docs |
| Sensor Profiles | Realistic ranges for 17 sensor channels across 10 fault conditions |
| Parts Catalog | 85+ parts with Cummins part numbers, costs, and labor hours |

---

## Evaluation & Quality

- Multi-metric evaluation harness: risk classification accuracy, macro F1 score, root cause quality, safety coverage, step actionability, confidence calibration error, and latency percentiles.
- Regression gate: CI automatically fails if macro F1 drops more than 2 percentage points.
- Comparison tool for side-by-side evaluation of different model runs.
- 61 automated tests (unit + integration) with CI via GitHub Actions.

---

## Infrastructure & Deployment

| Component | Technology |
|-----------|------------|
| Frontend | React + TypeScript + Vite, deployed on Vercel |
| Backend | FastAPI (Python), runs locally with one-click launcher |
| Database | SQLite (local) / PostgreSQL (Supabase, production) |
| Authentication | Supabase Auth with JWT |
| AI Models | Ollama (local) — llama3, nomic-embed-text, llava (vision) |
| CI/CD | GitHub Actions (ruff lint + pytest) |

All AI models run locally using Ollama. No data is sent to any external AI service. No paid API keys required.

---

## Bug Fixes & Polish

- Handled null values in agent response lists to prevent frontend crashes.
- Improved backend error messages for better debugging during demos.
- Fixed offline indicator positioning for better mobile visibility.
- Corrected Cummins logo SVG rendering to display full brand text.
- Fixed UTF-8 encoding issues in database setup scripts.
- Resolved frontend test regressions and dashboard layout issues.
- Removed unused imports to pass CI linting checks.
- Aligned backend cost agent field names with frontend type definitions.
- Rewrote README with complete setup and run instructions.

---

## Key Design Decisions

- **Open-source AI models** — No per-token costs, data stays on-premise, works without internet.
- **Rule-based agents for safety-critical decisions** — Sensor thresholds and escalation rules are deterministic, not dependent on AI reasoning.
- **Calibrated confidence** — Platt scaling ensures AI confidence scores are empirically honest.
- **Local-first architecture** — Ollama runs on the technician's or demo machine; Vercel handles the frontend.
- **Mock fallbacks everywhere** — Every feature degrades gracefully with realistic demo data when backends or models are unavailable.

---

*Xtern x Cummins Service Engineering Reboot Challenge — March 2026*
