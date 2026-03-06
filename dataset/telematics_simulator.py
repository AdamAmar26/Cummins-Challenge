"""
telematics_simulator.py — Simulates Cummins Connected Solutions Engine Telemetry

Generates realistic engine telemetry streams with configurable fault injection.
When sensor thresholds are breached, the simulator sends a POST to the
/ingest/telematics endpoint, which automatically creates a service ticket
and runs the full AI pipeline.

This simulates what would happen if the app were integrated with Cummins INSITE
or Cummins Connected Solutions (telematics platform).

Usage:
    # Start backend first, then:
    python dataset/telematics_simulator.py --scenario overheating
    python dataset/telematics_simulator.py --scenario low_oil_pressure
    python dataset/telematics_simulator.py --scenario dpf_loading
    python dataset/telematics_simulator.py --scenario multi_fault
    python dataset/telematics_simulator.py --scenario normal --duration 60

Available scenarios:
    normal, overheating, low_oil_pressure, turbo_fault, dpf_loading, multi_fault
"""
from __future__ import annotations

import argparse
import json
import math
import random
import time
from datetime import datetime, timezone
from typing import Any, Optional

try:
    import requests
    _HAS_REQUESTS = True
except ImportError:
    _HAS_REQUESTS = False
    print("Warning: requests not installed; simulation will print payloads but not send them")


# ---------------------------------------------------------------------------
# Equipment and Location registry
# ---------------------------------------------------------------------------

EQUIPMENT_REGISTRY = [
    {"id": "EQ-KOMATSU-PC800-001", "type": "Mining Excavator", "model": "Komatsu PC800", "engine": "X15"},
    {"id": "EQ-CAT-D11T-042",      "type": "Bulldozer",         "model": "CAT D11T",     "engine": "ISX"},
    {"id": "EQ-VOLVO-FH16-118",    "type": "Semi Truck",        "model": "Volvo FH16",   "engine": "ISX"},
    {"id": "EQ-FREIGHTLINER-CAS-309", "type": "Semi Truck",     "model": "Cascadia",     "engine": "ISX"},
    {"id": "EQ-KENWORTH-T680-221", "type": "Semi Truck",        "model": "T680",         "engine": "X15"},
]

LOCATIONS = [
    "Remote mining site — Powder River Basin, WY",
    "Highway freight — I-80, NE",
    "Construction site — Phoenix, AZ",
    "Agricultural operation — Central Valley, CA",
    "Quarry — Appalachian foothills, KY",
]


# ---------------------------------------------------------------------------
# Sensor state with drift simulation
# ---------------------------------------------------------------------------

class SensorState:
    """Simulates a single sensor with realistic noise and drift."""

    def __init__(self, nominal: float, noise_std: float = 1.0, drift_rate: float = 0.0) -> None:
        self.value = nominal
        self.nominal = nominal
        self.noise_std = noise_std
        self.drift_rate = drift_rate  # units per second

    def step(self, dt: float = 1.0) -> float:
        self.value += self.drift_rate * dt
        self.value += random.gauss(0, self.noise_std)
        return round(self.value, 2)

    def inject_fault(self, target: float, rate: float = 2.0, dt: float = 1.0) -> float:
        """Gradually move toward target value."""
        self.drift_rate = (target - self.value) * rate * dt / max(abs(target - self.value), 0.1)
        return self.step(dt)


# ---------------------------------------------------------------------------
# Scenario definitions
# ---------------------------------------------------------------------------

def _build_scenario(scenario: str) -> dict[str, SensorState]:
    """Build initial sensor states for a given scenario."""
    base = {
        "coolant_temp_c":               SensorState(87,   noise_std=0.5),
        "oil_pressure_kpa":             SensorState(415,  noise_std=5),
        "oil_temp_c":                   SensorState(102,  noise_std=1.0),
        "intake_manifold_pressure_kpa": SensorState(198,  noise_std=3),
        "intake_manifold_temp_c":       SensorState(40,   noise_std=1.0),
        "exhaust_back_pressure_kpa":    SensorState(7,    noise_std=0.5),
        "fuel_rail_pressure_mpa":       SensorState(155,  noise_std=5),
        "fuel_delivery_pressure_kpa":   SensorState(550,  noise_std=10),
        "battery_voltage_v":            SensorState(13.8, noise_std=0.05),
        "engine_speed_rpm":             SensorState(1800, noise_std=20),
        "dpf_soot_load_pct":            SensorState(25,   noise_std=0.1, drift_rate=0),
        "def_level_pct":                SensorState(75,   noise_std=0.05, drift_rate=-0.002),
        "exhaust_gas_temp_c":           SensorState(380,  noise_std=5),
    }

    if scenario == "overheating":
        base["coolant_temp_c"].drift_rate = 0.8  # Rising ~0.8°C/sec
        base["oil_temp_c"].drift_rate = 0.4
        base["exhaust_gas_temp_c"].drift_rate = 2.0

    elif scenario == "low_oil_pressure":
        base["oil_pressure_kpa"].drift_rate = -4.0  # Dropping ~4 kPa/sec
        base["oil_temp_c"].drift_rate = 0.3

    elif scenario == "turbo_fault":
        base["intake_manifold_pressure_kpa"].drift_rate = -2.5
        base["exhaust_back_pressure_kpa"].drift_rate = 0.8
        base["exhaust_gas_temp_c"].drift_rate = 3.0

    elif scenario == "dpf_loading":
        base["dpf_soot_load_pct"].drift_rate = 0.05  # Rising soot load
        base["exhaust_back_pressure_kpa"].drift_rate = 0.3

    elif scenario == "multi_fault":
        base["coolant_temp_c"].drift_rate = 0.6
        base["oil_pressure_kpa"].drift_rate = -3.0
        base["intake_manifold_pressure_kpa"].drift_rate = -1.5
        base["battery_voltage_v"].drift_rate = -0.02

    return base


