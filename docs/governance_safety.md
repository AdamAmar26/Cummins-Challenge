# Governance & Safety Brief

**Project:** CumminsTech AI — Field Service Engineering Workflow
**Version:** 1.0 | **Date:** 2025

---

## 1. Human-in-the-Loop (HITL) Rules

Every AI agent action that could materially affect safety, warranty, or repair cost requires a **named human approver** before execution. No automated action bypasses this gate.

| Trigger Condition | Required Action | Responsible Role |
|---|---|---|
| AI confidence < 80% | Escalate to supervisor; block field action | Site Supervisor |
| Risk level = HIGH | Escalate to supervisor; block field action | Site Supervisor |
| Recommended step contains safety-critical phrasing (restart engine under load, replace major component, disassemble) | Specific step flagged; supervisor approval required before tech executes that step | Site Supervisor |
| LLM unavailable / timeout | Auto-escalate everything; no AI decisions made unsupervised | Site Supervisor |
| Conflict detected on offline sync (server-newer) | Flag for manual review; do not silently overwrite | Site Supervisor |

**Fail-safe default:** When in doubt, escalate. The system errs toward human oversight rather than autonomous action.

**Approval response SLA:** Supervisors are expected to respond within 30 minutes during working hours. Tickets in `PENDING_APPROVAL` status for > 30 minutes generate a second WebSocket notification.

---

## 2. Audit Storage

Every agent action produces an immutable `DecisionLog` entry in the application database (SQLite or PostgreSQL, depending on configuration). The log schema captures:

```
id, timestamp, workflow_id, ticket_id, agent_name, agent_version,
input_json, output_json, confidence, escalation_required,
status, human_approver, notes
```

**Key properties:**
- Rows are **append-only** — no UPDATE or DELETE permitted on decision logs
- `timestamp` is server-side (`server_default=func.now()`), not client-supplied, preventing backdating
- `human_approver` field is populated only on supervisor action, providing a named accountability trail
- CSV export available at `GET /logs/export` for compliance reporting
- Recommended retention: **7 years** (aligned with heavy equipment warranty periods)

**ApprovalRecord** table provides a separate, dedicated audit trail of every human decision:

```
id, decision_log_id, ticket_id, supervisor_id, supervisor_name,
action (approved/denied/info_requested), notes, created_at
```

---

## 3. PII Policy

This prototype operates **exclusively on synthetic data**. The following controls are in place for future production deployment:

| Data Class | Current (Demo) | Production Plan |
|---|---|---|
| Technician names | Synthetic (e.g. "J. Martinez") | LDAP/SSO identity; stored as employee_id only |
| Vehicle IDs / VINs | Not present | Tokenized before storage |
| Location data | Generic descriptions | GPS coordinates stored as geohash, not raw coordinates |
| Fault code telemetry | Synthetic values | Sourced from Cummins INSITE via approved API; no PII |
| Customer data | None | Explicitly excluded from this workflow |

**No real customer, vehicle, or employee data is used in this demo.**

---

## 4. Security Posture

| Layer | Control |
|---|---|
| **In transit** | HTTPS/TLS required for all production deployments; WebSocket connections use WSS |
| **At rest** | SQLite encryption via SQLCipher (256-bit AES) planned for production; dev uses unencrypted local file |
| **Secrets** | All credentials via environment variables; no hardcoded secrets in code; `.env` excluded from git |
| **Model access** | Ollama runs locally; no data leaves the network boundary |
| **CORS** | Production deployment restricts `allow_origins` to known frontend domains |
| **Input validation** | All API inputs validated through Pydantic schemas; malformed inputs rejected with 422 |

---

## 5. Fail-Safe Rules

1. **LLM failure → escalate.** If Ollama is unreachable or returns unparseable output after 3 retries, the system escalates to supervisor with reason code `LLM_UNAVAILABLE`.
2. **No irreversible action without human approval.** Any action involving engine restart under load, component replacement, or system bypass requires explicit supervisor approval on the `ApprovalRecord`.
3. **Offline-first safety.** When the device is offline, no AI analysis is performed on-device. The ticket is queued for server analysis on reconnect, preventing unverified AI decisions from reaching the field tech.
4. **Confidence floor.** A confidence score below 0.3 results in an automatic HIGH escalation regardless of the `risk_level` field returned by the LLM.
