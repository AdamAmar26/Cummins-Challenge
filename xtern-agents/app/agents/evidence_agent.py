import json
from app.services.ollama_client import generate
from app.schemas.agent_outputs import EvidenceOutput

EVIDENCE_PROMPT_TEMPLATE = """You are a field service evidence collection assistant for heavy-duty engines.

Given a ticket issue and current evidence, return JSON ONLY with:
- missing_evidence: list of evidence items to collect next
- steps: short step-by-step instructions for a junior technician
- stop_and_escalate_if: conditions that require stopping and escalating immediately

Issue:
{issue_text}

Current evidence (JSON):
{evidence_json}

Constraints:
- Be safety-conscious
- Do not suggest irreversible repairs
- Keep steps practical and concise
Return valid JSON only.
"""

def run_evidence_agent(issue_text: str, evidence: dict) -> EvidenceOutput:
    prompt = EVIDENCE_PROMPT_TEMPLATE.format(
        issue_text=issue_text,
        evidence_json=json.dumps(evidence, ensure_ascii=False),
    )
    raw = generate(prompt)

    # Try parsing JSON. If model returns extra text, attempt to recover.
    try:
        data = json.loads(raw)
    except json.JSONDecodeError:
        start = raw.find("{")
        end = raw.rfind("}")
        if start != -1 and end != -1 and end > start:
            data = json.loads(raw[start:end+1])
        else:
            # fallback minimal
            data = {"missing_evidence": ["engine_temp", "fault_codes"], "steps": ["Collect engine temp.", "Read fault codes."], "stop_and_escalate_if": ["smoke/fire observed"]}

    return EvidenceOutput(**data)