def _get_fault_codes_for_readings(readings: dict[str, float]) -> list[str]:
    """Determine which fault codes would be active based on current readings."""
    codes = []
    ct = readings.get("coolant_temp_c", 87)
    op = readings.get("oil_pressure_kpa", 415)
    map_p = readings.get("intake_manifold_pressure_kpa", 198)
    dpf = readings.get("dpf_soot_load_pct", 25)
    bv = readings.get("battery_voltage_v", 13.8)
    ebp = readings.get("exhaust_back_pressure_kpa", 7)

    if ct >= 104:
        codes.append("151")
    elif ct >= 97:
        codes.append("146")
    if op <= 138:
        codes.append("415")
    elif op <= 207:
        codes.append("435")
    if map_p <= 100:
        codes.append("125")
    if dpf >= 90:
        codes.append("4335")
    elif dpf >= 75:
        codes.append("3936")
    if ebp >= 35:
        codes.append("2000")
    if bv <= 11.5:
        codes.append("442")
    elif bv <= 12.2:
        codes.append("441")

    return codes


def _generate_issue_text(fault_codes: list[str], readings: dict[str, float], scenario: str) -> str:
    """Generate human-readable issue description from sensor readings."""
    if not fault_codes:
        return f"Telematics alert: sensor readings approaching threshold limits. Scenario: {scenario}."

    parts = []
    if "151" in fault_codes:
        parts.append(f"CRITICAL: Engine coolant temperature at {readings.get('coolant_temp_c', '?')}°C — STOP ENGINE")
    elif "146" in fault_codes:
        parts.append(f"WARNING: Coolant temperature elevated at {readings.get('coolant_temp_c', '?')}°C")
    if "415" in fault_codes:
        parts.append(f"CRITICAL: Oil pressure critically low at {readings.get('oil_pressure_kpa', '?')} kPa")
    elif "435" in fault_codes:
        parts.append(f"WARNING: Oil pressure below normal at {readings.get('oil_pressure_kpa', '?')} kPa")
    if "125" in fault_codes:
        parts.append(f"WARNING: Intake manifold pressure low at {readings.get('intake_manifold_pressure_kpa', '?')} kPa")
    if "4335" in fault_codes:
        parts.append(f"CRITICAL: DPF soot load at {readings.get('dpf_soot_load_pct', '?')}% — forced regeneration required")
    if not parts:
        parts.append(f"Automated telematics alert: fault codes {', '.join(fault_codes)} detected")

    return " | ".join(parts) + f" [auto-generated by telematics at {datetime.now(timezone.utc).strftime('%H:%M:%S UTC')}]"


# ---------------------------------------------------------------------------
# Alarm threshold for auto-ticket creation
# ---------------------------------------------------------------------------

_ALARM_THRESHOLDS: dict[str, tuple[str, float, float]] = {
    # sensor_key: (direction, alarm_value, critical_value)
    "coolant_temp_c":               ("high",  97.0,  104.0),
    "oil_pressure_kpa":             ("low",  207.0,  138.0),
    "intake_manifold_pressure_kpa": ("low",  120.0,  100.0),
    "dpf_soot_load_pct":            ("high",  75.0,   90.0),
    "battery_voltage_v":            ("low",   12.2,   11.5),
    "exhaust_back_pressure_kpa":    ("high",  20.0,   35.0),
}


def _check_alarm(readings: dict[str, float]) -> bool:
    """Returns True if any sensor reading has crossed an alarm threshold."""
    for key, (direction, alarm, _critical) in _ALARM_THRESHOLDS.items():
        val = readings.get(key)
        if val is None:
            continue
        if direction == "high" and val >= alarm:
            return True
        if direction == "low" and val <= alarm:
            return True
    return False


# ---------------------------------------------------------------------------
# Main simulation loop
# ---------------------------------------------------------------------------

