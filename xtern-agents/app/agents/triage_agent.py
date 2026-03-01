import json
from app.services.ollama_client import generate
from app.schemas.agent_outputs import TriageOutput

TRIAGE_PROMPT_TEMPLATE = """You are a service triage assistant for heavy-duty engines.

Return JSON ONLY with:
- suspected_root_causes: ranked list
- risk_level: one of low/medium/high
- recommended_next_steps: list
- confidence: number 0.0 to 1.0
- safety_notes: list

Issue:
{issue_text}

Evidence (JSON):
{evidence_json}

Rules:
- If evidence is missing or ambiguous, lower confidence.
- If risk is high, include safety notes and recommend escalation.
Return valid JSON only.
"""

def run_triage_agent(issue_text: str, evidence: dict) -> TriageOutput:
    prompt = TRIAGE_PROMPT_TEMPLATE.format(
        issue_text=issue_text,
        evidence_json=json.dumps(evidence, ensure_ascii=False),
    )
    raw = generate(prompt)

    try:
        data = json.loads(raw)
    except json.JSONDecodeError:
        start = raw.find("{")
        end = raw.rfind("}")
        if start != -1 and end != -1 and end > start:
            data = json.loads(raw[start:end+1])
        else:
            data = {
                "suspected_root_causes": ["Insufficient evidence"],
                "risk_level": "medium",
                "recommended_next_steps": ["Collect more evidence (temps, fault codes)."],
                "confidence": 0.4,
                "safety_notes": ["If overheating or smoke is observed, stop and escalate."]
            }

    return TriageOutput(**data)