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

> *"Junior techs get a safety net. Supervisors get one-click oversight. Fleet managers get 26× ROI. Every decision is audited. Nobody makes an irreversible call alone.*
>
> *We built this in 2 weeks with open-source tools and synthetic data. Imagine what a 3-month pilot with a real fleet would look like."*

**Deliverables submitted:**
- ✅ Runnable demo + repo + README
- ✅ Technical design doc (2–3 pages)
- ✅ Governance & safety brief (1 page)
- ✅ Business sketch with sensitivity analysis (1 page)
- ✅ Next steps / pilot (1 page)
- ✅ Decision log examples (3 complete flows)
- ✅ Model license: Mistral 7B — Apache 2.0
- ✅ Synthetic data provenance declared
- ✅ Commercialization materials (4 documents, +10 bonus points)

---

## Anticipated Judge Q&A

**Q: "How do you handle prompt injection attacks?"**
> A: All inputs pass through Pydantic validation before reaching the LLM. The agent prompts use structured output (JSON schema enforcement via Ollama's `format` parameter), which dramatically constrains the model's response space. We don't execute any code from LLM outputs — it's pure structured data. For production, we'd add input sanitization for known injection patterns (e.g., "ignore previous instructions").

**Q: "What happens when the LLM is completely wrong?"**
> A: Three safeguards: (1) The Escalation Agent is purely rule-based — no LLM — and uses deterministic thresholds. Low confidence always triggers human review. (2) Every safety-critical action requires named supervisor sign-off before execution. (3) The full audit trail means every wrong decision is discoverable and correctable. The system is designed so that a wrong AI decision results in a human review, not an irreversible action.

**Q: "Why not use a cloud LLM like GPT-4?"**
> A: Three reasons: (1) Data sovereignty — heavy equipment operators at mining sites and government fleets cannot send diagnostic data to external APIs. (2) Offline operation — field sites often have no internet connectivity. (3) Cost — at $0.01/1K tokens with 200 service events/day, cloud costs would be $15,000+/year vs. $0 with local Ollama. Mistral 7B is sufficient for structured diagnostic triage tasks.

**Q: "How does this scale beyond SQLite?"**
> A: SQLite is appropriate for single-tenant deployment with <1,000 tickets/month. For multi-tenant or high-volume deployments, we'd swap SQLAlchemy's database URL to PostgreSQL (one config change). The data model is already designed for it. SQLCipher adds encryption at rest. We'd also add Redis for session management and background task queues (Celery/ARQ) for async workflow processing.

**Q: "What's your training data strategy for production?"**
> A: Today, zero fine-tuning — pure prompt engineering with Cummins ISX fault codes and few-shot examples. The path to fine-tuning: (1) Collect anonymized human-approved resolution paths from pilot customers (already logged in decision_logs), (2) Use those as supervised fine-tuning (SFT) examples with the Unsloth library on the same Mistral 7B base, (3) Run the evaluation harness (`eval/evaluate_agents.py`) against synthetic tickets to validate improvement before deploying. Our evaluation script already measures accuracy/F1 per risk level.

**Q: "How do you prevent the AI from recommending wrong or dangerous actions?"**
> A: Five-layer defense: (1) KnowledgeAgent provides deterministic fault code context from a curated database — no hallucination possible for known codes. (2) TriageAgent uses structured output schema — can only emit valid JSON fields. (3) EscalationAgent is 100% rule-based — no LLM. (4) Every high-risk or low-confidence decision requires named supervisor approval. (5) The governance doc defines a CONFIDENCE_FLOOR (0.30) — below this, automatic escalation regardless of risk_level.

**Q: "What makes this different from just prompting ChatGPT?"**
> A: Architecture. A single ChatGPT prompt for 'diagnose this engine fault' would: (a) require internet, (b) give unstructured text, (c) leave no audit trail, (d) apply no escalation rules, (e) not work offline. We have 4 specialized agents with defined roles, a deterministic orchestration layer, structured output schemas, an immutable audit trail, and a human-in-the-loop escalation mechanism. It's a system, not a chat session.
