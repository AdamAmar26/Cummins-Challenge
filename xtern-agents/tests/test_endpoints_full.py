"""Comprehensive endpoint tests covering health, tickets CRUD, logs, KPIs, approval."""
from __future__ import annotations

from app.schemas.agent_outputs import EvidenceOutput, TriageOutput


def _patch_fast_agents(monkeypatch, confidence: float = 0.85, risk: str = "low"):
    monkeypatch.setattr(
        "app.main.run_evidence_agent",
        lambda issue_text, evidence, location_context="": EvidenceOutput(
            missing_evidence=[],
            steps=["Check oil level"],
            stop_and_escalate_if=[],
        ),
    )
    monkeypatch.setattr(
        "app.main.run_triage_agent",
        lambda issue_text, evidence, location_context="", knowledge_context="": TriageOutput(
            suspected_root_causes=["Minor oil seep"],
            risk_level=risk,
            recommended_next_steps=["Monitor oil level"],
            confidence=confidence,
            safety_notes=[],
        ),
    )


def _create_ticket(client, ticket_id: str, workflow_id: str):
    return client.post(
        "/tickets",
        json={
            "ticket_id": ticket_id,
            "workflow_id": workflow_id,
            "issue_text": "Test engine fault",
            "evidence": {"fault_codes": ["146"]},
            "priority": "medium",
            "location_context": "Test site",
        },
    )


# ============================================================
# Health endpoints
# ============================================================

class TestHealthEndpoints:
    def test_health_returns_ok(self, client):
        resp = client.get("/health")
        assert resp.status_code == 200
        data = resp.json()
        assert data["status"] in ("ok", "degraded")

    def test_health_detailed_returns_db_ok(self, client, monkeypatch):
        monkeypatch.setattr("app.main.is_ollama_ready", lambda: True)
        resp = client.get("/health/detailed")
        assert resp.status_code == 200
        data = resp.json()
        assert data["db_ok"] is True
        assert data["kb_loaded"] is True
        assert "fallback_mode_enabled" in data

    def test_knowledge_stats_returns_loaded_true(self, client):
        resp = client.get("/knowledge/stats")
        assert resp.status_code == 200
        data = resp.json()
        assert data["loaded"] is True
        assert data["count"] >= 35


# ============================================================
# Ticket CRUD
# ============================================================

class TestTicketCRUD:
    def test_create_ticket_returns_201(self, client):
        resp = _create_ticket(client, "crud-1", "wf-crud-1")
        assert resp.status_code == 201
        data = resp.json()
        assert data["ticket_id"] == "crud-1"
        assert data["status"] == "DRAFT"

    def test_get_tickets_returns_list(self, client):
        _create_ticket(client, "list-1", "wf-list-1")
        _create_ticket(client, "list-2", "wf-list-2")
        resp = client.get("/tickets")
        assert resp.status_code == 200
        data = resp.json()
        assert isinstance(data, list)
        assert len(data) >= 2

    def test_get_tickets_filter_by_status(self, client):
        _create_ticket(client, "filter-1", "wf-filter-1")
        resp = client.get("/tickets?status=DRAFT")
        assert resp.status_code == 200
        for ticket in resp.json():
            assert ticket["status"] == "DRAFT"

    def test_get_tickets_filter_by_priority(self, client):
        _create_ticket(client, "prio-1", "wf-prio-1")
        resp = client.get("/tickets?priority=medium")
        assert resp.status_code == 200
        for ticket in resp.json():
            assert ticket["priority"] == "medium"

    def test_get_ticket_detail(self, client):
        _create_ticket(client, "detail-1", "wf-detail-1")
        resp = client.get("/tickets/detail-1")
        assert resp.status_code == 200
        data = resp.json()
        assert data["ticket"]["ticket_id"] == "detail-1"
        assert "decision_logs" in data
        assert "approvals" in data

    def test_get_nonexistent_ticket_returns_404(self, client):
        resp = client.get("/tickets/does-not-exist")
        assert resp.status_code == 404

    def test_patch_ticket_status(self, client):
        _create_ticket(client, "patch-1", "wf-patch-1")
        resp = client.patch("/tickets/patch-1", json={"status": "IN_PROGRESS"})
        assert resp.status_code == 200
        assert resp.json()["status"] == "IN_PROGRESS"

    def test_patch_ticket_priority(self, client):
        _create_ticket(client, "patch-2", "wf-patch-2")
        resp = client.patch("/tickets/patch-2", json={"priority": "high"})
        assert resp.status_code == 200
        assert resp.json()["priority"] == "high"

    def test_patch_ticket_evidence(self, client):
        _create_ticket(client, "patch-3", "wf-patch-3")
        resp = client.patch("/tickets/patch-3", json={"evidence": {"coolant_temp_c": 105}})
        assert resp.status_code == 200
        import json
        evidence = json.loads(resp.json()["evidence_json"])
        assert evidence["coolant_temp_c"] == 105

    def test_create_ticket_with_offline_flag(self, client):
        resp = client.post(
            "/tickets",
            json={
                "ticket_id": "offline-1",
                "workflow_id": "wf-offline-1",
                "issue_text": "Offline ticket",
                "evidence": {},
                "offline_created": True,
            },
        )
        assert resp.status_code == 201
        assert resp.json()["offline_created"] is True


