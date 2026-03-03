from __future__ import annotations

from app.schemas.agent_outputs import EvidenceOutput, TriageOutput


def _ticket_payload(ticket_id: str, workflow_id: str):
    return {
        "ticket_id": ticket_id,
        "workflow_id": workflow_id,
        "issue_text": "Engine overheating warning",
        "evidence": {"fault_codes": ["146"], "coolant_temp_c": 105},
        "location_context": "remote mine",
    }


def _patch_fast_agents(monkeypatch, confidence: float = 0.72, risk: str = "medium"):
    monkeypatch.setattr(
        "app.main.run_evidence_agent",
        lambda issue_text, evidence, location_context="": EvidenceOutput(
            missing_evidence=["coolant_level_visual"],
            steps=["Inspect coolant hose"],
            stop_and_escalate_if=["Active steam"],
        ),
    )
    monkeypatch.setattr(
        "app.main.run_triage_agent",
        lambda issue_text, evidence, location_context="", knowledge_context="": TriageOutput(
            suspected_root_causes=["Coolant leak"],
            risk_level=risk,
            recommended_next_steps=["Inspect coolant hoses"],
            confidence=confidence,
            safety_notes=["Do not open radiator cap while hot"],
        ),
    )


def test_workflow_telemetry_and_timeline_endpoints(client, monkeypatch):
    _patch_fast_agents(monkeypatch, confidence=0.9, risk="low")

    run = client.post("/workflow/run", json=_ticket_payload("telemetry-1", "wf-telemetry-1"))
    assert run.status_code == 200
    assert run.json()["source_mode"] in {"llm", "fallback"}

    events = client.get("/workflows/wf-telemetry-1/events")
    assert events.status_code == 200
    event_types = [e["event_type"] for e in events.json()]
    assert "WORKFLOW_STARTED" in event_types
    assert "AGENT_COMPLETED" in event_types
    assert "WORKFLOW_COMPLETED" in event_types

    timeline = client.get("/tickets/telemetry-1/workflow/timeline")
    assert timeline.status_code == 200
    assert timeline.json()["workflow_id"] == "wf-telemetry-1"
    assert len(timeline.json()["events"]) >= 4

    status = client.get("/workflows/wf-telemetry-1/status")
    assert status.status_code == 200
    assert status.json()["state"] in {"completed", "running"}


def test_pending_approval_intel_ranking(client, monkeypatch):
    _patch_fast_agents(monkeypatch, confidence=0.42, risk="high")
    run = client.post("/workflow/run", json=_ticket_payload("intel-1", "wf-intel-1"))
    assert run.status_code == 200
    assert run.json()["status"] == "PENDING_APPROVAL"

    intel = client.get("/approval/pending/intel?limit=10&sort=priority_score")
    assert intel.status_code == 200
    rows = intel.json()
    assert rows
    row = rows[0]
    assert "priority_score" in row
    assert row["urgency_tier"] in {"critical", "high", "medium", "low"}
    assert isinstance(row["ranking_reasons"], list)


def test_analytics_and_story_endpoints(client, monkeypatch):
    _patch_fast_agents(monkeypatch, confidence=0.81, risk="medium")
    run = client.post("/workflow/run", json=_ticket_payload("story-1", "wf-story-1"))
    assert run.status_code == 200

    overview = client.get("/analytics/overview?window=24h&bucket=hour")
    assert overview.status_code == 200
    data = overview.json()
    assert data["window"] == "24h"
    assert "confidence_histogram" in data
    assert "workflow_mode_stats" in data

    hotspots = client.get("/analytics/escalation-hotspots?window=7d")
    assert hotspots.status_code == 200
    assert "top_reason_codes" in hotspots.json()

    perf = client.get("/analytics/agent-performance?window=24h")
    assert perf.status_code == 200
    assert "agents" in perf.json()

    sla = client.get("/analytics/approval-sla?window=24h&bucket=hour")
    assert sla.status_code == 200
    assert sla.json()["bucket"] == "hour"

    story = client.get("/tickets/story-1/story")
    assert story.status_code == 200
    body = story.json()
    assert body["headline"]
    assert body["summary"]
    assert isinstance(body["key_findings"], list)


def test_health_detailed_and_warmup_endpoints(client, monkeypatch):
    monkeypatch.setattr("app.main.is_ollama_ready", lambda: True)
    monkeypatch.setattr("app.main.warmup_ollama", lambda: (True, 123))

    detailed = client.get("/health/detailed")
    assert detailed.status_code == 200
    payload = detailed.json()
    assert payload["db_ok"] is True
    assert payload["kb_loaded"] is True
    assert "fallback_mode_enabled" in payload

    warm = client.post("/admin/warmup")
    assert warm.status_code == 200
    assert warm.json()["warmup_ms"] == 123


def test_fallback_mode_toggle_and_workflow(client, monkeypatch):
    # Ensure fallback starts disabled for this test run.
    client.post("/demo/fallback/disable")

    # If fallback is enabled, these should never be called.
    def _explode(*args, **kwargs):  # pragma: no cover - used for safety in this test.
        raise AssertionError("LLM agent should not be called in fallback mode")

    monkeypatch.setattr("app.main.run_evidence_agent", _explode)
    monkeypatch.setattr("app.main.run_triage_agent", _explode)

    enable = client.post("/demo/fallback/enable")
    assert enable.status_code == 200
    assert enable.json()["fallback_mode_enabled"] is True

    run = client.post("/workflow/run", json=_ticket_payload("fallback-1", "wf-fallback-1"))
    assert run.status_code == 200
    assert run.json()["source_mode"] == "fallback"

    events = client.get("/workflows/wf-fallback-1/events")
    assert events.status_code == 200
    completed = [e for e in events.json() if e["event_type"] == "WORKFLOW_COMPLETED"]
    assert completed
    assert completed[-1]["payload"]["source_mode"] == "fallback"

    disable = client.post("/demo/fallback/disable")
    assert disable.status_code == 200
    assert disable.json()["fallback_mode_enabled"] is False
