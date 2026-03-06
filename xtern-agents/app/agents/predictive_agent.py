"""
predictive_agent.py — Predictive Maintenance Agent

Rule-based agent (no LLM required) that analyzes:
1. Fault code recurrence patterns (same fault family 3+ times in 60 days)
2. Sensor trend thresholds (sensor reading approaching critical threshold)
3. Equipment hours since last service

Outputs actionable predictive insights injected into TicketDetail UI and
optionally into the Triage agent context to improve diagnosis.

Runs BEFORE the Triage agent in the pipeline.
"""
from __future__ import annotations

import logging
from datetime import datetime, timezone
from typing import Any, Optional

from pydantic import BaseModel

logger = logging.getLogger(__name__)

# ---------------------------------------------------------------------------
# Sensor threshold rules
# ---------------------------------------------------------------------------

class _SensorRule:
    """A single sensor threshold rule."""

    def __init__(
        self,
        sensor_key: str,
        warning_threshold: float,
        critical_threshold: float,
        unit: str,
        message_template: str,
        direction: str = "high",  # "high" or "low"
    ) -> None:
        self.sensor_key = sensor_key
        self.warning_threshold = warning_threshold
        self.critical_threshold = critical_threshold
        self.unit = unit
        self.message_template = message_template
        self.direction = direction

    def evaluate(self, value: float) -> Optional[dict[str, Any]]:
        if self.direction == "high":
            if value >= self.critical_threshold:
                return {
                    "sensor": self.sensor_key,
                    "value": value,
                    "unit": self.unit,
                    "severity": "critical",
                    "message": self.message_template.format(value=value, threshold=self.critical_threshold),
                }
            elif value >= self.warning_threshold:
                return {
                    "sensor": self.sensor_key,
                    "value": value,
                    "unit": self.unit,
                    "severity": "warning",
                    "message": self.message_template.format(value=value, threshold=self.warning_threshold),
                }
        else:  # low
            if value <= self.critical_threshold:
                return {
                    "sensor": self.sensor_key,
                    "value": value,
                    "unit": self.unit,
                    "severity": "critical",
                    "message": self.message_template.format(value=value, threshold=self.critical_threshold),
                }
            elif value <= self.warning_threshold:
                return {
                    "sensor": self.sensor_key,
                    "value": value,
                    "unit": self.unit,
                    "severity": "warning",
                    "message": self.message_template.format(value=value, threshold=self.warning_threshold),
                }
        return None


_SENSOR_RULES: list[_SensorRule] = [
    _SensorRule(
        "coolant_temp_c", 97, 104, "°C",
        "Coolant temperature {value}°C approaching/exceeding danger threshold ({threshold}°C)",
        "high",
    ),
    _SensorRule(
        "oil_pressure_kpa", 207, 138, "kPa",
        "Oil pressure {value} kPa approaching/below minimum threshold ({threshold} kPa)",
        "low",
    ),
    _SensorRule(
        "oil_pressure_psi", 30, 20, "psi",
        "Oil pressure {value} psi approaching/below minimum threshold ({threshold} psi)",
        "low",
    ),
    _SensorRule(
        "oil_temp_c", 120, 135, "°C",
        "Oil temperature {value}°C approaching/exceeding danger threshold ({threshold}°C)",
        "high",
    ),
    _SensorRule(
        "intake_manifold_pressure_kpa", 125, 100, "kPa",
        "Boost/intake pressure {value} kPa below expected threshold ({threshold} kPa)",
        "low",
    ),
    _SensorRule(
        "boost_pressure_psi", 18, 12, "psi",
        "Boost pressure {value} psi approaching minimum expected ({threshold} psi)",
        "low",
    ),
    _SensorRule(
        "exhaust_back_pressure_kpa", 20, 35, "kPa",
        "Exhaust back pressure {value} kPa approaching/exceeding maximum ({threshold} kPa) — DPF may be soot-loaded",
        "high",
    ),
    _SensorRule(
        "dpf_soot_load_pct", 75, 90, "%",
        "DPF soot load {value}% approaching force-regen threshold ({threshold}%)",
        "high",
    ),
    _SensorRule(
        "def_level_pct", 20, 8, "%",
        "DEF tank level {value}% approaching inducement threshold ({threshold}%)",
        "low",
    ),
    _SensorRule(
        "battery_voltage_v", 12.2, 11.5, "V",
        "Battery voltage {value}V below healthy level ({threshold}V) — charging system issue likely",
        "low",
    ),
    _SensorRule(
        "fuel_pressure_psi", 30, 20, "psi",
        "Fuel delivery pressure {value} psi approaching minimum ({threshold} psi)",
        "low",
    ),
    _SensorRule(
        "fuel_rail_pressure_mpa", 80, 60, "MPa",
        "Fuel rail pressure {value} MPa approaching minimum ({threshold} MPa)",
        "low",
    ),
    _SensorRule(
        "crankcase_pressure_kpa", 2.0, 4.0, "kPa",
        "Crankcase pressure {value} kPa elevated — possible ring wear or blow-by ({threshold} kPa limit)",
        "high",
    ),
    _SensorRule(
        "exhaust_temp_c", 600, 700, "°C",
        "Exhaust gas temperature {value}°C approaching safe limit ({threshold}°C)",
        "high",
    ),
    _SensorRule(
        "intake_manifold_temp_c", 65, 80, "°C",
        "Intake manifold temperature {value}°C elevated — charge air cooler may be restricted ({threshold}°C limit)",
        "high",
    ),
]

