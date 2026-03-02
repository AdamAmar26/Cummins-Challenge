import json

from app.schemas.agent_outputs import EvidenceOutput
from app.services.ollama_client import OllamaError, generate

AGENT_VERSION = "v2"

EVIDENCE_PROMPT_TEMPLATE = """You are a field service evidence collection assistant for heavy-duty Cummins diesel engines.

SCENARIO
Issue reported: {issue_text}
Current evidence collected (JSON): {evidence_json}
Location context: {location_context}

CUMMINS ISX FAULT CODE REFERENCE (overheating/cooling):
- Code 144: ECT Sensor 1 Voltage High — check sensor wiring
- Code 145: ECT Sensor 1 Voltage Low — check sensor wiring
- Code 146: Engine Coolant Temp HIGH (Moderate Severity) — address promptly
- Code 151: Engine Coolant Temp HIGH (Critical) — STOP ENGINE NOW
- Code 195/196: Coolant Level Sensor Fault — verify actual coolant level visually
- Code 143: Oil Rifle Pressure Below Normal — HIGH RISK, stop engine

TASK
Guide the junior technician through systematic, safe evidence collection.
Do NOT suggest irreversible repairs (component replacement, disassembly).
Keep steps practical for a field technician with basic tools.

FEW-SHOT EXAMPLE
Issue: "Engine temperature alarm active, steam visible from hood"
Evidence: {{"coolant_temp_c": 108, "fault_codes": ["151"]}}
Response:
{{
  "missing_evidence": ["coolant_level_visual", "radiator_cap_condition", "hose_leak_inspection", "fan_belt_tension", "oil_color_check"],
  "steps": [
    "1. STOP ENGINE IMMEDIATELY — Code 151 is critical. Do not restart.",
    "2. Keep clear of engine bay — allow 30 minutes minimum cooldown before touching anything.",
    "3. With engine cold: open hood and visually inspect coolant reservoir level (Low/Normal/High).",
    "4. Inspect all visible coolant hoses for cracks, swelling, or wet spots.",
    "5. Check fan belt — press firmly with thumb, should deflect ~1.5 cm max.",
    "6. Check under engine for puddles of green/orange/pink fluid.",
    "7. Pull engine oil dipstick — record colour and note if milky/foamy (head gasket concern).",
    "8. Photograph all visible damage and record all fault codes from ECM panel."
  ],
  "stop_and_escalate_if": [
    "Active steam or smoke rising from engine bay with engine OFF",
    "Oil dipstick shows milky or foamy oil (possible head gasket failure)",
    "Temperature gauge re-enters red zone within 10 minutes of restarting",
    "Coolant loss repeats within 30 minutes of refill"
  ]
}}

Now produce a JSON response for the current issue and evidence above. Return ONLY valid JSON.
"""


def run_evidence_agent(
    issue_text: str,
    evidence: dict,
    location_context: str = "",
) -> EvidenceOutput:
    prompt = EVIDENCE_PROMPT_TEMPLATE.format(
        issue_text=issue_text,
        evidence_json=json.dumps(evidence, ensure_ascii=False),
        location_context=location_context or "Remote field site",
    )

    format_schema = EvidenceOutput.model_json_schema()

    for attempt in range(3):
        try:
            raw = generate(prompt, format_schema=format_schema)
            data = json.loads(raw)
            return EvidenceOutput(**data)
        except (json.JSONDecodeError, Exception):
            if attempt == 2:
                return EvidenceOutput(
                    missing_evidence=[
                        "engine_coolant_temp_reading",
                        "fault_codes_from_ecm",
                        "coolant_level_visual",
                        "oil_level_and_colour",
                        "visible_leak_inspection",
                    ],
                    steps=[
                        "1. Ensure engine is OFF and safe to approach.",
                        "2. Record all fault codes displayed on ECM panel.",
                        "3. After cooldown (30 min), check coolant level in reservoir.",
                        "4. Check engine oil level and note colour on dipstick.",
                        "5. Inspect all visible coolant hoses for leaks.",
                        "6. Take photographs of any visible damage.",
                    ],
                    stop_and_escalate_if=[
                        "Active smoke or steam from engine bay",
                        "Any sign of fire",
                        "Temperature gauge remains in red zone",
                        "Milky or foamy oil on dipstick",
                    ],
                )
