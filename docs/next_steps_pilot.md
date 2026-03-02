# Next Steps / Pilot Plan

**Project:** CumminsTech AI — Field Service Engineering Workflow
**Date:** 2025

---

## Recommended Pilot Scope

**Target:** Single OEM fleet operator running 50–100 Cummins-powered units
- Ideal sectors: construction, mining, agriculture (high remote-site exposure)
- Pilot duration: **3 months**
- Success criterion: ≥ 30% MTTR reduction and ≥ 80% tech satisfaction score

---

## Integration Tasks (Minimum Viable Pilot)

| Task | Description | Effort | Owner |
|---|---|---|---|
| **Real fault code feed** | Connect to Cummins INSITE API or fleet telematics for live DTC data | 3 weeks | Backend engineer |
| **SSO / Identity** | Replace name-based login with LDAP/Active Directory integration | 2 weeks | Backend engineer |
| **Mobile device management** | Deploy PWA via MDM (Intune/Jamf) to field tech devices | 1 week | IT/DevOps |
| **Ollama on-site deployment** | Deploy Ollama + Mistral on a local edge server or mini PC at depot | 1 week | DevOps |
| **Supervisor notification channel** | Add SMS/email fallback alongside WebSocket for supervisors off-screen | 2 weeks | Backend engineer |
| **Production DB** | Migrate from SQLite to PostgreSQL; enable SQLCipher at rest | 2 weeks | Backend engineer |
| **Data retention / GDPR** | Implement 7-year log retention policy; PII redaction pipeline | 2 weeks | Backend + legal |
| **Pilot training** | Train 5 techs + 2 supervisors on the workflow; run tabletop scenarios | 3 days | Process lead |
| **KPI instrumentation** | Connect existing FSM system (ServiceMax, SAP FSM, etc.) to pull baseline MTTR/FTFR | 3 weeks | Data engineer |

**Total estimated effort: 8–12 weeks with a 3-person engineering team**

---

## Who to Involve

| Role | Responsibility |
|---|---|
| OEM Service Director | Executive sponsor; KPI sign-off; approves pilot terms |
| Fleet IT Manager | MDM deployment; network access; data governance |
| Site Supervisor (2–3) | Test the supervisor approval workflow; provide UX feedback |
| Junior Field Technicians (5–10) | Primary users; submit real tickets through the system |
| Cummins Technical Support | Validate fault code mappings; provide access to service bulletin database |
| Legal / Compliance | Review data handling, PII policy, liability for AI-guided field actions |

---

## Pilot Success Metrics

| Metric | Baseline (pre-pilot) | Target (end of month 3) |
|---|---|---|
| MTTR | Measured from fleet FSM | ≥ 30% reduction |
| FTFR | Measured from FSM ticket re-opens | ≥ 80% in pilot cohort |
| Supervisor approval turnaround | Phone/radio baseline | < 10 minutes via app |
| Tech satisfaction (survey) | N/A | ≥ 4.0 / 5.0 |
| System uptime | N/A | ≥ 99.5% |
| Offline reconciliation success | N/A | ≥ 99% of queued mutations synced without conflict |

---

## Risks and Mitigations

| Risk | Likelihood | Mitigation |
|---|---|---|
| Field techs don't trust AI recommendations | Medium | Transparency: always show confidence %, escalate when < 80% |
| Connectivity worse than expected at remote sites | High | Offline-first design ensures no blocking; sync on reconnect |
| LLM gives wrong diagnosis | Medium | Confidence meter + mandatory human review for HIGH risk; safety notes |
| INSITE API access delayed | Medium | Use synthetic/CSV fault data as fallback during pilot |
| Supervisor adoption friction | Low | Single-screen approval UI; < 2 min to approve/deny |