# ---------------------------------------------------------------------------
# Preventive maintenance thresholds
# ---------------------------------------------------------------------------

_PM_THRESHOLDS = [
    {
        "hours_min": 450,
        "hours_max": 550,
        "message": "Engine is approaching 500-hour service interval. Schedule oil/filter change.",
        "severity": "warning",
        "action": "Schedule 500-hour PM service",
    },
    {
        "hours_min": 950,
        "hours_max": 1050,
        "message": "Engine is approaching 1000-hour service interval. Schedule comprehensive inspection.",
        "severity": "warning",
        "action": "Schedule 1000-hour PM service (fuel filter, air filter, coolant analysis)",
    },
    {
        "hours_min": 1900,
        "hours_max": 2100,
        "message": "Engine is approaching 2000-hour major service interval. Valve adjustment and full inspection required.",
        "severity": "warning",
        "action": "Schedule 2000-hour major service",
    },
]


# ---------------------------------------------------------------------------
# Output schema
# ---------------------------------------------------------------------------

class PredictiveFinding(BaseModel):
    sensor: Optional[str] = None
    value: Optional[float] = None
    unit: Optional[str] = None
    severity: str  # "warning" | "critical" | "info"
    category: str  # "sensor_threshold" | "fault_recurrence" | "pm_schedule"
    message: str
    recommended_action: Optional[str] = None
    days_to_failure_estimate: Optional[int] = None


class PredictiveAgentOutput(BaseModel):
    equipment_id: Optional[str] = None
    findings: list[PredictiveFinding] = []
    overall_health: str = "good"  # "good" | "watch" | "attention" | "critical"
    predictive_context_block: str = ""
    recurrence_count: int = 0

    def model_post_init(self, __context: Any) -> None:
        # Auto-compute overall health from findings
        if not self.findings:
            self.overall_health = "good"
            return
        severity_counts = {"critical": 0, "warning": 0, "info": 0}
        for f in self.findings:
            severity_counts[f.severity] = severity_counts.get(f.severity, 0) + 1
        if severity_counts["critical"] >= 2:
            self.overall_health = "critical"
        elif severity_counts["critical"] == 1:
            self.overall_health = "attention"
        elif severity_counts["warning"] >= 2:
            self.overall_health = "watch"
        elif severity_counts["warning"] == 1:
            self.overall_health = "watch"
        else:
            self.overall_health = "good"


# ---------------------------------------------------------------------------
# Agent
# ---------------------------------------------------------------------------

