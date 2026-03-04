"""Unit tests for all agents (no LLM required — tests deterministic logic only)."""
from __future__ import annotations

import sys
from pathlib import Path

PROJECT_ROOT = Path(__file__).resolve().parents[2]
APP_ROOT = PROJECT_ROOT / "xtern-agents"
if str(APP_ROOT) not in sys.path:
    sys.path.insert(0, str(APP_ROOT))

from app.agents.knowledge_agent import run_knowledge_agent, get_knowledge_base_stats
from app.agents.escalation_agent import run_escalation_agent, make_llm_unavailable_escalation
from app.schemas.agent_outputs import TriageOutput


class TestKnowledgeAgent:
    def test_known_fault_code_is_matched(self):
        result = run_knowledge_agent(["151"])
        assert len(result.matched_codes) >= 1
        assert result.matched_codes[0].code == "151"
        assert result.highest_implied_risk in ("low", "medium", "high")
        assert "FAULT CODE KNOWLEDGE BASE CONTEXT" in result.context_block

    def test_unknown_fault_code_goes_to_unmatched(self):
        result = run_knowledge_agent(["99999"])
        assert len(result.unmatched_codes) == 1
        assert result.unmatched_codes[0] == "99999"
        assert len(result.matched_codes) == 0

    def test_empty_fault_codes(self):
        result = run_knowledge_agent([])
        assert len(result.matched_codes) == 0
        assert len(result.unmatched_codes) == 0
        assert "No matching codes found" in result.context_block

    def test_mixed_known_and_unknown(self):
        result = run_knowledge_agent(["151", "FAKE123", "146"])
        assert len(result.matched_codes) == 2
        assert len(result.unmatched_codes) == 1

    def test_knowledge_base_stats(self):
        stats = get_knowledge_base_stats()
        assert stats["loaded"] is True
        assert stats["count"] > 0
        assert "severity_distribution" in stats

    def test_highest_risk_is_computed_correctly(self):
        result = run_knowledge_agent(["111"])
        assert result.highest_implied_risk == "high"

    def test_knowledge_base_size_is_returned(self):
        result = run_knowledge_agent(["151"])
        assert result.knowledge_base_size > 0


class TestEscalationAgent:
    def _make_triage(self, confidence: float, risk: str) -> TriageOutput:
        return TriageOutput(
            suspected_root_causes=["Test cause"],
            risk_level=risk,
            recommended_next_steps=["Step 1"],
            confidence=confidence,
            safety_notes=[],
        )

    def test_high_confidence_low_risk_does_not_escalate(self):
        triage = self._make_triage(0.95, "low")
        result = run_escalation_agent(triage)
        assert result.escalation_required is False
        assert len(result.reason_codes) == 0

    def test_low_confidence_triggers_escalation(self):
        triage = self._make_triage(0.45, "low")
        result = run_escalation_agent(triage)
        assert result.escalation_required is True
        assert "LOW_CONFIDENCE" in result.reason_codes

    def test_very_low_confidence_triggers_floor_breach(self):
        triage = self._make_triage(0.15, "low")
        result = run_escalation_agent(triage)
        assert result.escalation_required is True
        assert "CONFIDENCE_FLOOR_BREACH" in result.reason_codes

    def test_high_risk_triggers_escalation(self):
        triage = self._make_triage(0.90, "high")
        result = run_escalation_agent(triage)
        assert result.escalation_required is True
        assert "HIGH_RISK" in result.reason_codes

    def test_safety_phrase_triggers_escalation(self):
        triage = TriageOutput(
            suspected_root_causes=["Test"],
            risk_level="low",
            recommended_next_steps=["Replace major component — cylinder head"],
            confidence=0.90,
            safety_notes=["Wear protective equipment"],
        )
        result = run_escalation_agent(triage)
        assert result.escalation_required is True
        assert "SAFETY_ACTION" in result.reason_codes

    def test_llm_unavailable_escalation(self):
        result = make_llm_unavailable_escalation()
        assert result.escalation_required is True
        assert "LLM_UNAVAILABLE" in result.reason_codes


class TestEscalationAgentEdgeCases:
    def test_confidence_exactly_at_threshold(self):
        triage = TriageOutput(
            suspected_root_causes=["Test"],
            risk_level="low",
            recommended_next_steps=["Check engine"],
            confidence=0.80,
            safety_notes=[],
        )
        result = run_escalation_agent(triage)
        assert result.escalation_required is False

    def test_confidence_just_below_threshold(self):
        triage = TriageOutput(
            suspected_root_causes=["Test"],
            risk_level="low",
            recommended_next_steps=["Check engine"],
            confidence=0.79,
            safety_notes=[],
        )
        result = run_escalation_agent(triage)
        assert result.escalation_required is True
        assert "LOW_CONFIDENCE" in result.reason_codes

    def test_multiple_escalation_reasons(self):
        triage = TriageOutput(
            suspected_root_causes=["Blown head gasket"],
            risk_level="high",
            recommended_next_steps=["Replace the head gasket"],
            confidence=0.25,
            safety_notes=["Do not operate engine"],
        )
        result = run_escalation_agent(triage)
        assert result.escalation_required is True
        assert len(result.reason_codes) >= 3
