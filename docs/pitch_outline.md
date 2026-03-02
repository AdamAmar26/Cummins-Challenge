# 10-Minute Pitch Outline

**CumminsTech AI — Field Service Engineering Workflow**
**Team:** Xtern Cummins Challenge

---

## Slide 1 — Opening Hook (0:00–0:30)

> *"A junior tech is alone at a remote construction site in Virginia. The engine temperature alarm is screaming. He has patchy cell signal, no senior tech available, and a $500-per-hour downtime clock ticking. What does he do?"*

This is the problem we solve.

---

## Slide 2 — Problem (0:30–2:00)

**The gap between junior technicians and safe, fast resolution:**

- Heavy-duty diesel fleets suffer **4–6 hours MTTR** — most of that is diagnostic uncertainty
- **1 in 3 field service jobs** requires a second truck roll (FTFR ~70%)
- Junior techs either over-escalate (supervisor overload) or under-escalate (safety risk)
- Remote sites mean **zero real-time expert support**
- Current solutions: radio calls, PDFs, memory — none of it AI-assisted

**Stakes:** $500/hr downtime cost × 200-unit fleet × 12 events/year = **$1.2M/year in avoidable downtime**

---

## Slide 3 — User Story (2:00–4:00)

**"As a junior field tech at a remote site, I want AI to guide my troubleshooting step-by-step, tell me exactly what evidence to collect, and automatically notify my supervisor when a decision is above my authority — so I can resolve issues faster and safely."**

Walk through the **Golden Path demo:**
1. Tech opens mobile app, reports overheating with fault code 146, temp 105°C
2. AI Evidence Agent: "Check coolant level, inspect hoses, check radiator fins"
3. AI Triage Agent: "Suspected coolant leak — HIGH risk — 68% confidence"
4. Escalation Agent (rule-based): LOW_CONFIDENCE + HIGH_RISK → escalate
5. Supervisor gets WebSocket notification instantly — reviews and approves in < 2 min
6. Tech's screen updates in real-time with approval and supervisor notes
7. **Show offline:** disconnect WiFi → create another ticket → reconnect → watch sync queue flush

---

## Slide 4 — Technical Approach (4:00–6:30)

**Show the architecture diagram** (from technical_design.md)

Key points:
- **Multi-agent orchestration:** Evidence → Triage → Escalation running sequentially on every ticket
- **Open-source LLM:** Mistral 7B via Ollama — Apache 2.0 licensed, runs locally, zero data leaves the network
- **Structured output:** Ollama `format` parameter with Pydantic JSON schemas → reliable, parseable agent responses
- **Escalation is rule-based** (not LLM) — deterministic, auditable, impossible to "reason away"
- **Offline-first:** Dexie.js IndexedDB + Workbox service worker; mutations queued and replayed on reconnect
- **Persistent audit trail:** Every agent action logged to SQLite with timestamp, confidence, inputs, outputs
- **WebSocket real-time:** Supervisor sees escalation instantly; field tech sees approval instantly

**Show a decision log entry** — point to the `examples/decision_logs.json` structure

---

## Slide 5 — Demo Checkpoint (6:30–7:30)

Live or recorded demo of the golden path. Point out:
- The confidence meter dropping below 80% and triggering escalation
- The supervisor dashboard receiving the WebSocket push notification
- The escalation queue card showing triage detail, root causes, safety notes
- The one-click approve flow with notes
- The offline indicator + sync queue replaying

---

## Slide 6 — Business Impact (7:30–9:00)

| KPI | Baseline | Target | Improvement |
|---|---|---|---|
| MTTR | 5 hours | 3 hours | −40% |
| FTFR | 70% | 84% | +14 pts |
| Escalation decision time | 45 min | < 10 min | −85% |
| Unnecessary truck rolls | 20% | 8% | −60% |

**ROI for a 200-unit fleet:**
- Downtime savings: $2.4M/year
- Repeat visit savings: $270K/year
- Supervisor time savings: $375K/year
- **≈ $3M/year savings on ~$68K/year system cost → 44× ROI**

---

## Slide 7 — Limitations & Assumptions (9:00–9:30)

Be honest — judges respect this:
- Synthetic data only — real-world accuracy requires training data from actual service records
- Single LLM (Mistral 7B) — may need fine-tuning on Cummins-specific technical language
- SQLite for demo — production needs PostgreSQL with SQLCipher encryption
- No on-device LLM — techs offline get queued sync, not real-time AI guidance
- Fault code coverage: ISX series only in this prototype

---

## Slide 8 — Closing (9:30–10:00)

> *"Junior techs get a safety net. Supervisors get one-click oversight. Fleet managers get 44× ROI. Every decision is audited. Nobody makes an irreversible call alone.*
>
> *We built this in 2 weeks with open-source tools and synthetic data. Imagine what a 3-month pilot with a real fleet would look like."*

**Deliverables submitted:**
- ✅ Runnable demo + repo + README
- ✅ Technical design doc (2–3 pages)
- ✅ Governance & safety brief (1 page)
- ✅ Business sketch (1 page)
- ✅ Next steps / pilot (1 page)
- ✅ Decision log examples
- ✅ Model license: Mistral 7B — Apache 2.0
- ✅ Synthetic data provenance declared