# ============================================================
# Logs / KPIs
# ============================================================

class TestLogsAndKPIs:
    def test_logs_returns_paginated_response(self, client, monkeypatch):
        _patch_fast_agents(monkeypatch)
        client.post(
            "/workflow/run",
            json={
                "ticket_id": "log-test-1",
                "workflow_id": "wf-log-1",
                "issue_text": "Test",
                "evidence": {"fault_codes": ["146"]},
            },
        )
        resp = client.get("/logs")
        assert resp.status_code == 200
        data = resp.json()
        assert "total" in data
        assert "logs" in data
        assert isinstance(data["logs"], list)

    def test_logs_filter_by_agent(self, client, monkeypatch):
        _patch_fast_agents(monkeypatch)
        client.post(
            "/workflow/run",
            json={
                "ticket_id": "log-agent-1",
                "workflow_id": "wf-log-agent-1",
                "issue_text": "Test",
                "evidence": {},
            },
        )
        resp = client.get("/logs?agent_name=TriageAgent")
        assert resp.status_code == 200
        for log in resp.json()["logs"]:
            assert log["agent_name"] == "TriageAgent"

    def test_logs_filter_by_ticket_id(self, client, monkeypatch):
        _patch_fast_agents(monkeypatch)
        client.post(
            "/workflow/run",
            json={
                "ticket_id": "log-tkt-1",
                "workflow_id": "wf-log-tkt-1",
                "issue_text": "Test",
                "evidence": {},
            },
        )
        resp = client.get("/logs?ticket_id=log-tkt-1")
        assert resp.status_code == 200
        for log in resp.json()["logs"]:
            assert log["ticket_id"] == "log-tkt-1"

    def test_kpis_returns_expected_fields(self, client, monkeypatch):
        _patch_fast_agents(monkeypatch)
        client.post(
            "/workflow/run",
            json={
                "ticket_id": "kpi-test-1",
                "workflow_id": "wf-kpi-1",
                "issue_text": "Test",
                "evidence": {},
            },
        )
        resp = client.get("/kpis")
        assert resp.status_code == 200
        data = resp.json()
        assert "total_tickets" in data
        assert "resolved_tickets" in data
        assert "pending_approvals" in data
        assert "escalation_rate_pct" in data
        assert "avg_confidence_pct" in data
        assert "ftfr_estimate_pct" in data

    def test_logs_export_returns_csv(self, client, monkeypatch):
        _patch_fast_agents(monkeypatch)
        client.post(
            "/workflow/run",
            json={
                "ticket_id": "csv-test-1",
                "workflow_id": "wf-csv-1",
                "issue_text": "Test",
                "evidence": {},
            },
        )
        resp = client.get("/logs/export")
        assert resp.status_code == 200
        assert "text/csv" in resp.headers.get("content-type", "")


# ============================================================
# Approval
# ============================================================

