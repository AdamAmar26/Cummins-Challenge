"""Tests for the new Tier 1 endpoints: /frontend-errors and /workflow/run/stream."""
from __future__ import annotations

from app.schemas.agent_outputs import EvidenceOutput, TriageOutput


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


def test_frontend_error_reporting(client):
    resp = client.post(
        "/frontend-errors",
        json={
            "message": "TypeError: Cannot read properties",
            "url": "http://localhost:5173/supervisor",
            "stack": "at SupervisorDashboard ...",
            "timestamp": "2026-03-01T12:00:00Z",
        },
    )
    assert resp.status_code == 204


def test_frontend_error_accepts_minimal_payload(client):
    resp = client.post("/frontend-errors", json={"message": "test"})
    assert resp.status_code == 204


def test_sse_stream_workflow(client, monkeypatch):
    _patch_fast_agents(monkeypatch)

    resp = client.post(
        "/workflow/run/stream",
        json={
            "workflow_id": "wf-stream-1",
            "ticket_id": "TKT-STREAM-1",
            "issue_text": "Engine overheating warning",
            "evidence": {"fault_codes": ["146"], "coolant_temp_c": 105},
            "location_context": "remote site",
        },
    )
    assert resp.status_code == 200
    assert "text/event-stream" in resp.headers.get("content-type", "")

    body = resp.text
    assert "knowledge" in body
    assert "evidence" in body
    assert "triage" in body
    assert "escalation" in body
    assert '"status": "complete"' in body


def test_sse_stream_with_empty_evidence(client, monkeypatch):
    _patch_fast_agents(monkeypatch)

    resp = client.post(
        "/workflow/run/stream",
        json={
            "workflow_id": "wf-stream-2",
            "ticket_id": "TKT-STREAM-2",
            "issue_text": "Engine running rough",
            "evidence": {},
        },
    )
    assert resp.status_code == 200
    assert "complete" in resp.text
