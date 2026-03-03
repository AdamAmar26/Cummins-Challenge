# Integration Guide & Service Level Agreement — CumminsTech AI

## Deployment Architecture

CumminsTech AI is designed for **on-premise or private-cloud deployment** via Docker Compose. No data ever leaves the customer's network boundary.

```
Customer Network
┌─────────────────────────────────────────────────────────────────┐
│                                                                 │
│  Field Devices (iOS/Android/Chrome)   Supervisor Workstations  │
│  [PWA via HTTPS]──────────────────────[PWA via HTTPS]          │
│          │                                       │              │
│          └───────────────────┬───────────────────┘              │
│                              │ HTTPS / WSS                      │
│                    ┌─────────▼──────────┐                       │
│                    │  FastAPI Backend   │                       │
│                    │  (Docker)          │                       │
│                    │  Port 8000         │                       │
│                    └────┬──────────┬────┘                       │
│                         │          │                            │
│              ┌──────────▼──┐  ┌────▼──────────┐                │
│              │  SQLite DB  │  │ Ollama Server  │               │
│              │  (volume)   │  │ (Docker/local) │               │
│              └─────────────┘  └────────────────┘                │
└─────────────────────────────────────────────────────────────────┘
```

---

## Deployment Options

### Option A: Docker Compose (Recommended for Most Customers)

**Requirements:**
- Linux server or Windows Server 2019+ with WSL2
- Docker Engine ≥ 24.0 + Docker Compose ≥ 2.20
- ≥ 16 GB RAM; ≥ 8 GB GPU VRAM (NVIDIA recommended for Ollama GPU acceleration)
- ≥ 50 GB SSD storage
- Network: Internal HTTPS load balancer or reverse proxy (nginx/Traefik) facing field devices

**Deployment steps:**
1. `git clone` repository to server
2. Copy `.env.example` → `.env`, set `SECRET_KEY`, `DB_PATH`, `OLLAMA_MODEL`
3. `docker compose up -d` — starts Ollama + FastAPI backend
4. `ollama pull mistral` — downloads ~4.1 GB model (one-time)
5. Configure reverse proxy with TLS certificate
6. Point field devices to `https://<server-hostname>/`

**Estimated setup time:** 4–8 hours for a DevOps-competent engineer.

### Option B: Kubernetes (Enterprise)

For customers with existing K8s infrastructure. Helm chart provided on request. Supports horizontal scaling of the FastAPI service (stateless); SQLite replaced with PostgreSQL for multi-instance deployments.

### Option C: Cloud VPC (Private Cloud)

Deploy entirely within customer's AWS VPC or Azure VNet. Ollama runs on GPU-enabled EC2/Azure VM. No data traverses public internet.

---

## Integration Points

### Cummins INSITE™ (Recommended Integration)

INSITE is the standard Cummins diagnostic software. Integration approach:
- INSITE exports fault code snapshots as JSON/CSV
- CumminsTech AI ingests these via the `/tickets` POST endpoint
- Round-trip: INSITE fault export → ticket creation → AI triage → result display in INSITE or CumminsTech UI

**Effort:** ~3 weeks (INSITE API access required; coordinated with Cummins Connected Solutions team).

### Enterprise Asset Management Systems

| System | Integration Method | Estimated Effort |
|---|---|---|
| SAP Plant Maintenance (PM) | REST API via CumminsTech `/tickets` endpoint; webhook on ticket status change | 4–6 weeks |
| IBM Maximo | REST adapter (Maximo Application Framework) | 3–5 weeks |
| Salesforce Field Service | Connected App OAuth + Flow automation | 2–4 weeks |
| Fleetio / UpKeep | Direct REST API integration | 1–2 weeks |

### SSO / Identity

Enterprise tier supports SAML 2.0 and OIDC (e.g., Okta, Azure AD, Google Workspace). Users authenticate via existing corporate IdP; no separate password management required.

---

## Pilot Program

### Scope
- **Duration:** 90 days
- **Users:** Up to 10 technicians + 2 supervisors
- **Tickets:** Unlimited AI assists
- **Support:** Dedicated Slack channel with CumminsTech engineers
- **Cost:** $0 (in exchange for telemetry and case study rights)

### Timeline

| Week | Milestone |
|---|---|
| 1–2 | Infrastructure setup, Docker deployment, user onboarding |
| 3–4 | Fault code database customization for customer's engine fleet |
| 5–8 | Active pilot; weekly check-ins; feedback iterations |
| 9–10 | Mid-pilot review; KPI measurement (MTTR, FTFR, escalation rate) |
| 11–12 | Final report; commercial proposal; case study co-authoring |

### Success Criteria

| KPI | Target |
|---|---|
| First-Time Fix Rate improvement | ≥ 10 percentage points |
| Mean Time to Repair reduction | ≥ 20% |
| Technician NPS | ≥ 40 |
| Supervisor escalation queue cleared | < 15 minutes average response time |
| System uptime during pilot | ≥ 99% |

---

## Service Level Agreement (Production)

### Uptime

| Tier | Uptime SLA | Measurement Window |
|---|---|---|
| Starter | 99.0% | Monthly |
| Professional | 99.5% | Monthly |
| Enterprise | 99.9% | Monthly |

*SLA applies to the CumminsTech AI application layer. Customer-managed infrastructure (Docker host, network) excluded.*

### Performance Targets

| Metric | Target | Notes |
|---|---|---|
| AI triage response time (p95) | < 30 seconds | Mistral 7B on GPU; CPU may be 60–90s |
| Escalation WebSocket notification | < 10 seconds after workflow completes | |
| Offline sync reconciliation | < 5 seconds for ≤ 50 queued mutations | |
| API response time (non-AI endpoints) | < 500 ms p99 | |

### Data Retention

| Data Type | Retention Period | Storage Location |
|---|---|---|
| Decision audit logs | 7 years (regulatory) | Customer-controlled SQLite / PostgreSQL |
| Service tickets | 5 years | Customer-controlled |
| WebSocket messages | Not persisted | In-memory only |
| LLM prompts/responses | Logged in decision_logs | 7 years |

*All data is stored within the customer's network boundary. CumminsTech AI never accesses customer data remotely.*

### Support Tiers

| Tier | Support Hours | Response Time (P1) | Channel |
|---|---|---|---|
| Starter | Business hours (M–F 9–5 ET) | 8 hours | Email |
| Professional | Extended (M–F 7–8 ET) | 4 hours | Email + Slack |
| Enterprise | 24/7 | 1 hour | Dedicated Slack + phone escalation |

**P1 definition:** System completely unavailable OR AI returning incorrect escalation decisions affecting safety-critical workflows.