def simulate(
    scenario: str = "overheating",
    backend_url: str = "http://localhost:8000",
    equipment_id: Optional[str] = None,
    location: Optional[str] = None,
    duration_sec: int = 120,
    interval_sec: float = 2.0,
    verbose: bool = True,
) -> None:
    equipment = random.choice(EQUIPMENT_REGISTRY)
    if equipment_id:
        matched = [e for e in EQUIPMENT_REGISTRY if e["id"] == equipment_id]
        if matched:
            equipment = matched[0]
    loc = location or random.choice(LOCATIONS)

    sensors = _build_scenario(scenario)
    ticket_sent = False
    t = 0.0
    readings_history: list[dict] = []

    print(f"\n{'='*60}")
    print(f"TELEMATICS SIMULATION")
    print(f"  Equipment: {equipment['id']} ({equipment['model']})")
    print(f"  Engine:    {equipment['engine']}")
    print(f"  Location:  {loc}")
    print(f"  Scenario:  {scenario}")
    print(f"  Duration:  {duration_sec}s at {interval_sec}s intervals")
    print(f"  Backend:   {backend_url}")
    print(f"{'='*60}\n")

    while t < duration_sec:
        readings: dict[str, float] = {}
        for key, sensor in sensors.items():
            readings[key] = sensor.step(interval_sec)

        readings["engine_hours"] = round(5000 + t / 3600, 1)
        readings["timestamp"] = datetime.now(timezone.utc).isoformat()

        if verbose:
            ct = readings.get("coolant_temp_c", 0)
            op = readings.get("oil_pressure_kpa", 0)
            dpf = readings.get("dpf_soot_load_pct", 0)
            print(
                f"t={t:5.0f}s | coolant={ct:5.1f}°C | oil_p={op:5.0f}kPa | dpf={dpf:4.1f}% "
                f"| batt={readings.get('battery_voltage_v',0):.2f}V "
                f"| boost={readings.get('intake_manifold_pressure_kpa',0):.0f}kPa"
            )

        readings_history.append(readings.copy())

        # Auto-ticket creation when alarm threshold breached
        if not ticket_sent and _check_alarm(readings):
            fault_codes = _get_fault_codes_for_readings(readings)
            issue_text = _generate_issue_text(fault_codes, readings, scenario)

            payload = {
                "equipment_id": equipment["id"],
                "equipment_type": equipment["type"],
                "engine_model": equipment["engine"],
                "location_context": loc,
                "issue_text": issue_text,
                "sensor_readings": {k: v for k, v in readings.items() if k != "timestamp"},
                "fault_codes": fault_codes,
                "source": "telematics_auto",
                "simulation_scenario": scenario,
            }

            print(f"\n🚨 ALARM THRESHOLD BREACHED at t={t:.0f}s")
            print(f"   Fault codes: {fault_codes}")
            print(f"   Creating ticket via /ingest/telematics...")

            if _HAS_REQUESTS:
                try:
                    resp = requests.post(
                        f"{backend_url}/ingest/telematics",
                        json=payload,
                        timeout=30,
                    )
                    if resp.status_code in (200, 201):
                        ticket_data = resp.json()
                        print(f"   ✅ Ticket created: {ticket_data.get('ticket_id', '?')}")
                        print(f"   Workflow ID: {ticket_data.get('workflow_id', '?')}")
                        ticket_sent = True
                    else:
                        print(f"   ❌ Failed: {resp.status_code} — {resp.text[:100]}")
                except Exception as exc:
                    print(f"   ❌ Connection failed: {exc}")
            else:
                print(f"\n   Would POST to {backend_url}/ingest/telematics:")
                print(json.dumps(payload, indent=2))
                ticket_sent = True  # Mark as sent so we don't repeat

        time.sleep(interval_sec)
        t += interval_sec

    print(f"\nSimulation complete. {'Ticket auto-created.' if ticket_sent else 'No alarm threshold reached.'}")


# ---------------------------------------------------------------------------
# CLI
# ---------------------------------------------------------------------------

def main() -> None:
    parser = argparse.ArgumentParser(description="Cummins Connected Solutions telematics simulator")
    parser.add_argument("--scenario", default="overheating",
                        choices=["normal", "overheating", "low_oil_pressure", "turbo_fault", "dpf_loading", "multi_fault"],
                        help="Fault injection scenario to simulate")
    parser.add_argument("--backend", default="http://localhost:8000", help="Backend URL")
    parser.add_argument("--equipment", default=None, help="Equipment ID to simulate")
    parser.add_argument("--duration", type=int, default=120, help="Simulation duration in seconds")
    parser.add_argument("--interval", type=float, default=2.0, help="Sample interval in seconds")
    parser.add_argument("--quiet", action="store_true", help="Suppress per-sample output")
    args = parser.parse_args()

    simulate(
        scenario=args.scenario,
        backend_url=args.backend,
        equipment_id=args.equipment,
        duration_sec=args.duration,
        interval_sec=args.interval,
        verbose=not args.quiet,
    )


if __name__ == "__main__":
    main()
