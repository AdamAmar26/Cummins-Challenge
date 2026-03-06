"""Quick smoke test — run with: .venv\Scripts\python _smoke_test.py"""
import sys

print("=" * 60)
print("SMOKE TEST — Xtern Cummins Backend")
print("=" * 60)

# 1. Predictive Agent
try:
    from app.agents.predictive_agent import run_predictive_agent
    out = run_predictive_agent(
        evidence={"coolant_temp_c": 106, "oil_pressure_kpa": 130},
        equipment_id="EQ-TEST-001",
        fault_codes=["151", "415"],
    )
    assert out.findings, "Expected at least 1 finding for overheating+low-oil"
    print(f"[OK] PredictiveAgent  — health={out.overall_health}, findings={len(out.findings)}")
except Exception as e:
    print(f"[FAIL] PredictiveAgent: {e}"); sys.exit(1)

# 2. Cost Agent
try:
    from app.agents.cost_agent import run_cost_agent
    out = run_cost_agent(fault_codes=["151", "415"], risk_level="high")
    assert out.total_estimated_cost_usd >= 0
    print(f"[OK] CostAgent        — parts={len(out.matched_parts)}, total=${out.total_estimated_cost_usd:,.0f}, confidence={out.confidence}")
except Exception as e:
    print(f"[FAIL] CostAgent: {e}"); sys.exit(1)

# 3. Knowledge Agent
try:
    from app.agents.knowledge_agent import run_knowledge_agent
    out = run_knowledge_agent(fault_codes=["151", "415"])
    assert out.knowledge_base_size > 0
    print(f"[OK] KnowledgeAgent   — kb_size={out.knowledge_base_size}, matched={len(out.matched_codes)}")
except Exception as e:
    print(f"[FAIL] KnowledgeAgent: {e}"); sys.exit(1)

# 4. Memory service (without DB — should return empty gracefully)
try:
    from app.services.memory_service import get_memory_context_block
    result = get_memory_context_block(
        db=None, equipment_id="EQ-001",
        location_context="Test", fault_codes=["151"],
    )
    print(f"[OK] MemoryService    — returns gracefully (no DB): '{result[:40] or 'empty'}'")
except Exception as e:
    print(f"[FAIL] MemoryService: {e}"); sys.exit(1)

# 5. FastAPI app imports
try:
    from app.main import app
    routes = [r.path for r in app.routes]
    for expected in ["/health", "/tickets", "/workflow/run", "/agent/predictive", "/agent/cost-estimate", "/stats"]:
        assert expected in routes, f"Route {expected} missing"
    print(f"[OK] FastAPI routes   — {len(routes)} routes registered")
except Exception as e:
    print(f"[FAIL] FastAPI app: {e}"); sys.exit(1)

# 6. Ollama reachability
try:
    import urllib.request
    with urllib.request.urlopen("http://localhost:11434", timeout=3) as r:
        body = r.read().decode()
    assert "Ollama" in body
    print("[OK] Ollama           — running at localhost:11434")
except Exception as e:
    print(f"[WARN] Ollama not reachable: {e} (start with: ollama serve)")

print()
print("All core checks passed.")