class TestApprovalEndpoints:
    def _run_escalating_workflow(self, client, monkeypatch, ticket_id: str, workflow_id: str):
        monkeypatch.setattr(
            "app.main.run_evidence_agent",
            lambda issue_text, evidence, location_context="": EvidenceOutput(
                missing_evidence=[],
                steps=["Step 1"],
                stop_and_escalate_if=[],
            ),
        )
        monkeypatch.setattr(
            "app.main.run_triage_agent",
            lambda issue_text, evidence, location_context="", knowledge_context="": TriageOutput(
                suspected_root_causes=["Critical fault"],
                risk_level="high",
                recommended_next_steps=["Replace engine"],
                confidence=0.75,
                safety_notes=[],
            ),
        )
        resp = client.post(
            "/workflow/run",
            json={
                "ticket_id": ticket_id,
                "workflow_id": workflow_id,
                "issue_text": "Critical engine fault",
                "evidence": {"fault_codes": ["111"]},
            },
        )
        assert resp.status_code == 200
        return resp.json()

    def test_pending_approvals_empty_by_default(self, client):
        resp = client.get("/approval/pending")
        assert resp.status_code == 200
        assert resp.json() == []

    def test_approval_appears_after_escalation(self, client, monkeypatch):
        self._run_escalating_workflow(client, monkeypatch, "approval-1", "wf-approval-1")
        resp = client.get("/approval/pending")
        assert resp.status_code == 200
        assert len(resp.json()) == 1

    def test_approve_action_clears_pending(self, client, monkeypatch):
        self._run_escalating_workflow(client, monkeypatch, "approve-clear-1", "wf-approve-clear-1")
        pending = client.get("/approval/pending").json()
        assert len(pending) == 1
        log_id = pending[0]["log"]["id"]

        resp = client.post(
            f"/approval/{log_id}",
            json={
                "supervisor_id": "sup-1",
                "supervisor_name": "Sarah",
                "action": "approved",
                "notes": "Looks good, proceed",
            },
        )
        assert resp.status_code == 200
        assert resp.json()["action"] == "approved"

        still_pending = client.get("/approval/pending").json()
        assert len(still_pending) == 0

    def test_deny_action(self, client, monkeypatch):
        self._run_escalating_workflow(client, monkeypatch, "deny-1", "wf-deny-1")
        pending = client.get("/approval/pending").json()
        log_id = pending[0]["log"]["id"]

        resp = client.post(
            f"/approval/{log_id}",
            json={
                "supervisor_id": "sup-1",
                "supervisor_name": "Sarah",
                "action": "denied",
                "notes": "Do not proceed — contact depot first",
            },
        )
        assert resp.status_code == 200
        assert resp.json()["action"] == "denied"

    def test_info_requested_action(self, client, monkeypatch):
        self._run_escalating_workflow(client, monkeypatch, "info-1", "wf-info-1")
        pending = client.get("/approval/pending").json()
        log_id = pending[0]["log"]["id"]

        resp = client.post(
            f"/approval/{log_id}",
            json={
                "supervisor_id": "sup-1",
                "supervisor_name": "Sarah",
                "action": "info_requested",
                "notes": "Please provide coolant level reading",
            },
        )
        assert resp.status_code == 200
        assert resp.json()["action"] == "info_requested"

    def test_approve_nonexistent_log_returns_404(self, client):
        resp = client.post(
            "/approval/99999",
            json={
                "supervisor_id": "sup-1",
                "supervisor_name": "Sarah",
                "action": "approved",
            },
        )
        assert resp.status_code == 404


# ============================================================
# Direct agent endpoints
# ============================================================

class TestDirectAgentEndpoints:
    def test_knowledge_agent_endpoint(self, client):
        # /agent/knowledge expects a bare list body
        resp = client.post(
            "/agent/knowledge",
            json=["151", "146", "99999"],
        )
        assert resp.status_code == 200
        data = resp.json()
        assert len(data["matched_codes"]) == 2
        assert len(data["unmatched_codes"]) == 1
        assert data["highest_implied_risk"] == "high"

    def test_knowledge_agent_empty_codes(self, client):
        resp = client.post("/agent/knowledge", json=[])
        assert resp.status_code == 200
        assert resp.json()["matched_codes"] == []

    def test_escalation_agent_endpoint(self, client, monkeypatch):
        # /agent/escalate expects a full Ticket object; agents are run internally
        _patch_fast_agents(monkeypatch, confidence=0.75, risk="high")
        resp = client.post(
            "/agent/escalate",
            json={
                "ticket_id": "esc-direct-1",
                "workflow_id": "wf-esc-direct-1",
                "issue_text": "Critical engine fault",
                "evidence": {"fault_codes": ["111"]},
            },
        )
        assert resp.status_code == 200
        data = resp.json()
        assert "escalation" in data
        assert "triage" in data
        assert isinstance(data["escalation"]["escalation_required"], bool)
        assert len(data["escalation"]["reason_codes"]) > 0

    def test_ticket_story_endpoint(self, client, monkeypatch):
        _patch_fast_agents(monkeypatch, confidence=0.90, risk="low")
        client.post(
            "/workflow/run",
            json={
                "ticket_id": "story-test-1",
                "workflow_id": "wf-story-test-1",
                "issue_text": "Minor oil seep",
                "evidence": {"fault_codes": []},
            },
        )
        resp = client.get("/tickets/story-test-1/story")
        assert resp.status_code == 200
        body = resp.json()
        assert "headline" in body
        assert "summary" in body
        assert isinstance(body["key_findings"], list)
