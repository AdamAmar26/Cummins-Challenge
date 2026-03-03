# Pricing & Unit Economics — CumminsTech AI

## Pricing Model: Per-User SaaS Subscription

Field service SaaS pricing benchmarks range from **$29–125/user/month** (FieldCommerce 2025; Salesforce Field Service; ServQuik). CumminsTech AI is priced in the mid-market, reflecting:

- Superior AI capability vs. low-end CMMS tools
- On-premise deployment (no cloud inference cost passed to customer)
- Domain-specific value (Cummins fault code intelligence)

---

## Tiers

| Tier | Price | Users | AI Assists/Month | Features |
|---|---|---|---|---|
| **Starter** | $49/user/month | Up to 10 techs | 100 | Mobile PWA, AI triage, escalation queue, audit log |
| **Professional** | $89/user/month | Up to 50 techs | 500 | Everything in Starter + KPI dashboard, supervisor roles, offline sync, WebSocket alerts |
| **Enterprise** | Custom (est. $120–150/user/month) | Unlimited | Unlimited | Everything in Professional + on-premise Ollama, SSO/LDAP, custom fault code DB, dedicated SLA, annual business review |

> **AI Assists** = one complete workflow run (Evidence + Triage + Escalation). Reanalysis of the same ticket counts as a new assist.

---

## Annual Contract Values (ACV) by Customer Size

| Customer Type | Techs | Tier | Monthly | ACV |
|---|---|---|---|---|
| Small regional shop | 8 | Starter | $392 | $4,704 |
| Mid-size service network | 30 | Professional | $2,670 | $32,040 |
| Large OEM dealer group | 150 | Professional | $13,350 | $160,200 |
| Enterprise OEM fleet | 500+ | Enterprise | ~$65,000 | ~$780,000 |

---

## Cost Structure (On-Premise Model)

The on-premise Ollama deployment is a structural cost advantage:

| Cost Driver | Cloud LLM Competitor | CumminsTech AI |
|---|---|---|
| LLM inference | $0.002–0.01/token (API call) | **$0** (runs on customer hardware) |
| Data egress | $0.01–0.09/GB | **$0** (data stays on-prem) |
| Compliance overhead | SOC 2 audit for cloud data | Customer owns their data |

**Hardware requirement for customer:** Any GPU with ≥8GB VRAM (e.g., NVIDIA RTX 3080, ~$400) runs Mistral 7B at full speed. Most enterprise service shops already have capable workstations.

---

## Gross Margin Analysis

| Revenue Component | % of Revenue | Notes |
|---|---|---|
| Software subscription | 100% | No variable LLM cost |
| COGS: Engineering support | ~12% | Amortized over customer base |
| COGS: Customer success | ~8% | 1 CS engineer per 20 customers |
| COGS: Infrastructure | ~2% | Minimal; customers self-host |
| **Gross Margin** | **~78%** | Scales with ARR |

---

## Expansion Revenue

- **Fault Code Database Add-ons:** Additional engine families (ISB, ISL, QSX) → $10/user/month add-on.
- **Analytics Module:** Fleet-level MTTR/FTFR trending, predictive maintenance signals → $15/user/month add-on.
- **Professional Services:** Custom integration (INSITE, SAP PM, IBM Maximo) → $15,000–60,000 one-time.

---

## Discounting Policy

- **Annual prepay discount:** 15% off monthly rate.
- **Multi-year discount:** 20% off for 2-year, 25% off for 3-year.
- **Pilot pricing:** Free for first 90 days (up to 10 users) in exchange for case study participation and telemetry data rights.

---

## Unit Economics Summary

| Metric | Target |
|---|---|
| Average Contract Value (ACV) | $45,000 |
| Customer Acquisition Cost (CAC) | $12,000 (direct) / $4,000 (channel) |
| Gross Margin | ~78% |
| Net Revenue Retention | ≥120% (expansion via add-ons) |
| LTV (3-year) | ~$135,000 |
| LTV/CAC | ~11x (direct) |
| Payback Period | ~6 months |
