from __future__ import annotations

from datetime import datetime, timedelta, timezone

from app.schemas.agent_outputs import EvidenceOutput, TriageOutput


def _ticket_payload(ticket_id: str, workflow_id: str):
    return {
        "ticket_id": ticket_id,
        "workflow_id": workflow_id,
        "issue_text": "Engine temperature alarm active",
        "evidence": {"fault_codes": ["146"], "coolant_temp_c": 105},
        "location_context": "remote site",
    }


def _patch_fast_agents(monkeypatch):
    monkeypatch.setattr(
        "app.main.run_evidence_agent",
        lambda issue_text, evidence, location_context="": EvidenceOutput(
            missing_evidence=["coolant_level_visual"],
            steps=["Collect coolant level data"],
            stop_and_escalate_if=["Active steam"],
        ),
    )
    monkeypatch.setattr(
        "app.main.run_triage_agent",
        lambda issue_text, evidence, location_context="", knowledge_context="": TriageOutput(
            suspected_root_causes=["Coolant leak"],
            risk_level="medium",
            recommended_next_steps=["Inspect coolant hoses"],
            confidence=0.75,
            safety_notes=["Do not open radiator cap while hot"],
        ),
    )


def test_create_ticket_duplicate_returns_409(client):
    payload = {
        "ticket_id": "dup-ticket-1",
        "workflow_id": "wf-dup-1",
        "issue_text": "Oil pressure warning",
        "evidence": {},
        "priority": "medium",
    }

    first = client.post("/tickets", json=payload)
    assert first.status_code == 201

    second = client.post("/tickets", json=payload)
    assert second.status_code == 409
    assert second.json()["detail"]["error"] == "TICKET_ID_EXISTS"
    assert second.json()["detail"]["ticket_id"] == "dup-ticket-1"


def test_pending_approvals_includes_triage_evidence_escalation(client, monkeypatch):
    _patch_fast_agents(monkeypatch)

    workflow_resp = client.post("/workflow/run", json=_ticket_payload("pending-1", "wf-pending-1"))
    assert workflow_resp.status_code == 200
    assert workflow_resp.json()["status"] == "PENDING_APPROVAL"

    pending = client.get("/approval/pending")
    assert pending.status_code == 200
    data = pending.json()
    assert len(data) == 1

    item = data[0]
    assert item["ticket"]["ticket_id"] == "pending-1"
    assert item["knowledge"] is not None
    assert item["evidence"] is not None
    assert item["triage"] is not None
    assert item["escalation"] is not None
    assert item["triage"]["risk_level"] == "medium"
    assert item["source_log_ids"]["knowledge"] is not None
    assert item["source_log_ids"]["evidence"] is not None
    assert item["source_log_ids"]["triage"] is not None
    assert item["source_log_ids"]["escalation"] is not None


def test_workflow_latest_returns_latest_outputs(client, monkeypatch):
    _patch_fast_agents(monkeypatch)

    workflow_resp = client.post("/workflow/run", json=_ticket_payload("latest-1", "wf-latest-1"))
    assert workflow_resp.status_code == 200

    latest = client.get("/tickets/latest-1/workflow/latest")
    assert latest.status_code == 200
    payload = latest.json()
    assert payload["ticket"]["ticket_id"] == "latest-1"
    assert payload["outputs"]["knowledge"] is not None
    assert payload["outputs"]["evidence"] is not None
    assert payload["outputs"]["triage"] is not None
    assert payload["outputs"]["escalation"] is not None
    assert payload["source_log_ids"]["triage"] is not None
    assert payload["last_decision_timestamp"] is not None
    assert payload["approvals_summary"]["total"] == 0


def test_sync_update_conflict_server_newer(client):
    create_resp = client.post(
        "/tickets",
        json={
            "ticket_id": "sync-update-1",
            "workflow_id": "wf-sync-update-1",
            "issue_text": "Initial issue",
            "evidence": {"fault_codes": ["146"]},
            "priority": "medium",
        },
    )
    assert create_resp.status_code == 201

    patch_resp = client.patch("/tickets/sync-update-1", json={"status": "IN_PROGRESS"})
    assert patch_resp.status_code == 200

    old_ts = (datetime.now(timezone.utc) - timedelta(hours=2)).isoformat()
    reconcile_resp = client.post(
        "/sync/reconcile",
        json={
            "device_id": "device-a",
            "mutations": [
                {
                    "operation": "update_ticket",
                    "payload": {"ticket_id": "sync-update-1", "status": "RESOLVED"},
                    "client_timestamp": old_ts,
                    "local_id": "local-update-1",
                }
            ],
        },
    )
    assert reconcile_resp.status_code == 200
    body = reconcile_resp.json()
    assert body["conflicts"] == 1
    assert body["conflict_details"][0]["reason"] == "SERVER_NEWER"

    final_ticket = client.get("/tickets/sync-update-1")
    assert final_ticket.status_code == 200
    assert final_ticket.json()["ticket"]["status"] == "IN_PROGRESS"


def test_sync_add_evidence_conflict_server_newer(client):
    create_resp = client.post(
        "/tickets",
        json={
            "ticket_id": "sync-evidence-1",
            "workflow_id": "wf-sync-evidence-1",
            "issue_text": "Initial issue",
            "evidence": {"fault_codes": ["146"]},
            "priority": "medium",
        },
    )
    assert create_resp.status_code == 201

    patch_resp = client.patch("/tickets/sync-evidence-1", json={"evidence": {"fault_codes": ["151"]}})
    assert patch_resp.status_code == 200

    old_ts = (datetime.now(timezone.utc) - timedelta(hours=2)).isoformat()
    reconcile_resp = client.post(
        "/sync/reconcile",
        json={
            "device_id": "device-a",
            "mutations": [
                {
                    "operation": "add_evidence",
                    "payload": {
                        "ticket_id": "sync-evidence-1",
                        "evidence": {"coolant_temp_c": 120},
                    },
                    "client_timestamp": old_ts,
                    "local_id": "local-evidence-1",
                }
            ],
        },
    )
    assert reconcile_resp.status_code == 200
    body = reconcile_resp.json()
    assert body["conflicts"] == 1
    assert body["conflict_details"][0]["reason"] == "SERVER_NEWER"

    final_ticket = client.get("/tickets/sync-evidence-1")
    assert final_ticket.status_code == 200
    # Should remain unchanged by stale sync evidence.
    assert "coolant_temp_c" not in final_ticket.json()["ticket"]["evidence_json"]
