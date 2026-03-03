# Business Sketch

**Project:** CumminsTech AI — Field Service Engineering Workflow
**Date:** 2025 | **Assumptions stated throughout**

---

## Problem Statement

Junior field technicians servicing heavy-duty Cummins diesel engines in remote locations face:
- **Long diagnostic delays** — limited access to senior expertise; average MTTR 4–6 hours (Aquant 2025 Field Service Benchmark Report)
- **High escalation uncertainty** — knowing when to escalate vs. attempt a repair is unclear without experience
- **Costly repeat visits** — first-time fix rate averages 52% for typical technicians vs. 86% for top performers (Aquant 2025); 1 in 2 jobs requires a second truck roll for low-performers
- **Safety risk** — undertrained techs making autonomous decisions on HIGH-risk faults
- **Scale of industry pain** — heavy equipment unplanned downtime costs the global industry **$80 billion annually** (HMS 2025 Heavy Equipment Downtime Report)

---

## KPI Targets

| KPI | Industry Baseline | Our Target | Improvement |
|---|---|---|---|
| **MTTR** (Mean Time to Repair) | 4.2 hours (Aquant 2025 median) | 2.6 hours | −38% |
| **FTFR** (First-Time Fix Rate) | 52% median tech; 86% top performer | ≥ 72% | +20 pts vs. median |
| **Unnecessary truck rolls** | 14% of dispatches (Aquant 2025) | 7% | −50% |
| **Junior tech idle time** | ~35% of shift | ~15% | −57% |
| **Escalation decision time** | 45–90 min (phone tag) | < 10 min (WebSocket) | −85% |
| **Avg AI confidence at resolution** | N/A (baseline) | > 75% | New KPI |

*Primary source: Aquant 2025 Field Service Benchmark Report ("The State of Field Service 2025"). Secondary: HMS 2025 "Heavy Equipment Downtime Costs Hit $80 Billion."*

---

## ROI Estimate

**Assumptions:**
- Fleet size: 200 diesel-powered units (construction/mining scenario)
- Average downtime cost: **$200/hour/unit** (conservative estimate for construction/mining heavy equipment;
  HMS 2025 reports $125,000–$260,000/hour for full *operation* stoppage — we use a per-unit allocation of
  $200/hr representing the proportional value of one unit in a 200-unit fleet with ~2 active rigs/hr)
- Current average MTTR: **4.2 hours** (Aquant 2025 median)
- Projected MTTR with AI assistance: **2.6 hours** (−38%, matching Aquant's 39% AI-enabled improvement benchmark)
- Current FTFR: **65%** (realistic mix of skill levels); projected: **80%** (+15 pts)
- Current repeat visit cost: **$800/visit** (labor + travel + opportunity cost)
- Annual service events per unit: **12**
- Repeat visit rate: **35%** → target **20%** (15 pts improvement)

**Annual savings calculation:**

| Saving Category | Calculation | Annual Value |
|---|---|---|
| MTTR reduction (downtime avoided) | 200 units × 12 events × 1.6 hrs saved × $200/hr | **$768,000** |
| Repeat visit reduction | 200 units × 12 × 15% fewer repeats × $800/visit | **$288,000** |
| Supervisor phone-tag time | 50 supervisors × 2 hrs/week saved × 50 weeks × $75/hr | **$375,000** |
| **Total estimated annual savings** | | **≈ $1,431,000** |

**System cost estimate (per fleet, annually):**
- Infrastructure (local server / Docker host): $12,000
- Software license (Professional tier, 30 techs): $32,040 (see `pricing_economics.md`)
- Training and onboarding: $8,000
- **Total cost: ~$52,040/year**

**ROI: ($1,431,000 − $52,040) / $52,040 ≈ 26× return in Year 1**

*Conservative estimate. Excludes: safety-incident avoidance value, warranty claim reduction, technician retention improvements, and regulatory compliance savings.*

---

## Sensitivity Analysis

ROI varies with MTTR improvement magnitude. The table below shows annual savings from MTTR reduction alone (holding other variables constant):

| MTTR Reduction | Hours Saved/Event | Annual Downtime Savings | Total Savings (+ repeat + supervisor) | ROI |
|---|---|---|---|---|
| 20% (−0.84 hrs) | 0.84 hrs | $403,200 | $1,066,200 | ~19× |
| **30% (−1.26 hrs)** | **1.26 hrs** | **$604,800** | **$1,267,800** | **~23×** |
| **38% (−1.60 hrs)** | **1.60 hrs** | **$768,000** | **$1,431,000** | **~26×** |
| 50% (−2.10 hrs) | 2.10 hrs | $1,008,000 | $1,671,000 | ~31× |

*At the most conservative scenario (20% MTTR reduction), ROI is still ~19×, demonstrating robustness of the business case.*

---

## Stakeholder Value

| Stakeholder | Value Delivered |
|---|---|
| **Junior Field Technician** | Step-by-step AI guidance; reduced anxiety; safer decisions; faster resolution |
| **Site Supervisor** | Fewer urgent phone calls; one-click approvals; full audit trail; KPI visibility |
| **Fleet Manager / OEM** | MTTR reduction; lower downtime costs; regulatory compliance evidence |
| **Cummins / OEM Partner** | Data on field failure patterns; opportunity to improve service manuals; brand trust |

---

## Research Citations

1. **Aquant 2025 Field Service Benchmark Report** — "The State of Field Service 2025": 86% top-performer FTFR; 52% average FTFR; 14% unnecessary truck rolls; AI-enabled organizations achieve 39% faster repairs.
2. **HMS 2025 Heavy Equipment Report** — "Heavy Equipment Downtime Costs Hit $80 Billion in 2025": Industry-wide annual downtime cost; $125,000–$260,000/hour for full industrial operation stoppage.
3. **SAE J1939 Standard** — J1939 SPN/FMI fault code structure used in Cummins ISX ECM diagnostics.
