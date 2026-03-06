import json
import logging

from app.schemas.agent_outputs import TriageOutput
from app.services.ollama_client import OllamaError, generate

logger = logging.getLogger(__name__)


class LLMUnavailableError(RuntimeError):
    """Raised when all LLM retries fail due to Ollama being unreachable."""

AGENT_VERSION = "v2"

TRIAGE_PROMPT_TEMPLATE = """You are a senior service triage specialist for heavy-duty Cummins diesel engines.
Analyze the issue and evidence to produce a structured triage assessment.

ISSUE: {issue_text}
LOCATION: {location_context}
EVIDENCE (JSON): {evidence_json}

{knowledge_context}

CUMMINS ISX FAULT CODE REFERENCE (fallback if not in knowledge context):
- 111: ECM Critical Internal Failure → HIGH RISK, escalate immediately
- 115: Engine Speed/Position Sensor Signal Loss → HIGH RISK
- 125: Intake Manifold Pressure Below Normal → MEDIUM RISK
- 143: Oil Rifle Pressure Below Normal → HIGH RISK (engine damage imminent)
- 144/145: ECT Sensor Circuit Fault → check wiring before interpreting temp
- 146: Engine Coolant Temperature HIGH (Moderate) → MEDIUM RISK, address promptly
- 151: Engine Coolant Temperature HIGH (Critical) → HIGH RISK, stop engine NOW
- 153/154: Intake Manifold Temp Sensor Fault → check air filter / intercooler
- 195/196: Coolant Level Sensor Fault → verify actual coolant level visually
- 212/213: Engine Oil Temp Sensor → HIGH RISK if oil_temp > 130°C

RISK LEVEL RULES (apply ALL that match, take the highest):
- Any fault code 111, 115, 143, 151, 212 present → HIGH
- coolant_temp_c > 104 → HIGH
- oil_temp_c > 130 → HIGH
- Multiple unknown evidence fields → lower confidence by 0.15 per unknown
- Single moderate code (146, 195) → MEDIUM
- Sensor wiring fault only → LOW/MEDIUM depending on symptoms

CONFIDENCE CALIBRATION (CRITICAL):
- Confidence MUST be evidence-driven, not a default value.
- Use a wide range (0.20 to 0.95) and avoid repeating the same score across different cases.
- HIGH confidence (0.80-0.95): multiple independent signals agree (fault codes + measured values + consistent symptoms).
- MEDIUM confidence (0.55-0.79): partial evidence or plausible alternatives remain.
- LOW confidence (0.20-0.54): sparse, contradictory, or sensor-only/ambiguous evidence.
- If only vague issue text is provided with little measurable evidence, keep confidence <= 0.50.
- If evidence conflicts (for example, severe codes but normal measurements), reduce confidence.
- Return confidence with up to 2 decimal places.

SAFETY RULES:
- NEVER recommend engine restart under load without supervisor approval
- NEVER recommend replacing major components without escalation
- Always include burn/crush/fire safety notes for high-risk situations

FEW-SHOT EXAMPLE
Issue: "Overheating alarm on construction site, engine shutting down"
Evidence: {{"coolant_temp_c": 106, "fault_codes": ["146", "195"], "coolant_level": "low", "oil_level": "normal"}}
Response:
{{
  "suspected_root_causes": [
    "External coolant leak (hose joint, water pump seal, or radiator crack)",
    "Radiator blockage from construction site debris",
    "Thermostat stuck in closed position"
  ],
  "risk_level": "high",
  "recommended_next_steps": [
    "Stop engine and allow 30-minute cooldown before any inspection",
    "Visually inspect all coolant hoses and connections for drips or cracks",
    "Check radiator fins for mud or debris blockage",
    "Top up coolant with approved Fleetguard premix if coolant level confirmed low",
    "Monitor temperature for 15 minutes at idle before resuming work"
  ],
  "confidence": 0.72,
  "safety_notes": [
    "Never remove radiator cap on hot engine — steam burn risk",
    "Coolant temp > 104°C can cause cylinder head warping if engine continues running",
    "If coolant loss recurs within 1 hour of refill, cease operation immediately and contact supervisor"
  ]
}}

FEW-SHOT EXAMPLE (LOW CONFIDENCE CASE)
Issue: "Engine feels weak but no dashboard warning"
Evidence: {{"technician_notes": "power drop on incline"}}
Response:
{{
  "suspected_root_causes": [
    "Insufficient evidence to isolate subsystem fault",
    "Possible fuel delivery restriction",
    "Possible turbo/airflow issue"
  ],
  "risk_level": "medium",
  "recommended_next_steps": [
    "Capture ECM fault codes and freeze-frame data",
    "Record boost pressure and intake restriction readings",
    "Inspect fuel filter condition before further operation"
  ],
  "confidence": 0.41,
  "safety_notes": [
    "Avoid heavy-load operation until additional evidence is collected"
  ]
}}

Respond with ONLY valid JSON matching the schema. No text outside the JSON object.
"""


def run_triage_agent(
    issue_text: str,
    evidence: dict,
    location_context: str = "",
    knowledge_context: str = "",
) -> TriageOutput:
    prompt = TRIAGE_PROMPT_TEMPLATE.format(
        issue_text=issue_text,
        evidence_json=json.dumps(evidence, ensure_ascii=False),
        location_context=location_context or "Remote field site",
        knowledge_context=knowledge_context or "FAULT CODE KNOWLEDGE BASE: No codes retrieved (no fault codes in evidence).",
    )

    format_schema = TriageOutput.model_json_schema()

    for attempt in range(3):
        try:
            raw = generate(prompt, format_schema=format_schema)
            data = json.loads(raw)

            # Normalize risk_level
            rl = str(data.get("risk_level", "medium")).lower()
            if rl not in ("low", "medium", "high"):
                rl = "medium"
            data["risk_level"] = rl

            # Clamp confidence, then apply Platt scaling calibration
            try:
                conf = float(data.get("confidence", 0.4))
            except (TypeError, ValueError):
                conf = 0.4
            conf = max(0.0, min(1.0, conf))
            try:
                from calibration.calibrate import get_calibrator
                conf = get_calibrator().calibrate(conf)
            except Exception:
                pass
            data["confidence"] = conf

            return TriageOutput(**data)
        except OllamaError:
            if attempt == 2:
                # All retries exhausted with Ollama unreachable — signal LLM_UNAVAILABLE
                raise LLMUnavailableError("Ollama unreachable after 3 attempts")
        except Exception:
            if attempt == 2:
                return TriageOutput(
                    suspected_root_causes=[
                        "Insufficient evidence for confident diagnosis — collect more data"
                    ],
                    risk_level="medium",
                    recommended_next_steps=[
                        "Collect additional evidence: fault codes, temperature readings, visual inspection.",
                        "If situation feels unsafe, stop operation and contact supervisor immediately.",
                    ],
                    confidence=0.30,
                    safety_notes=[
                        "When in doubt, escalate. Do not proceed with major actions without supervisor approval."
                    ],
                )
