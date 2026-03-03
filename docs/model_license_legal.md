# Model Licenses & Legal Considerations — CumminsTech AI

## AI Model Inventory

### Primary Model: Mistral 7B v0.3

| Attribute | Details |
|---|---|
| Provider | Mistral AI (mistral.ai) |
| License | **Apache License 2.0** |
| Commercial use | ✅ Permitted without restriction |
| Modification | ✅ Permitted |
| Distribution | ✅ Permitted (with attribution) |
| Patent grant | ✅ Explicit grant included |
| Fine-tuning | ✅ Permitted |
| Attribution requirement | Include Apache 2.0 notice in distribution |
| Source | https://huggingface.co/mistralai/Mistral-7B-v0.3 |

**Usage in this project:** Mistral 7B is the primary triage and evidence analysis model, served via Ollama. It receives structured prompts and returns JSON-constrained outputs using Ollama's `format` parameter with Pydantic schemas.

**No modifications** to model weights have been made. The model is used as-is via the Ollama inference server.

---

### Fallback Model: Llama 3.2 3B (Lightweight)

| Attribute | Details |
|---|---|
| Provider | Meta AI |
| License | **Meta Llama 3.2 Community License** |
| Commercial use | ✅ Permitted for companies with < 700 million monthly active users |
| Modification | ✅ Permitted |
| Distribution | ✅ Permitted (with Meta attribution notice) |
| Patent grant | Limited (see §5 of license) |
| Attribution requirement | "Built with Llama" notice required in product |
| Source | https://huggingface.co/meta-llama/Llama-3.2-3B-Instruct |

**Usage in this project:** Llama 3.2 3B is configured as a fallback model for resource-constrained environments (CPU-only, < 8 GB VRAM). Activated via environment variable `OLLAMA_MODEL=llama3.2:3b`.

**Compliance note:** The Meta Community License applies per-customer. Any customer deploying the Llama fallback must independently accept Meta's license terms (available at llama.meta.com/llama-downloads). CumminsTech AI does not redistribute model weights — customers pull models directly from Ollama Hub.

---

## Data Provenance & Governance

### Training Data

Neither Mistral 7B nor Llama 3.2 3B were trained by this project. Weights are used as pre-trained foundation models.

**No custom fine-tuning has been performed.** All customization is achieved through prompt engineering (few-shot examples, structured output schemas, domain-specific fault code references).

### Synthetic Demo Data

All tickets in `dataset/synthetic_tickets.json` are **procedurally generated** by `dataset/generate_synthetic.py`. They contain:
- Randomly assigned fictional technician/location names
- Fault codes from the Cummins ISX public documentation (SAE J1939 standard, publicly available)
- No real customer data, PII, or proprietary Cummins diagnostic records

**Data lineage:** Synthetic data generator → JSON file → agent evaluation harness. No production data used.

### Production Deployment Data Policy

When deployed in production:

1. **Data never leaves customer network.** Ollama inference runs entirely within the customer's Docker environment. No API calls to external LLM providers.

2. **No telemetry.** CumminsTech AI does not collect or transmit usage data, prompts, ticket content, or model outputs to any external service by default.

3. **Audit logs are customer-owned.** All `decision_logs` records are stored in the customer's SQLite/PostgreSQL database. CumminsTech AI engineers cannot access them without explicit customer permission.

4. **PII handling.** Service tickets may contain technician names and location data. These are stored only in the customer's database and are never included in LLM prompts (ticket content is included; assigned_tech field is excluded from prompt context).

---

## Intellectual Property

### Third-Party Open-Source Components

| Component | License | Commercial Use |
|---|---|---|
| FastAPI | MIT | ✅ |
| SQLAlchemy | MIT | ✅ |
| Pydantic | MIT | ✅ |
| Uvicorn | BSD | ✅ |
| React | MIT | ✅ |
| Vite | MIT | ✅ |
| Tailwind CSS | MIT | ✅ |
| Dexie.js | Apache 2.0 | ✅ |
| Workbox (via vite-plugin-pwa) | MIT | ✅ |
| Axios | MIT | ✅ |
| Lucide React | ISC | ✅ |
| Ollama | MIT | ✅ |

All dependencies are permissively licensed. No GPL-licensed components are used.

---

## Liability Disclaimer

> CumminsTech AI is a **decision support tool**, not an autonomous control system.
>
> - All safety-critical repair actions require explicit approval by a named, authenticated human supervisor before execution.
> - The system shall not be used as the sole basis for any action that could result in equipment damage, personal injury, or loss of life.
> - AI-generated triage assessments are advisory. Technicians and supervisors retain full professional responsibility for repair decisions.
> - CumminsTech AI makes no warranty of accuracy for LLM-generated outputs. Confidence scores are model-estimated probabilities, not guaranteed accuracy rates.

This disclaimer shall be reproduced in all customer contracts, pilot agreements, and end-user license agreements.

---

## Regulatory Considerations

### Occupational Safety (OSHA / ISO 45001)

The Human-in-the-Loop escalation mechanism aligns with OSHA 1926.417 (lockout/tagout) requirements by requiring supervisor sign-off before any energy-isolation or major disassembly steps. Audit logs provide documentary evidence of compliance.

### GDPR / CCPA

For EU or California deployments:
- Technician names in the system constitute personal data under GDPR Art. 4(1) / CCPA §1798.140.
- Customer is the **data controller**; CumminsTech AI is the **data processor**.
- A Data Processing Agreement (DPA) shall be executed before production deployment in EU jurisdictions.
- Right to erasure: technician records can be anonymized via the admin API (planned feature, v3 roadmap).

### Export Control (EAR)

Mistral 7B and Llama 3.2 3B are classified as publicly available research models. No EAR99 export license is required for deployment in non-embargoed countries. Verify customer country before deployment.
