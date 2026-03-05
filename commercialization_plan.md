# CumminsTech AI Field Service Intelligence – Commercialization Plan

**PAGE 1**

## Executive Summary

CumminsTech AI is an intelligent field service platform engineered for Cummins-powered equipment operators. By combining on-premise AI triage, evidence-based diagnostics, and human-in-the-loop escalation workflows, the platform reduces unplanned downtime costs and accelerates first-time fix rates for diesel engine service events.

**Problem:** Heavy equipment unplanned downtime costs fleet operators $1,500–$3,000/unit/day in lost productivity. The median field service technician resolution time is 4.2 hours with only a 52% first-contact fix rate.

**Solution:** CumminsTech AI delivers:
- **Offline-first PWA** with full mobile functionality in remote locations (mines, construction sites)
- **Cummins ISX/QSX fault database** with native J1939 SPN/FMI code mapping
- **On-premise Ollama LLM** — zero cloud dependency, zero data egress
- **Immutable audit trail** with supervisor sign-off for compliance
- **Configurable confidence thresholds** for human-in-the-loop escalation

---

## Target OEM Buyers

| OEM Channel | Primary Accounts | Fleet Scale | Decision Cycle |
|---|---|---|---|
| **Class 8 Truck OEMs** | PACCAR (Kenworth/Peterbilt), Daimler Truck (Freightliner), Navistar (International) | 50,000–200,000 active units | 12–18 months |
| **Construction/Mining OEMs** | Caterpillar, Komatsu, John Deere | 20,000–80,000 units | 9–15 months |
| **Independent Service Networks** | Cummins Care Authorized Service Centers | 1,500+ locations globally | 3–6 months (faster adoption) |

**Beachhead:** Mid-size regional service networks (100–500 technicians). Faster decision cycles, willingness to pilot, and direct access via Cummins Care dealer network and TMC (Technology & Maintenance Council) conferences.

---

## Value Proposition vs. Competitive Set

| Capability | CumminsTech AI | Salesforce Einstein FSM | Aquant Intelligence | UpKeep AI | Homegrown Scripts |
|---|---|---|---|---|---|
| Offline-first mobile | ✅ Full IndexedDB sync | ❌ Cloud-dependent | ❌ Cloud-dependent | ❌ Cloud-dependent | ❌ N/A |
| Cummins fault code database | ✅ ISX/QSX + J1939 native | ❌ Generic | ⚠️ Limited | ❌ Generic | ⚠️ Limited |
| On-premise LLM | ✅ Ollama (zero egress) | ❌ Salesforce cloud API | ❌ Cloud-hosted | ❌ Cloud-dependent | ⚠️ Possible |
| Multi-agent AI triage | ✅ Yes | ❌ Single-agent | ⚠️ Predictive only | ❌ No | ❌ No |
| Immutable audit trail | ✅ Per-decision logging | ❌ Limited audit | ⚠️ Basic logging | ❌ No | ❌ No |
| Pricing (per technician/month) | **$49** | ~$75 | $100–250k/year (enterprise) | $45 | $0 |

**Key Differentiator:** Only solution combining offline-first capability + Cummins domain expertise + on-premise LLM + governance audit trail. Works in zero-connectivity environments (remote mines, construction sites) where competitors fail.

---

**PAGE 2**

## Go-to-Market Strategy

### Phase 1: Cummins Internal Validation (Months 1–6)
- **Partner:** Cummins Connected Solutions + Cummins Care regional service centers
- **Approach:** Free pilot with 2–3 service center locations in exchange for telemetry and case study rights
- **Success Metrics:** ≥20% MTTR reduction, ≥80% NPS technician satisfaction
- **Outcome:** Proof of concept + reference customer for OEM outreach

### Phase 2: OEM Channel Partnerships (Months 6–18)
- **Partners:** PACCAR Parts, Daimler Truck FleetBoard, Navistar DFS
- **Deployment:** White-label module embedded in dealer-facing service portals (single-tenant Docker, LDAP/SSO integration, custom fault code DB per OEM)
- **Revenue Model:** Revenue share (20%) on per-tech-seat subscriptions sold through channel
- **Target:** 8–12 OEM partnerships signed by end of Phase 2

### Phase 3: Direct Enterprise Sales (Months 18–36)
- **Team:** 5-person direct sales (1 inside sales, 2 field AEs, 1 solutions engineer)
- **Targets:** Top 50 Cummins-powered independent fleet operators by fleet size
- **Motion:** Solution engineer-led discovery, 90-day POCs, $11,760/year per 20-technician team

---

## Financial Projections

| Year | Customers | Avg ARR/Customer | Total ARR | Gross Margin |
|---|---|---|---|---|
| Year 1 | 5 pilot accounts | $55,000 | $275,000 | ~70% |
| Year 2 | 20 accounts | $80,000 | $1,600,000 | ~72% |
| Year 3 | 50 accounts | $105,000 | $5,250,000 | ~75% |

**Unit Economics:** COGS (Docker infrastructure + 2 CS engineers) ~$8k/customer/year. Gross margin scales with volume (Ollama = zero per-inference cost). CAC ~$15k direct / ~$5k via channel. LTV/CAC = 14x at Year 3 pricing.

**Customer ROI:** For a 50-incident/year fleet: First-time fix improvement (+20%), MTTR reduction (-38%), and unnecessary truck rolls eliminated (-50%) = **$33,750/year savings**. At $11,760/year cost for 20 techs, **Year 1 ROI = 187%**.

---

## Key Risks & Mitigation

| Risk | Mitigation |
|---|---|
| Cummins competes internally | Position as complementary layer on INSITE™; lock in formal partnership before external OEM sales |
| LLM accuracy insufficient in production | Conservative confidence thresholds; high-risk actions require human sign-off; continuous evaluation harness |
| Limited support capacity with small team | Managed pilot approach; partner with Cummins Care for tier-1 support scaling |
| Data privacy / regulatory compliance | All inference on-premise; audit logs in customer-controlled SQLite; zero PII egress; SOC 2 roadmap |

---

## Sources & Data References
- HMS 2025 Heavy Equipment Fleet Downtime Report ($80B annual industry impact)
- Aquant 2025 Field Service Benchmarks (first-time fix rates, MTTR baselines)
- J1939 SAE Standards for diesel engine fault codes (ISX/QSX engine families)
- TMC (Technology & Maintenance Council) Conference attendee data