def run_predictive_agent(
    evidence: dict[str, Any],
    equipment_id: Optional[str] = None,
    db=None,
    fault_codes: Optional[list[str]] = None,
) -> PredictiveAgentOutput:
    """
    Analyze evidence, sensor readings, and historical patterns to predict
    upcoming failures and recommend preventive actions.

    Args:
        evidence: Evidence dict from the service ticket
        equipment_id: Optional equipment identifier for recurrence analysis
        db: Optional SQLAlchemy session for historical data lookup
        fault_codes: List of fault codes from the ticket

    Returns:
        PredictiveAgentOutput with findings and formatted context block
    """
    findings: list[PredictiveFinding] = []
    fault_codes = fault_codes or []

    # --- 1. Sensor threshold analysis ---
    for rule in _SENSOR_RULES:
        raw_val = evidence.get(rule.sensor_key)
        if raw_val is None:
            continue
        try:
            val = float(raw_val)
        except (TypeError, ValueError):
            continue
        result = rule.evaluate(val)
        if result:
            # Estimate days to failure based on how close to threshold
            if rule.direction == "high":
                proximity = (val - rule.warning_threshold) / max(
                    rule.critical_threshold - rule.warning_threshold, 0.01
                )
            else:
                proximity = (rule.warning_threshold - val) / max(
                    rule.warning_threshold - rule.critical_threshold, 0.01
                )
            days_estimate = max(1, int(30 * (1.0 - min(1.0, proximity)))) if result["severity"] == "warning" else 7

            findings.append(PredictiveFinding(
                sensor=result["sensor"],
                value=result["value"],
                unit=result["unit"],
                severity=result["severity"],
                category="sensor_threshold",
                message=result["message"],
                days_to_failure_estimate=days_estimate,
            ))

    # --- 2. Engine hours / PM schedule ---
    engine_hours = evidence.get("engine_hours") or evidence.get("engine_hours_since_last_service")
    if engine_hours is not None:
        try:
            hours_val = float(engine_hours)
            for pm in _PM_THRESHOLDS:
                if pm["hours_min"] <= hours_val <= pm["hours_max"]:
                    findings.append(PredictiveFinding(
                        severity=pm["severity"],
                        category="pm_schedule",
                        message=pm["message"],
                        recommended_action=pm["action"],
                    ))
        except (TypeError, ValueError):
            pass

    # --- 3. Fault recurrence analysis (requires DB) ---
    recurrence_count = 0
    if db is not None and equipment_id and fault_codes:
        try:
            from app.services.memory_service import count_recent_recurrences
            recurrence_count = count_recent_recurrences(db, equipment_id, fault_codes, days=60)
            if recurrence_count >= 3:
                findings.append(PredictiveFinding(
                    severity="critical",
                    category="fault_recurrence",
                    message=(
                        f"Equipment {equipment_id} has had the same fault code family "
                        f"{recurrence_count} times in the last 60 days. "
                        "Previous repairs have not resolved the root cause."
                    ),
                    recommended_action=(
                        "Escalate to senior technician. Previous sensor/surface-level repairs not sufficient. "
                        "Requires systematic teardown and root cause analysis."
                    ),
                    days_to_failure_estimate=7,
                ))
            elif recurrence_count >= 2:
                findings.append(PredictiveFinding(
                    severity="warning",
                    category="fault_recurrence",
                    message=(
                        f"Equipment {equipment_id} has experienced this fault family "
                        f"{recurrence_count} times in 60 days. Potential chronic issue developing."
                    ),
                    recommended_action="Review previous repair records; consider deeper investigation.",
                ))
        except Exception as exc:
            logger.debug("Recurrence check failed: %s", exc)

    # --- 4. Multi-fault pattern detection ---
    if len(fault_codes) >= 3:
        findings.append(PredictiveFinding(
            severity="warning",
            category="sensor_threshold",
            message=(
                f"Multiple simultaneous fault codes detected ({len(fault_codes)} codes). "
                "This pattern often indicates a shared root cause (e.g., power supply issue, coolant system failure) "
                "rather than independent failures."
            ),
            recommended_action="Investigate shared root cause before replacing individual components.",
        ))

    # --- Build context block for prompt injection ---
    context_block = _build_context_block(findings, equipment_id)

    return PredictiveAgentOutput(
        equipment_id=equipment_id,
        findings=findings,
        predictive_context_block=context_block,
        recurrence_count=recurrence_count,
    )


def _build_context_block(findings: list[PredictiveFinding], equipment_id: Optional[str]) -> str:
    if not findings:
        return ""
    eq_str = f" for equipment {equipment_id}" if equipment_id else ""
    lines = [f"\nPREDICTIVE MAINTENANCE ANALYSIS{eq_str}:"]
    critical = [f for f in findings if f.severity == "critical"]
    warnings = [f for f in findings if f.severity == "warning"]
    infos = [f for f in findings if f.severity == "info"]

    for f in critical:
        lines.append(f"  🔴 CRITICAL: {f.message}")
        if f.recommended_action:
            lines.append(f"     → Action: {f.recommended_action}")
        if f.days_to_failure_estimate:
            lines.append(f"     → Estimated urgency: {f.days_to_failure_estimate} days")
    for f in warnings:
        lines.append(f"  ⚠️  WARNING: {f.message}")
        if f.recommended_action:
            lines.append(f"     → Action: {f.recommended_action}")
    for f in infos:
        lines.append(f"  ℹ️  INFO: {f.message}")

    return "\n".join(lines)
