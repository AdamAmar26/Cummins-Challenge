# Business Sketch

**Project:** CumminsTech AI — Field Service Engineering Workflow
**Date:** 2025 | **Assumptions stated throughout**

---

## Problem Statement

Junior field technicians servicing heavy-duty Cummins diesel engines in remote locations face:
- **Long diagnostic delays** — limited access to senior expertise; average MTTR 4–6 hours
- **High escalation uncertainty** — knowing when to escalate vs. attempt a repair is unclear without experience
- **Costly repeat visits** — first-time fix rate averages 65–75% industry-wide, meaning 1 in 3 jobs requires a second truck roll
- **Safety risk** — undertrained techs making autonomous decisions on HIGH-risk faults

---

## KPI Targets

| KPI | Industry Baseline | Our Target | Improvement |
|---|---|---|---|
| **MTTR** (Mean Time to Repair) | 4–6 hours | 2–3 hours | 40–50% reduction |
| **FTFR** (First-Time Fix Rate) | 65–75% | 82–87% | +12–17 percentage points |
| **Unnecessary truck rolls** | 20% of dispatches | 8% | 60% reduction |
| **Junior tech idle time** | ~35% of shift | ~15% | 57% reduction |
| **Escalation decision time** | 45–90 min (phone tag) | < 10 min (WebSocket) | 85% reduction |
| **Avg AI confidence at resolution** | N/A (baseline) | > 75% | New KPI |

*Baselines sourced from: 2026 Field Service Benchmark Report (Aquant), Heavy Vehicle Inspection KPI studies, industry analyst reports.*

---

## ROI Estimate

**Assumptions:**
- Fleet size: 200 diesel-powered units (construction/mining scenario)
- Average downtime cost: **$500/hour/unit** (industry benchmark: $448–$760/unit/day)
- Current average MTTR: **5 hours**
- Projected MTTR with AI assistance: **3 hours** (40% reduction)
- Current FTFR: **70%**; projected: **84%** (+14 pts)
- Current repeat visit cost: **$800/visit** (labor + travel + opportunity cost)
- Annual service events per unit: **12**
- Repeat visit rate: **30%** → target **16%** (14 pts improvement)

**Annual savings calculation:**

| Saving Category | Calculation | Annual Value |
|---|---|---|
| MTTR reduction (downtime avoided) | 200 units × 12 events × 2 hrs saved × $500/hr | **$2,400,000** |
| Repeat visit reduction | 200 units × 12 × 14% fewer repeats × $800/visit | **$268,800** |
| Supervisor phone-tag time | 50 supervisors × 2 hrs/week saved × 50 weeks × $75/hr | **$375,000** |
| **Total estimated annual savings** | | **≈ $3,044,000** |

**System cost estimate (per fleet, annually):**
- Infrastructure (cloud/local server): $12,000
- Software license (if commercialized): $48,000 (see Commercialization Plan)
- Training and onboarding: $8,000
- **Total cost: ~$68,000/year**

**ROI: ($3,044,000 − $68,000) / $68,000 ≈ 44× return in Year 1**

*Conservative estimate. Excludes: safety-incident avoidance, warranty claim reduction, technician retention improvements.*

---

## Stakeholder Value

| Stakeholder | Value Delivered |
|---|---|
| **Junior Field Technician** | Step-by-step AI guidance; reduced anxiety; safer decisions; faster resolution |
| **Site Supervisor** | Fewer urgent phone calls; one-click approvals; full audit trail; KPI visibility |
| **Fleet Manager / OEM** | MTTR reduction; lower downtime costs; regulatory compliance evidence |
| **Cummins / OEM Partner** | Data on field failure patterns; opportunity to improve service manuals; brand trust |
