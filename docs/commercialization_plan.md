# Commercialization Plan — CumminsTech AI Field Service Intelligence

## Executive Summary

CumminsTech AI is an on-premises, multi-agent AI platform that dramatically accelerates diesel engine field service resolution. By embedding AI triage, evidence guidance, and human-in-the-loop escalation directly in the technician's workflow, the platform closes the performance gap between top-performing field service organizations and the median.

---

## Problem Statement

Heavy equipment unplanned downtime costs fleet operators **$1,500–$3,000/unit/day** in lost productivity (HMS 2025 report; $80B annual industry impact). Yet the median field service technician resolves issues correctly on the first visit only **52% of the time**, versus **86% for top performers** (Aquant 2025 Field Service Benchmark Report). The gap is knowledge, not effort: critical diagnostic context lives in manuals, expert technicians' heads, and ECM fault logs that field techs cannot access quickly.

---

## Solution & Differentiation

| Capability | CumminsTech AI | Generic AI Copilot |
|---|---|---|
| Offline-first mobile PWA | ✅ Full IndexedDB offline | ❌ Cloud-dependent |
| Cummins-specific fault codes | ✅ ISX/QSX fault database + RAG | ❌ Generic |
| On-premise LLM (Ollama) | ✅ No data leaves customer network | ❌ Cloud API dependency |
| Immutable audit trail | ✅ Per-decision log with supervisor sign-off | ❌ Absent |
| Human-in-the-loop escalation | ✅ Configurable confidence/risk thresholds | ❌ Absent |
| J1939 SPN/FMI awareness | ✅ Native fault code mapping | ❌ Absent |

---

## Target Market

### Primary Buyer: Fleet Service Directors at OEM Customers

Cummins engines power trucks and equipment assembled by OEMs who bear field service responsibility. Top prospects:

| Account Type | Example Organizations | Est. Fleet Size |
|---|---|---|
| Class 8 truck OEMs | PACCAR (Kenworth/Peterbilt), Daimler Truck (Freightliner), Navistar (International) | 50,000–200,000 active units/OEM |
| Construction/Mining OEMs | Caterpillar, Komatsu, John Deere | 20,000–80,000 units |
| Independent service networks | Cummins Care/Authorized Service Centers | 1,500+ locations globally |
| Government/Defense fleets | US Army LOGCAP, GSA Fleet | Classified, 10,000+ |

### Beachhead Segment: Mid-Size Regional Service Networks (100–500 technicians)

- **Why:** Decision cycle 3–6 months (vs. 18–36 months for Fortune 500); faster revenue; more willing to pilot.
- **Where to find them:** Cummins Care dealer network; attendees of TMC (Technology & Maintenance Council) annual conference; Conexpo-CON/AGG exhibitors.

---

## Go-to-Market Strategy

### Phase 1 — Cummins Internal Pilot (Months 1–6)

Partner with the **Cummins Connected Solutions** team and **Cummins Care** dealer network. Position as a productivity layer on top of INSITE™ diagnostic software. Cummins becomes the first reference customer and distribution channel.

- **Entry point:** Offer free pilot to 2–3 Cummins Care regional service centers in exchange for telemetry and case study rights.
- **Success metrics:** ≥20% MTTR reduction, ≥80% technician satisfaction NPS.

### Phase 2 — OEM Channel Partnerships (Months 6–18)

Sign channel agreements with PACCAR Parts and Daimler Truck FleetBoard. Embed as a white-label module in their dealer-facing service portals.

- **Revenue model:** Revenue share (20%) on per-tech-seat subscriptions sold through channel.
- **Technical requirement:** Single-tenant Docker deployment, LDAP/SSO integration, custom fault code database per OEM.

### Phase 3 — Direct Enterprise Sales (Months 18–36)

Build a 5-person direct sales team (inside sales + 2 field AEs + solutions engineer). Target top 50 Cummins-powered fleet operators by fleet size.

---

## Competitive Landscape

| Competitor | Pricing | Strengths | Weakness vs. CumminsTech AI |
|---|---|---|---|
| Salesforce Einstein for Field Service | ~$75/user/month | Huge ecosystem, CRM integration | Cloud-only, not Cummins-specific, no offline |
| Aquant Service Intelligence | Enterprise (est. $100–250k/year) | Strong predictive analytics | Expensive, no HITL governance, no on-prem LLM |
| ServiceMax (Salesforce) | ~$150/user/month | Mature FSM platform | Weak AI, no offline-first, generic |
| UpKeep AI | $45/user/month | Simple mobile-first CMMS | No multi-agent AI, no audit trail |
| Homegrown Python scripts | $0 license | Flexible | No UX, no governance, not scalable |

**Key moat:** On-premise LLM + offline-first PWA + Cummins fault-code domain knowledge = the only solution that works in remote mines and construction sites with zero connectivity and zero data sovereignty concerns.

---

## Financial Projections (3-Year Sketch)

| Year | Customers | Avg ARR/Customer | ARR |
|---|---|---|---|
| Year 1 | 5 pilot accounts (50–100 techs each) | $55,000 | $275,000 |
| Year 2 | 20 accounts (avg 150 techs) | $80,000 | $1,600,000 |
| Year 3 | 50 accounts (avg 200 techs) | $105,000 | $5,250,000 |

**Unit economics:**
- COGS: Infrastructure (Docker hosting/support) ~$8k/customer/year + 2 CS engineers.
- Gross margin target: **~75%** (Ollama runs locally = zero per-inference cloud cost; margin scales with volume).
- Customer acquisition cost (CAC): ~$15,000 direct / ~$5,000 via channel.
- LTV/CAC: ~14x at Year 3 pricing.

---

## ROI for Customers

Based on Aquant 2025 benchmarks and HMS 2025 downtime cost data:

| Metric | Baseline | With CumminsTech AI | Improvement |
|---|---|---|---|
| First-Time Fix Rate | 52% | ~72% (modeled) | +20 pts |
| Mean Time to Repair | 4.2 hours | ~2.6 hours | -38% |
| Unnecessary truck rolls | 14% of dispatches | ~7% | -50% |
| Downtime cost per incident | $1,750/day average | $1,075/day | -38% |

For a fleet with 50 annual field service incidents: **$33,750/year savings**. At $49/user/month for 20 techs ($11,760/year), **ROI = 187%** in Year 1.

---

## Key Risks & Mitigations

| Risk | Mitigation |
|---|---|
| Cummins competes with us | Structure as complementary layer on INSITE; pursue formal partnership before external sales |
| LLM accuracy insufficient for production | Conservative confidence thresholds; all high-risk actions require human sign-off; evaluation harness tracks accuracy |
| Small team, limited support capacity | Start with managed pilots; partner with Cummins Care for tier-1 support |
| Data privacy concerns | All inference on-premise; audit logs in customer-controlled SQLite; no PII leaves network |
