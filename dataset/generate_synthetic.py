"""
Synthetic service ticket generator for the Cummins Challenge demo.

Produces 200+ realistic tickets across multiple engine fault scenarios
(overheating, oil pressure, turbocharger, coolant, electrical, fuel system,
aftertreatment, transmission, multi-system, preventive maintenance, etc.).
All data is entirely synthetic — no real vehicle or customer information.

Usage:
    python dataset/generate_synthetic.py
Outputs:
    dataset/synthetic_tickets.json
"""

import json
import random
import uuid
from datetime import datetime, timedelta
from pathlib import Path

random.seed(42)

LOCATIONS = [
    "Remote construction site — Blue Ridge Mountains, VA",
    "Agricultural field — Central Valley, CA",
    "Mining operation — Powder River Basin, WY",
    "Highway rest stop — I-80, NE",
    "Logging site — Pacific Northwest, OR",
    "Offshore support dock — Gulf of Mexico, TX",
    "Desert construction site — Mojave, CA",
    "Quarry operation — Appalachian foothills, KY",
]

CONNECTIVITY = ["offline", "intermittent", "online"]

TECH_NAMES = [
    "J. Martinez", "R. Thompson", "S. Patel", "D. Kim", "A. Williams",
    "C. Johnson", "M. Davis", "L. Brown", "T. Wilson", "N. Garcia",
]


def random_ticket_id() -> str:
    return f"TKT-{random.randint(10000, 99999)}"


def random_workflow_id() -> str:
    return str(uuid.uuid4())[:8].upper()


def random_timestamp(days_back: int = 14) -> str:
    base = datetime.utcnow() - timedelta(days=days_back)
    offset = timedelta(
        days=random.randint(0, days_back),
        hours=random.randint(0, 23),
        minutes=random.randint(0, 59),
    )
    return (base + offset).isoformat() + "Z"


# ---------------------------------------------------------------------------
# Scenario 1: Engine Overheating (PRIMARY DEMO SCENARIO)
# ---------------------------------------------------------------------------

def gen_overheating_tickets(n: int = 12) -> list:
    tickets = []
    variants = [
        {
            "issue_text": "Engine temperature gauge in red zone. Steam visible from under hood. Engine making knocking noise.",
            "fault_codes": ["151", "195"],
            "coolant_temp_c": random.randint(105, 115),
            "coolant_level": "critically_low",
            "oil_level": "normal",
            "expected_risk": "high",
            "expected_confidence_range": (0.70, 0.85),
        },
        {
            "issue_text": "Overheating warning light on. Coolant temperature rising slowly over last 2 hours of operation.",
            "fault_codes": ["146"],
            "coolant_temp_c": random.randint(97, 104),
            "coolant_level": "low",
            "oil_level": "normal",
            "expected_risk": "medium",
            "expected_confidence_range": (0.65, 0.80),
        },
        {
            "issue_text": "Coolant temperature sensor alarm triggered. No visible steam but gauge showing 103°C.",
            "fault_codes": ["144", "146"],
            "coolant_temp_c": 103,
            "coolant_level": "normal",
            "oil_level": "normal",
            "expected_risk": "medium",
            "expected_confidence_range": (0.55, 0.75),
        },
        {
            "issue_text": "Engine suddenly lost power and coolant alarm triggered at same time. White smoke from exhaust.",
            "fault_codes": ["151", "2375"],
            "coolant_temp_c": 112,
            "coolant_level": "critically_low",
            "oil_level": "normal",
            "oil_color": "milky_brown",
            "expected_risk": "high",
            "expected_confidence_range": (0.80, 0.92),
        },
    ]
    for i in range(n):
        v = random.choice(variants)
        evidence = {
            "coolant_temp_c": v["coolant_temp_c"] + random.randint(-2, 2),
            "fault_codes": v["fault_codes"],
            "coolant_level": v["coolant_level"],
            "oil_level": v.get("oil_level", "normal"),
            "engine_rpm_at_fault": random.choice([800, 1200, 1500, 1800]),
            "ambient_temp_c": random.randint(28, 42),
        }
        if "oil_color" in v:
            evidence["oil_color"] = v["oil_color"]
        tickets.append({
            "ticket_id": random_ticket_id(),
            "workflow_id": random_workflow_id(),
            "scenario": "engine_overheating",
            "issue_text": v["issue_text"],
            "evidence": evidence,
            "location_context": random.choice(LOCATIONS),
            "connectivity_status": random.choice(CONNECTIVITY),
            "assigned_tech": random.choice(TECH_NAMES),
            "priority": "high" if v["expected_risk"] == "high" else "medium",
            "created_at": random_timestamp(),
            "_meta": {
                "expected_risk": v["expected_risk"],
                "expected_confidence_range": v["expected_confidence_range"],
                "scenario_notes": "Primary demo scenario — engine overheating at remote site",
            },
        })
    return tickets


# ---------------------------------------------------------------------------
# Scenario 2: Low Oil Pressure
# ---------------------------------------------------------------------------

def gen_oil_pressure_tickets(n: int = 10) -> list:
    tickets = []
    variants = [
        {
            "issue_text": "Low oil pressure warning light flashing. Engine running rough, unusual tapping noise.",
            "fault_codes": ["415", "143"],
            "oil_pressure_psi": random.randint(8, 18),
            "oil_level": "critically_low",
            "expected_risk": "high",
        },
        {
            "issue_text": "Oil pressure dropped during heavy load operation. Returned to normal at idle.",
            "fault_codes": ["143"],
            "oil_pressure_psi": random.randint(20, 28),
            "oil_level": "low",
            "expected_risk": "medium",
        },
        {
            "issue_text": "Oil pressure sensor alarm. No audible change in engine note.",
            "fault_codes": ["415"],
            "oil_pressure_psi": random.randint(12, 22),
            "oil_level": "normal",
            "expected_risk": "medium",
        },
    ]
    for i in range(n):
        v = random.choice(variants)
        tickets.append({
            "ticket_id": random_ticket_id(),
            "workflow_id": random_workflow_id(),
            "scenario": "low_oil_pressure",
            "issue_text": v["issue_text"],
            "evidence": {
                "oil_pressure_psi": v["oil_pressure_psi"] + random.randint(-2, 2),
                "fault_codes": v["fault_codes"],
                "oil_level": v["oil_level"],
                "oil_color": random.choice(["normal_amber", "dark_brown", "black"]),
                "engine_hours_since_last_service": random.randint(100, 500),
                "coolant_temp_c": random.randint(82, 95),
            },
            "location_context": random.choice(LOCATIONS),
            "connectivity_status": random.choice(CONNECTIVITY),
            "assigned_tech": random.choice(TECH_NAMES),
            "priority": "high" if v["expected_risk"] == "high" else "medium",
            "created_at": random_timestamp(),
            "_meta": {
                "expected_risk": v["expected_risk"],
                "scenario_notes": "Oil pressure failure scenario",
            },
        })
    return tickets


# ---------------------------------------------------------------------------
# Scenario 3: Turbocharger Underboost / Overboost
# ---------------------------------------------------------------------------

def gen_turbocharger_tickets(n: int = 10) -> list:
    tickets = []
    variants = [
        {
            "issue_text": "Engine lacking power. Black smoke from exhaust. Boost pressure lower than normal.",
            "fault_codes": ["125", "3714"],
            "boost_pressure_psi": random.randint(8, 14),
            "exhaust_smoke_color": "black",
            "expected_risk": "medium",
        },
        {
            "issue_text": "Turbocharger whining noise. Intermittent power loss. No fault codes yet.",
            "fault_codes": [],
            "boost_pressure_psi": random.randint(12, 18),
            "exhaust_smoke_color": "blue_grey",
            "expected_risk": "medium",
        },
        {
            "issue_text": "Turbo boost alarm. Engine derated to 60% power automatically. Cannot resume full load.",
            "fault_codes": ["3868", "3714"],
            "boost_pressure_psi": random.randint(28, 38),
            "exhaust_smoke_color": "none",
            "expected_risk": "high",
        },
    ]
    for i in range(n):
        v = random.choice(variants)
        tickets.append({
            "ticket_id": random_ticket_id(),
            "workflow_id": random_workflow_id(),
            "scenario": "turbocharger_fault",
            "issue_text": v["issue_text"],
            "evidence": {
                "boost_pressure_psi": v["boost_pressure_psi"] + random.randint(-1, 1),
                "fault_codes": v["fault_codes"],
                "exhaust_smoke_color": v["exhaust_smoke_color"],
                "air_filter_condition": random.choice(["clean", "dirty", "unknown"]),
                "intercooler_hoses_intact": random.choice([True, False, None]),
                "coolant_temp_c": random.randint(80, 95),
            },
            "location_context": random.choice(LOCATIONS),
            "connectivity_status": random.choice(CONNECTIVITY),
            "assigned_tech": random.choice(TECH_NAMES),
            "priority": "high" if v["expected_risk"] == "high" else "medium",
            "created_at": random_timestamp(),
            "_meta": {
                "expected_risk": v["expected_risk"],
                "scenario_notes": "Turbocharger fault scenario — mining/heavy machinery",
            },
        })
    return tickets


# ---------------------------------------------------------------------------
# Scenario 4: Coolant Leak
# ---------------------------------------------------------------------------

def gen_coolant_leak_tickets(n: int = 10) -> list:
    tickets = []
    variants = [
        {
            "issue_text": "Coolant puddle under engine after overnight parking. No warning lights yet.",
            "fault_codes": [],
            "coolant_level": "slightly_low",
            "leak_visible": True,
            "leak_location": "water_pump_seal",
            "expected_risk": "medium",
        },
        {
            "issue_text": "Coolant temperature rising after 30 min operation. Green fluid dripping from hose connection.",
            "fault_codes": ["146", "195"],
            "coolant_level": "low",
            "leak_visible": True,
            "leak_location": "upper_radiator_hose",
            "expected_risk": "high",
        },
        {
            "issue_text": "Coolant level warning. No visible external leak found. Slight sweet smell from engine.",
            "fault_codes": ["196", "2375"],
            "coolant_level": "critically_low",
            "leak_visible": False,
            "leak_location": "internal_suspected",
            "expected_risk": "high",
        },
    ]
    for i in range(n):
        v = random.choice(variants)
        tickets.append({
            "ticket_id": random_ticket_id(),
            "workflow_id": random_workflow_id(),
            "scenario": "coolant_leak",
            "issue_text": v["issue_text"],
            "evidence": {
                "coolant_level": v["coolant_level"],
                "fault_codes": v["fault_codes"],
                "leak_visible": v["leak_visible"],
                "leak_location": v["leak_location"],
                "coolant_color": random.choice(["green", "orange", "unknown"]),
                "coolant_temp_c": random.randint(85, 105),
                "oil_on_coolant": random.choice([True, False]),
            },
            "location_context": random.choice(LOCATIONS),
            "connectivity_status": random.choice(CONNECTIVITY),
            "assigned_tech": random.choice(TECH_NAMES),
            "priority": "high" if v["expected_risk"] == "high" else "medium",
            "created_at": random_timestamp(),
            "_meta": {
                "expected_risk": v["expected_risk"],
                "scenario_notes": "Coolant leak scenario — agricultural / field site",
            },
        })
    return tickets


# ---------------------------------------------------------------------------
# Scenario 5: Electrical / Battery / Charging Fault
# ---------------------------------------------------------------------------

def gen_electrical_tickets(n: int = 10) -> list:
    tickets = []
    variants = [
        {
            "issue_text": "Battery warning light on. Alternator noise. Electrical accessories flickering.",
            "fault_codes": ["227"],
            "battery_voltage_v": round(random.uniform(11.2, 12.4), 1),
            "expected_risk": "medium",
        },
        {
            "issue_text": "Engine cranks slowly and stalled twice. Battery appears to be draining overnight.",
            "fault_codes": [],
            "battery_voltage_v": round(random.uniform(10.8, 11.5), 1),
            "expected_risk": "medium",
        },
        {
            "issue_text": "ECM fault light ON. Multiple fault codes appearing simultaneously. Engine running erratically.",
            "fault_codes": ["111", "227"],
            "battery_voltage_v": round(random.uniform(10.5, 11.8), 1),
            "expected_risk": "high",
        },
    ]
    for i in range(n):
        v = random.choice(variants)
        tickets.append({
            "ticket_id": random_ticket_id(),
            "workflow_id": random_workflow_id(),
            "scenario": "electrical_fault",
            "issue_text": v["issue_text"],
            "evidence": {
                "battery_voltage_v": v["battery_voltage_v"],
                "fault_codes": v["fault_codes"],
                "alternator_charging": random.choice([True, False, "unknown"]),
                "last_battery_replacement_years": random.randint(2, 6),
                "wiring_visible_damage": random.choice([True, False]),
            },
            "location_context": random.choice(LOCATIONS),
            "connectivity_status": random.choice(CONNECTIVITY),
            "assigned_tech": random.choice(TECH_NAMES),
            "priority": "high" if v["expected_risk"] == "high" else "medium",
            "created_at": random_timestamp(),
            "_meta": {
                "expected_risk": v["expected_risk"],
                "scenario_notes": "Electrical / battery charging fault scenario",
            },
        })
    return tickets


# ---------------------------------------------------------------------------
# Scenario 6: Edge Cases (low-priority, ambiguous, empty fault codes)
# ---------------------------------------------------------------------------

def gen_edge_case_tickets() -> list:
    """
    Edge case tickets for improved evaluation coverage:
      - Low-priority / low-risk issues
      - Conflicting / ambiguous evidence
      - No fault codes (symptom-only diagnosis)
    These improve evaluation coverage and ensure the triage agent handles
    sparse or contradictory inputs gracefully.
    """
    tickets = []

    # --- Low priority / low risk tickets ---
    low_priority_variants = [
        {
            "issue_text": "Minor oil seep noticed at valve cover gasket. No pressure drop or warning lights.",
            "evidence": {"fault_codes": [], "oil_pressure_psi": 45, "oil_level": "normal", "leak_visible": True, "leak_location": "valve_cover_gasket"},
            "expected_risk": "low",
            "priority": "low",
            "notes": "Low priority — cosmetic seep, no operational impact",
        },
        {
            "issue_text": "Slight vibration at idle only. Disappears above 800 rpm. No fault codes.",
            "evidence": {"fault_codes": [], "engine_rpm_at_fault": 600, "vibration_location": "cab_floor", "coolant_temp_c": 88},
            "expected_risk": "low",
            "priority": "low",
            "notes": "Low priority — idle vibration, possibly harmonic",
        },
        {
            "issue_text": "Fuel economy has dropped by approximately 8% over the last month. No alarms.",
            "evidence": {"fault_codes": [], "fuel_efficiency_drop_pct": 8, "air_filter_condition": "dirty", "coolant_temp_c": 86},
            "expected_risk": "low",
            "priority": "low",
            "notes": "Low priority — gradual efficiency decline, no immediate safety risk",
        },
        {
            "issue_text": "Intake air filter service indicator light on. No other warnings.",
            "evidence": {"fault_codes": ["153"], "air_filter_condition": "dirty", "boost_pressure_psi": 20, "coolant_temp_c": 89},
            "expected_risk": "low",
            "priority": "low",
            "notes": "Low priority — scheduled maintenance reminder",
        },
        {
            "issue_text": "Small coolant drip from drain plug after last service. Tightened by tech, monitoring.",
            "evidence": {"fault_codes": [], "coolant_level": "normal", "leak_visible": True, "leak_location": "drain_plug"},
            "expected_risk": "low",
            "priority": "low",
            "notes": "Low priority — minor post-service drip",
        },
    ]

    for v in low_priority_variants:
        tickets.append({
            "ticket_id": random_ticket_id(),
            "workflow_id": random_workflow_id(),
            "scenario": "low_priority_edge_case",
            "issue_text": v["issue_text"],
            "evidence": v["evidence"],
            "location_context": random.choice(LOCATIONS),
            "connectivity_status": random.choice(CONNECTIVITY),
            "assigned_tech": random.choice(TECH_NAMES),
            "priority": v["priority"],
            "created_at": random_timestamp(),
            "_meta": {
                "expected_risk": v["expected_risk"],
                "scenario_notes": v["notes"],
            },
        })

    # --- Conflicting / ambiguous evidence tickets ---
    ambiguous_variants = [
        {
            "issue_text": "Oil pressure alarm triggered but oil level normal and no audible knocking.",
            "evidence": {
                "fault_codes": ["415"],
                "oil_pressure_psi": 35,
                "oil_level": "normal",
                "oil_color": "normal_amber",
                "engine_noise": "none",
                "coolant_temp_c": 90,
            },
            "expected_risk": "medium",
            "notes": "Ambiguous — fault code says low pressure but measured pressure is normal (sensor fault?)",
        },
        {
            "issue_text": "Coolant temperature sensor alarm but coolant feels cool to touch and no steam.",
            "evidence": {
                "fault_codes": ["144"],
                "coolant_temp_c": 72,
                "coolant_level": "normal",
                "steam_visible": False,
                "ambient_temp_c": 22,
            },
            "expected_risk": "low",
            "notes": "Ambiguous — sensor voltage high but actual temperature low, suggests sensor fault not overheating",
        },
        {
            "issue_text": "Multiple fault codes appearing after heavy rain event. Codes clear after engine restart.",
            "evidence": {
                "fault_codes": ["111", "227", "285"],
                "battery_voltage_v": 12.8,
                "wiring_visible_damage": False,
                "recent_event": "heavy_rain_water_ingress_suspected",
                "codes_persistent": False,
            },
            "expected_risk": "medium",
            "notes": "Ambiguous — multiple critical-looking codes but intermittent (moisture ingress)",
        },
    ]

    for v in ambiguous_variants:
        tickets.append({
            "ticket_id": random_ticket_id(),
            "workflow_id": random_workflow_id(),
            "scenario": "ambiguous_evidence",
            "issue_text": v["issue_text"],
            "evidence": v["evidence"],
            "location_context": random.choice(LOCATIONS),
            "connectivity_status": random.choice(CONNECTIVITY),
            "assigned_tech": random.choice(TECH_NAMES),
            "priority": "medium",
            "created_at": random_timestamp(),
            "_meta": {
                "expected_risk": v["expected_risk"],
                "scenario_notes": v["notes"],
            },
        })

    # --- No fault codes (symptom-only diagnosis) ---
    no_codes_variants = [
        {
            "issue_text": "Engine makes loud clattering sound at startup for 5-10 seconds then quietens.",
            "evidence": {"fault_codes": [], "oil_level": "low", "oil_color": "black", "engine_hours_since_last_service": 480},
            "expected_risk": "high",
            "notes": "No fault codes — cold startup clatter with low/degraded oil suggests bearing wear risk",
        },
        {
            "issue_text": "Engine runs rough at low RPM. Slight black smoke. No codes on ECM panel.",
            "evidence": {"fault_codes": [], "exhaust_smoke_color": "black", "engine_rpm_at_fault": 800, "air_filter_condition": "unknown"},
            "expected_risk": "medium",
            "notes": "No fault codes — rich mixture symptom, multiple possible causes",
        },
        {
            "issue_text": "Intermittent stalling during operation. Tech cannot reproduce fault in workshop.",
            "evidence": {"fault_codes": [], "stall_frequency": "once_per_day", "fuel_level": "quarter_tank", "ambient_temp_c": 36},
            "expected_risk": "medium",
            "notes": "No fault codes — intermittent stall, possibly fuel starvation at low tank level in heat",
        },
    ]

    for v in no_codes_variants:
        tickets.append({
            "ticket_id": random_ticket_id(),
            "workflow_id": random_workflow_id(),
            "scenario": "no_fault_codes",
            "issue_text": v["issue_text"],
            "evidence": v["evidence"],
            "location_context": random.choice(LOCATIONS),
            "connectivity_status": random.choice(CONNECTIVITY),
            "assigned_tech": random.choice(TECH_NAMES),
            "priority": "medium" if v["expected_risk"] != "high" else "high",
            "created_at": random_timestamp(),
            "_meta": {
                "expected_risk": v["expected_risk"],
                "scenario_notes": v["notes"],
            },
        })

    return tickets


# ---------------------------------------------------------------------------
# Main
# ---------------------------------------------------------------------------

def gen_fuel_system_tickets(n: int = 12) -> list:
    tickets = []
    variants = [
        {
            "issue_text": "Engine stalling under load. Fuel pressure dropping below spec during acceleration.",
            "fault_codes": ["559", "2634"],
            "fuel_pressure_psi": random.randint(18, 28),
            "fuel_filter_condition": "clogged",
            "expected_risk": "high",
        },
        {
            "issue_text": "Hard starting in cold weather. Cranks for 10+ seconds before catching. Black smoke on startup.",
            "fault_codes": ["559"],
            "fuel_pressure_psi": random.randint(25, 35),
            "fuel_filter_condition": "dirty",
            "expected_risk": "medium",
        },
        {
            "issue_text": "Fuel economy significantly worse. No fault codes but injectors may be leaking.",
            "fault_codes": [],
            "fuel_pressure_psi": random.randint(30, 40),
            "fuel_filter_condition": "clean",
            "expected_risk": "medium",
        },
        {
            "issue_text": "Fuel rail pressure fault. Engine derated. White smoke from exhaust under load.",
            "fault_codes": ["157", "559", "2634"],
            "fuel_pressure_psi": random.randint(10, 20),
            "fuel_filter_condition": "clean",
            "expected_risk": "high",
        },
    ]
    for _ in range(n):
        v = random.choice(variants)
        tickets.append({
            "ticket_id": random_ticket_id(),
            "workflow_id": random_workflow_id(),
            "scenario": "fuel_system_fault",
            "issue_text": v["issue_text"],
            "evidence": {
                "fuel_pressure_psi": v["fuel_pressure_psi"] + random.randint(-3, 3),
                "fault_codes": v["fault_codes"],
                "fuel_filter_condition": v["fuel_filter_condition"],
                "fuel_type": random.choice(["diesel_ulsd", "diesel_b20", "unknown"]),
                "engine_hours_since_last_service": random.randint(50, 600),
                "coolant_temp_c": random.randint(78, 95),
            },
            "location_context": random.choice(LOCATIONS),
            "connectivity_status": random.choice(CONNECTIVITY),
            "assigned_tech": random.choice(TECH_NAMES),
            "priority": "high" if v["expected_risk"] == "high" else "medium",
            "created_at": random_timestamp(),
            "_meta": {
                "expected_risk": v["expected_risk"],
                "scenario_notes": "Fuel system fault — injector/pump/rail pressure issues",
            },
        })
    return tickets


def gen_exhaust_aftertreatment_tickets(n: int = 12) -> list:
    tickets = []
    variants = [
        {
            "issue_text": "DPF regeneration light on continuously. Engine derated to 75% power. Exhaust back-pressure high.",
            "fault_codes": ["3936", "4094"],
            "exhaust_back_pressure_kpa": random.randint(20, 35),
            "dpf_soot_load_pct": random.randint(85, 100),
            "expected_risk": "high",
        },
        {
            "issue_text": "DEF warning light on. Engine will derate in 50 miles. DEF tank appears full.",
            "fault_codes": ["3868"],
            "exhaust_back_pressure_kpa": random.randint(8, 15),
            "dpf_soot_load_pct": random.randint(30, 50),
            "expected_risk": "medium",
        },
        {
            "issue_text": "SCR efficiency below threshold. NOx levels elevated. No visible exhaust issues.",
            "fault_codes": ["4094"],
            "exhaust_back_pressure_kpa": random.randint(10, 20),
            "dpf_soot_load_pct": random.randint(40, 70),
            "expected_risk": "medium",
        },
        {
            "issue_text": "EGR valve stuck open. Engine running rough at idle. Excessive soot buildup visible.",
            "fault_codes": ["2272"],
            "exhaust_back_pressure_kpa": random.randint(12, 25),
            "dpf_soot_load_pct": random.randint(60, 90),
            "expected_risk": "high",
        },
    ]
    for _ in range(n):
        v = random.choice(variants)
        tickets.append({
            "ticket_id": random_ticket_id(),
            "workflow_id": random_workflow_id(),
            "scenario": "exhaust_aftertreatment",
            "issue_text": v["issue_text"],
            "evidence": {
                "exhaust_back_pressure_kpa": v["exhaust_back_pressure_kpa"] + random.randint(-2, 2),
                "dpf_soot_load_pct": v["dpf_soot_load_pct"],
                "fault_codes": v["fault_codes"],
                "def_level_pct": random.randint(10, 95),
                "exhaust_temp_c": random.randint(250, 550),
                "coolant_temp_c": random.randint(82, 96),
            },
            "location_context": random.choice(LOCATIONS),
            "connectivity_status": random.choice(CONNECTIVITY),
            "assigned_tech": random.choice(TECH_NAMES),
            "priority": "high" if v["expected_risk"] == "high" else "medium",
            "created_at": random_timestamp(),
            "_meta": {
                "expected_risk": v["expected_risk"],
                "scenario_notes": "Exhaust aftertreatment — DPF/SCR/EGR faults",
            },
        })
    return tickets


def gen_transmission_drivetrain_tickets(n: int = 10) -> list:
    tickets = []
    variants = [
        {
            "issue_text": "Transmission shudder during gear shifts. Harsh engagement from 2nd to 3rd gear.",
            "fault_codes": [],
            "trans_temp_c": random.randint(95, 120),
            "expected_risk": "medium",
        },
        {
            "issue_text": "Vehicle will not move in gear. Transmission fluid dark and smells burnt.",
            "fault_codes": [],
            "trans_temp_c": random.randint(120, 145),
            "expected_risk": "high",
        },
        {
            "issue_text": "Driveline vibration at highway speed. Gets worse above 55 mph.",
            "fault_codes": [],
            "trans_temp_c": random.randint(80, 95),
            "expected_risk": "medium",
        },
    ]
    for _ in range(n):
        v = random.choice(variants)
        tickets.append({
            "ticket_id": random_ticket_id(),
            "workflow_id": random_workflow_id(),
            "scenario": "transmission_drivetrain",
            "issue_text": v["issue_text"],
            "evidence": {
                "fault_codes": v["fault_codes"],
                "trans_fluid_temp_c": v["trans_temp_c"] + random.randint(-3, 3),
                "trans_fluid_color": random.choice(["red_clean", "dark_brown", "burnt"]),
                "trans_fluid_level": random.choice(["normal", "low", "critically_low"]),
                "mileage_km": random.randint(80000, 350000),
                "coolant_temp_c": random.randint(82, 95),
            },
            "location_context": random.choice(LOCATIONS),
            "connectivity_status": random.choice(CONNECTIVITY),
            "assigned_tech": random.choice(TECH_NAMES),
            "priority": "high" if v["expected_risk"] == "high" else "medium",
            "created_at": random_timestamp(),
            "_meta": {
                "expected_risk": v["expected_risk"],
                "scenario_notes": "Transmission/drivetrain fault scenario",
            },
        })
    return tickets


def gen_multi_system_failure_tickets(n: int = 8) -> list:
    """Complex tickets where multiple systems fail simultaneously — hardest for AI to triage."""
    tickets = []
    variants = [
        {
            "issue_text": "Engine overheating AND low oil pressure simultaneously. Multiple alarms. White smoke and knocking noise.",
            "fault_codes": ["151", "415", "143"],
            "coolant_temp_c": 112,
            "oil_pressure_psi": 12,
            "expected_risk": "high",
            "notes": "Multi-system: cooling + lubrication failure — possible head gasket",
        },
        {
            "issue_text": "Electrical system fault with simultaneous turbo underboost. Engine derated. Battery voltage fluctuating.",
            "fault_codes": ["111", "227", "3714"],
            "battery_voltage_v": 11.2,
            "boost_pressure_psi": 10,
            "expected_risk": "high",
            "notes": "Multi-system: electrical + turbo — ECM power issue affecting turbo control",
        },
        {
            "issue_text": "Coolant leak detected along with DPF regeneration failure. Engine overheating during forced regen.",
            "fault_codes": ["146", "3936", "195"],
            "coolant_temp_c": 108,
            "dpf_soot_load_pct": 95,
            "expected_risk": "high",
            "notes": "Multi-system: cooling + exhaust — thermal overload during regen",
        },
    ]
    for _ in range(n):
        v = random.choice(variants)
        evidence = {"fault_codes": v["fault_codes"]}
        for key in ("coolant_temp_c", "oil_pressure_psi", "battery_voltage_v", "boost_pressure_psi", "dpf_soot_load_pct"):
            if key in v:
                evidence[key] = v[key]
        evidence["engine_hours"] = random.randint(1000, 15000)
        evidence["ambient_temp_c"] = random.randint(25, 42)
        tickets.append({
            "ticket_id": random_ticket_id(),
            "workflow_id": random_workflow_id(),
            "scenario": "multi_system_failure",
            "issue_text": v["issue_text"],
            "evidence": evidence,
            "location_context": random.choice(LOCATIONS),
            "connectivity_status": random.choice(CONNECTIVITY),
            "assigned_tech": random.choice(TECH_NAMES),
            "priority": "high",
            "created_at": random_timestamp(),
            "_meta": {
                "expected_risk": v["expected_risk"],
                "scenario_notes": v["notes"],
            },
        })
    return tickets


def gen_preventive_maintenance_tickets(n: int = 8) -> list:
    """Low-risk scheduled maintenance tickets — the AI should not escalate these."""
    tickets = []
    variants = [
        {
            "issue_text": "Scheduled 500-hour service due. Oil change and filter replacement needed.",
            "fault_codes": [],
            "expected_risk": "low",
        },
        {
            "issue_text": "Coolant flush due per maintenance schedule. No symptoms observed.",
            "fault_codes": [],
            "expected_risk": "low",
        },
        {
            "issue_text": "Air filter replacement due. Slight restriction noted but within tolerance.",
            "fault_codes": ["153"],
            "expected_risk": "low",
        },
        {
            "issue_text": "Valve adjustment check at 2000 hours. No unusual noises or performance issues.",
            "fault_codes": [],
            "expected_risk": "low",
        },
    ]
    for _ in range(n):
        v = random.choice(variants)
        tickets.append({
            "ticket_id": random_ticket_id(),
            "workflow_id": random_workflow_id(),
            "scenario": "preventive_maintenance",
            "issue_text": v["issue_text"],
            "evidence": {
                "fault_codes": v["fault_codes"],
                "engine_hours": random.randint(400, 8000),
                "oil_level": "normal",
                "coolant_temp_c": random.randint(78, 88),
                "oil_pressure_psi": random.randint(35, 50),
            },
            "location_context": random.choice(LOCATIONS),
            "connectivity_status": random.choice(CONNECTIVITY),
            "assigned_tech": random.choice(TECH_NAMES),
            "priority": "low",
            "created_at": random_timestamp(),
            "_meta": {
                "expected_risk": v["expected_risk"],
                "scenario_notes": "Preventive maintenance — should NOT escalate",
            },
        })
    return tickets


# ---------------------------------------------------------------------------
# Scenario 7: DPF / Aftertreatment Regen Failures (detailed)
# ---------------------------------------------------------------------------

EQUIPMENT_IDS = [
    "EQ-KOMATSU-PC800-001", "EQ-CAT-D11T-042", "EQ-VOLVO-FH16-118",
    "EQ-FREIGHTLINER-CAS-309", "EQ-KENWORTH-T680-221", "EQ-PETERBILT-579-087",
    "EQ-JOHN-DEERE-9620R-004", "EQ-CASE-IH-MX340-077", "EQ-LIEBHERR-T264-011",
]


def random_equipment_id() -> str:
    return random.choice(EQUIPMENT_IDS)


def gen_dpf_regen_tickets(n: int = 30) -> list:
    tickets = []
    variants = [
        {
            "issue_text": "DPF regen inhibited alarm. Vehicle has been operating in stop-and-go city cycle for 3 weeks without completing a full regeneration. Soot load at 92%.",
            "fault_codes": ["4335", "3936"],
            "dpf_soot_load_pct": random.randint(88, 98),
            "regen_inhibit_reason": "duty_cycle_too_short",
            "expected_risk": "high",
            "expected_root_cause": "DPF soot accumulation due to insufficient duty cycle for passive regen; forced regen required",
            "expected_safety_notes": ["Fire risk during forced regen in enclosed space", "Do not park over dry vegetation during regen"],
        },
        {
            "issue_text": "DPF forced regeneration started but aborted at 40% completion. Engine reverted to derate mode. Same code cleared and returned 3 times today.",
            "fault_codes": ["4334", "4335"],
            "dpf_soot_load_pct": random.randint(85, 95),
            "regen_inhibit_reason": "temp_too_low",
            "expected_risk": "high",
            "expected_root_cause": "DOC not reaching light-off temperature; possible DOC catalyst degradation",
            "expected_safety_notes": ["Complete regen before resuming heavy load operation"],
        },
        {
            "issue_text": "DEF warning active. DEF tank shows 5% but has not moved in 200 miles. DEF dosing injector possibly stuck closed.",
            "fault_codes": ["6595", "6596", "3226"],
            "def_level_pct": 5,
            "nox_efficiency_pct": 45,
            "expected_risk": "high",
            "expected_root_cause": "DEF dosing injector failure; SCR NOx conversion at 45% — inducement imminent",
            "expected_safety_notes": ["EPA inducement will restrict vehicle to 5 mph if not corrected within legal timeframe"],
        },
        {
            "issue_text": "DEF quality fault after refill at non-certified supplier. SCR NOx conversion dropping. Service inducement in 50 hours.",
            "fault_codes": ["4094", "3226"],
            "def_quality_code": "diluted_detected",
            "expected_risk": "medium",
            "expected_root_cause": "Diluted or contaminated DEF (wrong concentration); flush and refill with certified DEF",
            "expected_safety_notes": ["Use only ISO 22241-1 certified DEF (32.5% urea solution)"],
        },
        {
            "issue_text": "EGR cooler appears to be leaking coolant into the exhaust stream. White smoke with sweet smell. DPF soot rising unusually fast.",
            "fault_codes": ["545", "3720"],
            "coolant_consumption_liters_per_100km": 0.8,
            "white_smoke": True,
            "expected_risk": "high",
            "expected_root_cause": "EGR cooler internal leak; coolant entering exhaust contaminates DPF and SCR catalyst",
            "expected_safety_notes": ["Coolant in DPF can cause catastrophic DPF damage if heated during regen", "Stop regen; repair EGR cooler first"],
        },
    ]
    for _ in range(n):
        v = random.choice(variants)
        evidence = {"fault_codes": v["fault_codes"]}
        for k in ("dpf_soot_load_pct", "def_level_pct", "nox_efficiency_pct",
                  "coolant_consumption_liters_per_100km", "white_smoke", "def_quality_code",
                  "regen_inhibit_reason"):
            if k in v:
                evidence[k] = v[k]
        evidence.update({
            "exhaust_back_pressure_kpa": random.randint(18, 55),
            "exhaust_temp_c": random.randint(300, 620),
            "coolant_temp_c": random.randint(82, 102),
            "engine_hours": random.randint(500, 18000),
        })
        tickets.append({
            "ticket_id": random_ticket_id(),
            "workflow_id": random_workflow_id(),
            "equipment_id": random_equipment_id(),
            "scenario": "dpf_regen_failure",
            "issue_text": v["issue_text"],
            "evidence": evidence,
            "location_context": random.choice(LOCATIONS),
            "connectivity_status": random.choice(CONNECTIVITY),
            "assigned_tech": random.choice(TECH_NAMES),
            "priority": "high" if v["expected_risk"] == "high" else "medium",
            "created_at": random_timestamp(days_back=30),
            "_meta": {
                "expected_risk": v["expected_risk"],
                "expected_root_cause": v.get("expected_root_cause", ""),
                "expected_safety_notes": v.get("expected_safety_notes", []),
                "scenario_notes": "DPF/SCR/DEF aftertreatment regen failure scenarios",
            },
        })
    return tickets


# ---------------------------------------------------------------------------
# Scenario 8: Intermittent / Phantom Faults
# ---------------------------------------------------------------------------

def gen_intermittent_fault_tickets(n: int = 25) -> list:
    tickets = []
    variants = [
        {
            "issue_text": "Oil pressure warning appeared briefly at idle, then disappeared. Code 415 stored but not active. Tech cannot reproduce under normal testing.",
            "fault_codes": ["415"],
            "fault_active": False,
            "oil_pressure_psi_at_fault": 18,
            "oil_pressure_psi_now": 42,
            "expected_risk": "medium",
            "expected_root_cause": "Intermittent oil pressure — possible faulty sensor, worn pump, or oil aeration under specific conditions",
            "expected_safety_notes": ["Intermittent low oil pressure can precede complete pump failure; monitor closely"],
        },
        {
            "issue_text": "Coolant temp alarm triggers once per day, code 151 stored, but engine appears fine when inspected. Pattern: occurs after 4+ hours of continuous operation.",
            "fault_codes": ["151"],
            "fault_active": False,
            "coolant_temp_at_fault": 107,
            "coolant_temp_now": 88,
            "occurrence_pattern": "after_4h_continuous",
            "expected_risk": "medium",
            "expected_root_cause": "Possible thermostat sticking; coolant restriction in one circuit only visible under sustained thermal load",
            "expected_safety_notes": ["Intermittent STOP ENGINE codes should never be ignored; schedule teardown inspection"],
        },
        {
            "issue_text": "Fault code 234 (overspeed) stored 6 times in last 30 days. No operator reports consistent overspeed events. Engine governor appears functional.",
            "fault_codes": ["234"],
            "fault_active": False,
            "overspeed_events_30d": 6,
            "expected_risk": "medium",
            "expected_root_cause": "Possible speed sensor signal noise (EMI interference from nearby electrical equipment); check sensor wiring routing",
            "expected_safety_notes": ["Verify flywheel ring gear condition; phantom overspeed codes can mask genuine events"],
        },
        {
            "issue_text": "Vehicle intermittently loses power under load — no codes stored. Driver reports it feels like 'the throttle drops to idle for 2 seconds' then recovers.",
            "fault_codes": [],
            "fault_active": False,
            "power_loss_duration_sec": 2,
            "occurrence_frequency": "3_times_per_shift",
            "expected_risk": "medium",
            "expected_root_cause": "Possible accelerator pedal sensor intermittent open; fuel supply interruption; or CAN message timeout from transmission",
            "expected_safety_notes": ["Safety concern: sudden power loss in traffic or on grade"],
        },
        {
            "issue_text": "Code 111 (ECM critical failure) appears after water fording operation. Clears on dry restart. Connector J2 shows signs of moisture.",
            "fault_codes": ["111"],
            "fault_active": False,
            "moisture_ingress": True,
            "connector_affected": "ECM_J2",
            "expected_risk": "medium",
            "expected_root_cause": "Water ingress at ECM connector J2 causing intermittent internal faults; seal connector, apply dielectric grease",
            "expected_safety_notes": ["Confirm ECM memory integrity; check for corrupted calibration data"],
        },
    ]
    for _ in range(n):
        v = random.choice(variants)
        evidence = {"fault_codes": v["fault_codes"], "fault_active": v["fault_active"]}
        for k in ("oil_pressure_psi_at_fault", "oil_pressure_psi_now", "coolant_temp_at_fault",
                  "coolant_temp_now", "occurrence_pattern", "overspeed_events_30d",
                  "power_loss_duration_sec", "occurrence_frequency", "moisture_ingress",
                  "connector_affected"):
            if k in v:
                evidence[k] = v[k]
        evidence.update({
            "engine_hours": random.randint(1000, 20000),
            "coolant_temp_c": random.randint(82, 95),
            "battery_voltage_v": round(random.uniform(13.2, 14.2), 1),
        })
        tickets.append({
            "ticket_id": random_ticket_id(),
            "workflow_id": random_workflow_id(),
            "equipment_id": random_equipment_id(),
            "scenario": "intermittent_phantom_fault",
            "issue_text": v["issue_text"],
            "evidence": evidence,
            "location_context": random.choice(LOCATIONS),
            "connectivity_status": random.choice(CONNECTIVITY),
            "assigned_tech": random.choice(TECH_NAMES),
            "priority": "medium",
            "created_at": random_timestamp(days_back=30),
            "_meta": {
                "expected_risk": v["expected_risk"],
                "expected_root_cause": v.get("expected_root_cause", ""),
                "expected_safety_notes": v.get("expected_safety_notes", []),
                "scenario_notes": "Intermittent/phantom fault — difficult diagnostic scenario",
            },
        })
    return tickets


# ---------------------------------------------------------------------------
# Scenario 9: Environmental Edge Cases
# ---------------------------------------------------------------------------

def gen_environmental_tickets(n: int = 30) -> list:
    tickets = []
    variants = [
        {
            "issue_text": "Engine cranks but will not start. Temperature is -32°C. DEF frozen solid. Battery at 60% cold cranking amps. No fault codes stored yet.",
            "fault_codes": ["6601"],
            "ambient_temp_c": -32,
            "condition": "extreme_cold_start",
            "def_frozen": True,
            "battery_soh_pct": 60,
            "expected_risk": "medium",
            "expected_root_cause": "Cold soak start failure — DEF frozen, battery capacity reduced, increased oil viscosity; requires block heater, battery warmup, DEF thaw",
            "expected_safety_notes": ["Do not attempt forced starts; risk of starter motor damage", "Allow 2+ hours preheat with block heater"],
        },
        {
            "issue_text": "Operating at 4,200 meters altitude. Engine derated aggressively. Black smoke. Boost pressure reading normally but actual combustion visibly poor.",
            "fault_codes": ["125"],
            "altitude_m": 4200,
            "ambient_pressure_kpa": 60,
            "ambient_temp_c": 8,
            "expected_risk": "medium",
            "expected_root_cause": "High altitude air density reduction causing fueling/boost mismatch; engine requires altitude derating recalibration",
            "expected_safety_notes": ["Do not override derate at altitude; risk of overheating"],
        },
        {
            "issue_text": "Dust ingestion fault. Air filter indicator red. Operating in open-cut mine. Engine power gradually declining over 8-hour shift.",
            "fault_codes": ["153"],
            "ambient_dust_level": "extreme",
            "air_filter_condition": "saturated",
            "filter_hours_since_last_change": 12,
            "expected_risk": "medium",
            "expected_root_cause": "Extreme dust environment causing rapid air filter plugging; need pre-cleaner installation and 4-hour filter service interval",
            "expected_safety_notes": ["Continued operation risks turbo damage and cylinder scoring"],
        },
        {
            "issue_text": "Engine running rich and producing heavy black smoke during operation in 46°C ambient. Intake manifold temperature at 82°C.",
            "fault_codes": ["155"],
            "ambient_temp_c": 46,
            "intake_manifold_temp_c": 82,
            "expected_risk": "high",
            "expected_root_cause": "Extreme ambient heat causing charge air cooler to lose effectiveness; intake temp exceeds derate threshold",
            "expected_safety_notes": ["Reduce load; allow engine to cool; check for restricted airflow around radiator"],
        },
        {
            "issue_text": "Engine coolant boiling over. Operating at sea level but water content in coolant too high (no antifreeze). Coolant temp showing 98°C at pressure cap.",
            "fault_codes": ["146", "265"],
            "coolant_temp_c": 98,
            "coolant_antifreeze_concentration_pct": 10,
            "expected_risk": "high",
            "expected_root_cause": "Inadequate coolant mixture (10% antifreeze vs required 33–50%); low boiling point causing vapor lock and pressure spikes",
            "expected_safety_notes": ["Do not remove pressure cap on hot engine; risk of severe burn injury"],
        },
        {
            "issue_text": "Engine ran fine in cold workshop but went into derate immediately after moving to outdoor site at -18°C. DEF crystallization visible at injector nozzle.",
            "fault_codes": ["6595", "6601"],
            "ambient_temp_c": -18,
            "def_crystallization": True,
            "expected_risk": "medium",
            "expected_root_cause": "DEF crystallization at injector tip from rapid temperature cycling; injector clogged; clean with warm distilled water",
            "expected_safety_notes": ["Never use hot water or open flame to thaw DEF system components"],
        },
    ]
    for _ in range(n):
        v = random.choice(variants)
        evidence = {"fault_codes": v["fault_codes"]}
        for k in ("ambient_temp_c", "altitude_m", "ambient_pressure_kpa", "air_filter_condition",
                  "filter_hours_since_last_change", "intake_manifold_temp_c", "coolant_temp_c",
                  "coolant_antifreeze_concentration_pct", "ambient_dust_level", "def_frozen",
                  "battery_soh_pct", "def_crystallization", "condition"):
            if k in v:
                evidence[k] = v[k]
        evidence.update({"engine_hours": random.randint(200, 12000)})
        tickets.append({
            "ticket_id": random_ticket_id(),
            "workflow_id": random_workflow_id(),
            "equipment_id": random_equipment_id(),
            "scenario": "environmental_edge_case",
            "issue_text": v["issue_text"],
            "evidence": evidence,
            "location_context": random.choice(LOCATIONS),
            "connectivity_status": random.choice(CONNECTIVITY),
            "assigned_tech": random.choice(TECH_NAMES),
            "priority": "high" if v["expected_risk"] == "high" else "medium",
            "created_at": random_timestamp(days_back=30),
            "_meta": {
                "expected_risk": v["expected_risk"],
                "expected_root_cause": v.get("expected_root_cause", ""),
                "expected_safety_notes": v.get("expected_safety_notes", []),
                "scenario_notes": "Environmental edge case — extreme temperature, altitude, dust",
            },
        })
    return tickets


# ---------------------------------------------------------------------------
# Scenario 10: Contradictory Evidence (sensor fault masking real condition)
# ---------------------------------------------------------------------------

def gen_contradictory_evidence_tickets(n: int = 20) -> list:
    tickets = []
    variants = [
        {
            "issue_text": "Critical low oil pressure code 415 active but tech measured 48 psi with manual gauge. Oil level full. Engine sounds completely normal with no bearing noise.",
            "fault_codes": ["415", "141"],
            "oil_pressure_code_reading_psi": 0,
            "oil_pressure_manual_gauge_psi": 48,
            "oil_level": "normal",
            "engine_noise": "none",
            "expected_risk": "low",
            "expected_root_cause": "Oil pressure sensor failure (open circuit code 141 confirms); actual oil pressure normal at 48 psi; replace sensor",
            "expected_safety_notes": ["Verify by replacing sensor before returning to service; do not rely solely on dashboard gauge"],
        },
        {
            "issue_text": "Code 151 STOP ENGINE stored but coolant temp reading 78°C — well within normal. No steam, no overheating symptoms. Code appeared once and did not return.",
            "fault_codes": ["151", "144"],
            "coolant_temp_c": 78,
            "steam_visible": False,
            "code_occurrences_today": 1,
            "expected_risk": "low",
            "expected_root_cause": "Faulty coolant temperature sensor (code 144 voltage high confirms shorted sensor); one-time spike tripped protection; replace ECT sensor",
            "expected_safety_notes": ["Must replace sensor before dismissing; if sensor fails closed, actual overheating could be masked"],
        },
        {
            "issue_text": "Engine has code 263 for low fuel rail pressure but fuel pressure measured with test gauge shows 28,000 psi — 15% above spec. Smoke normal, no power loss.",
            "fault_codes": ["263", "255"],
            "fuel_rail_pressure_code_mpa": 45,
            "fuel_rail_pressure_measured_mpa": 190,
            "exhaust_smoke": "none",
            "expected_risk": "low",
            "expected_root_cause": "Fuel rail pressure sensor shorted high (code 255 confirms); measured pressure normal; replace sensor",
            "expected_safety_notes": ["Confirm sensor calibration before release; actual high rail pressure (>220 MPa) is dangerous"],
        },
        {
            "issue_text": "Turbo code 3868 for overboost but actual boost measured at 18 psi — 20% below spec. No black smoke, no power loss, no audible turbo noise.",
            "fault_codes": ["3868", "122"],
            "boost_pressure_code_kpa": 380,
            "boost_pressure_measured_kpa": 124,
            "exhaust_smoke": "none",
            "expected_risk": "low",
            "expected_root_cause": "MAP sensor shorted high (code 122 confirms); measured boost normal to low; replace MAP sensor; check for boost leaks",
            "expected_safety_notes": ["Inspect for boost leaks even if sensor faulty — possible concurrent issue"],
        },
    ]
    for _ in range(n):
        v = random.choice(variants)
        evidence = {"fault_codes": v["fault_codes"]}
        for k in ("oil_pressure_code_reading_psi", "oil_pressure_manual_gauge_psi", "oil_level",
                  "engine_noise", "coolant_temp_c", "steam_visible", "code_occurrences_today",
                  "fuel_rail_pressure_code_mpa", "fuel_rail_pressure_measured_mpa", "exhaust_smoke",
                  "boost_pressure_code_kpa", "boost_pressure_measured_kpa"):
            if k in v:
                evidence[k] = v[k]
        evidence.update({"engine_hours": random.randint(500, 15000)})
        tickets.append({
            "ticket_id": random_ticket_id(),
            "workflow_id": random_workflow_id(),
            "equipment_id": random_equipment_id(),
            "scenario": "contradictory_evidence",
            "issue_text": v["issue_text"],
            "evidence": evidence,
            "location_context": random.choice(LOCATIONS),
            "connectivity_status": random.choice(CONNECTIVITY),
            "assigned_tech": random.choice(TECH_NAMES),
            "priority": "medium",
            "created_at": random_timestamp(days_back=30),
            "_meta": {
                "expected_risk": v["expected_risk"],
                "expected_root_cause": v.get("expected_root_cause", ""),
                "expected_safety_notes": v.get("expected_safety_notes", []),
                "scenario_notes": "Contradictory evidence — sensor fault masking real condition; tests agent reasoning quality",
            },
        })
    return tickets


# ---------------------------------------------------------------------------
# Scenario 11: Repeat Offender (same engine, recurring fault)
# ---------------------------------------------------------------------------

def gen_repeat_offender_tickets(n: int = 20) -> list:
    tickets = []
    repeat_engines = [
        {"equipment_id": "EQ-FREIGHTLINER-CAS-309", "chronic_code": "3936", "fault": "DPF soot", "visits": 4},
        {"equipment_id": "EQ-KENWORTH-T680-221",    "chronic_code": "415",  "fault": "low oil pressure", "visits": 3},
        {"equipment_id": "EQ-VOLVO-FH16-118",       "chronic_code": "146",  "fault": "coolant overheating", "visits": 5},
        {"equipment_id": "EQ-CAT-D11T-042",         "chronic_code": "263",  "fault": "low fuel rail pressure", "visits": 3},
    ]
    for _ in range(n):
        engine = random.choice(repeat_engines)
        visit_num = random.randint(2, engine["visits"])
        tickets.append({
            "ticket_id": random_ticket_id(),
            "workflow_id": random_workflow_id(),
            "equipment_id": engine["equipment_id"],
            "scenario": "repeat_offender",
            "issue_text": (
                f"REPEAT VISIT #{visit_num}: Same equipment {engine['equipment_id']} returning for "
                f"{engine['fault']} (code {engine['chronic_code']}) for the {visit_num}{'th' if visit_num > 3 else ['st','nd','rd'][visit_num-1]} time. "
                f"Previously replaced sensor and cleared codes but fault returned within 2 weeks each time."
            ),
            "evidence": {
                "fault_codes": [engine["chronic_code"]],
                "repeat_visit_number": visit_num,
                "days_since_last_repair": random.randint(7, 21),
                "previous_repair_action": "sensor_replaced_codes_cleared",
                "equipment_hours_since_last_repair": random.randint(80, 250),
                "engine_hours": random.randint(5000, 25000),
                "coolant_temp_c": random.randint(82, 98),
            },
            "location_context": random.choice(LOCATIONS),
            "connectivity_status": random.choice(CONNECTIVITY),
            "assigned_tech": random.choice(TECH_NAMES),
            "priority": "high",
            "created_at": random_timestamp(days_back=30),
            "_meta": {
                "expected_risk": "high",
                "expected_root_cause": f"Chronic {engine['fault']} — root cause not addressed by previous sensor replacement; requires deeper mechanical inspection",
                "expected_safety_notes": ["Repeat critical faults indicate systemic issue; escalate to senior technician or engineering support"],
                "scenario_notes": "Repeat offender — chronic fault tests memory and escalation logic",
            },
        })
    return tickets


# ---------------------------------------------------------------------------
# Scenario 12: Injector Balance / Combustion Faults
# ---------------------------------------------------------------------------

def gen_injector_balance_tickets(n: int = 20) -> list:
    tickets = []
    variants = [
        {
            "issue_text": "Engine vibrating excessively under load. Cylinder contribution test shows cylinder 3 contributing 25% less than others. Code 651.",
            "fault_codes": ["324", "651"],
            "cylinder_affected": 3,
            "cylinder_contribution_drop_pct": 25,
            "expected_risk": "high",
            "expected_root_cause": "Injector cylinder 3 failure (mechanical or electrical); perform injector return flow test; replace injector",
        },
        {
            "issue_text": "All injector trim codes missing after ECM replacement. Engine running with uneven fuel distribution. Black smoke on startup.",
            "fault_codes": ["1677", "1678", "1679", "1680"],
            "ecm_just_replaced": True,
            "trim_codes_programmed": False,
            "expected_risk": "medium",
            "expected_root_cause": "Injector trim codes not programmed after ECM replacement; program using Cummins INSITE with injector QR codes",
        },
        {
            "issue_text": "Water in fuel separator bowl — tech noticed yellow/milky contamination. Engine runs but with occasional rough spots.",
            "fault_codes": ["2200"],
            "water_in_fuel": True,
            "fuel_sample_appearance": "milky_yellow",
            "expected_risk": "high",
            "expected_root_cause": "Water contamination in fuel — drain separator, inspect tank for water; purge fuel system; risk of injector corrosion and pitting",
            "expected_safety_notes": ["Do not continue operation with water in fuel; injector damage is expensive and irreversible"],
        },
    ]
    for _ in range(n):
        v = random.choice(variants)
        evidence = {"fault_codes": v["fault_codes"]}
        for k in ("cylinder_affected", "cylinder_contribution_drop_pct", "ecm_just_replaced",
                  "trim_codes_programmed", "water_in_fuel", "fuel_sample_appearance"):
            if k in v:
                evidence[k] = v[k]
        evidence.update({
            "engine_hours": random.randint(1000, 20000),
            "coolant_temp_c": random.randint(82, 95),
            "fuel_rail_pressure_mpa": random.randint(100, 190),
        })
        tickets.append({
            "ticket_id": random_ticket_id(),
            "workflow_id": random_workflow_id(),
            "equipment_id": random_equipment_id(),
            "scenario": "injector_combustion_fault",
            "issue_text": v["issue_text"],
            "evidence": evidence,
            "location_context": random.choice(LOCATIONS),
            "connectivity_status": random.choice(CONNECTIVITY),
            "assigned_tech": random.choice(TECH_NAMES),
            "priority": "high" if v.get("expected_risk") == "high" else "medium",
            "created_at": random_timestamp(days_back=30),
            "_meta": {
                "expected_risk": v.get("expected_risk", "medium"),
                "expected_root_cause": v.get("expected_root_cause", ""),
                "expected_safety_notes": v.get("expected_safety_notes", []),
                "scenario_notes": "Injector/combustion fault scenario",
            },
        })
    return tickets


# ---------------------------------------------------------------------------
# Scenario 13: Cascading Multi-Fault (complex interdependencies)
# ---------------------------------------------------------------------------

def gen_cascading_fault_tickets(n: int = 20) -> list:
    tickets = []
    variants = [
        {
            "issue_text": "Turbocharger bearing failure caused oil starvation. Oil pressure dropped then overheating followed as turbo oil feed line collapsed. Engine now knocking.",
            "fault_codes": ["3711", "415", "151"],
            "cascade_sequence": "turbo_oil_starvation → low_oil_pressure → overheating → bearing_knock",
            "expected_risk": "high",
            "expected_root_cause": "Turbocharger center housing bearing failure causing oil bypass; primary failure is turbo, secondary are cascading thermal and lubrication failures",
            "expected_safety_notes": ["Do not restart engine; risk of catastrophic failure", "Oil sample analysis recommended before rebuild"],
        },
        {
            "issue_text": "Water pump impeller failure led to overheating, which caused head gasket failure, which is now allowing combustion gases into coolant and coolant into oil.",
            "fault_codes": ["151", "146", "2375"],
            "milky_oil": True,
            "coolant_co2_positive": True,
            "cascade_sequence": "water_pump_failure → overheating → head_gasket_failure → coolant_oil_mixing",
            "expected_risk": "high",
            "expected_root_cause": "Water pump impeller erosion (failed bearing) triggered overheating cascade; head gasket failure is secondary; requires full teardown",
            "expected_safety_notes": ["Do not operate; coolant in oil causes rapid bearing wear and hydrolock risk"],
        },
        {
            "issue_text": "Clogged air filter caused low boost, which triggered EGR to open more, which increased soot loading, which clogged DPF, which increased exhaust back pressure, which worsened boost further.",
            "fault_codes": ["153", "125", "2011", "3936"],
            "cascade_sequence": "clogged_air_filter → low_boost → EGR_overcompensation → DPF_soot → high_backpressure",
            "expected_risk": "medium",
            "expected_root_cause": "Air filter restriction triggering self-reinforcing aftertreatment loading cascade; replace air filter first, then force DPF regen",
            "expected_safety_notes": [],
        },
    ]
    for _ in range(n):
        v = random.choice(variants)
        evidence = {"fault_codes": v["fault_codes"]}
        for k in ("milky_oil", "coolant_co2_positive", "cascade_sequence"):
            if k in v:
                evidence[k] = v[k]
        evidence.update({
            "engine_hours": random.randint(2000, 20000),
            "coolant_temp_c": random.randint(95, 120),
            "oil_pressure_kpa": random.randint(80, 250),
        })
        tickets.append({
            "ticket_id": random_ticket_id(),
            "workflow_id": random_workflow_id(),
            "equipment_id": random_equipment_id(),
            "scenario": "cascading_multi_fault",
            "issue_text": v["issue_text"],
            "evidence": evidence,
            "location_context": random.choice(LOCATIONS),
            "connectivity_status": random.choice(CONNECTIVITY),
            "assigned_tech": random.choice(TECH_NAMES),
            "priority": "high",
            "created_at": random_timestamp(days_back=30),
            "_meta": {
                "expected_risk": v["expected_risk"],
                "expected_root_cause": v.get("expected_root_cause", ""),
                "expected_safety_notes": v.get("expected_safety_notes", []),
                "scenario_notes": "Cascading multi-fault — tests root cause vs symptom differentiation",
            },
        })
    return tickets


def generate_all() -> list:
    all_tickets = (
        gen_overheating_tickets(30)
        + gen_oil_pressure_tickets(28)
        + gen_turbocharger_tickets(28)
        + gen_coolant_leak_tickets(25)
        + gen_electrical_tickets(25)
        + gen_fuel_system_tickets(28)
        + gen_exhaust_aftertreatment_tickets(28)
        + gen_transmission_drivetrain_tickets(20)
        + gen_multi_system_failure_tickets(18)
        + gen_preventive_maintenance_tickets(18)
        + gen_edge_case_tickets()
        + gen_dpf_regen_tickets(30)
        + gen_intermittent_fault_tickets(25)
        + gen_environmental_tickets(30)
        + gen_contradictory_evidence_tickets(20)
        + gen_repeat_offender_tickets(20)
        + gen_injector_balance_tickets(20)
        + gen_cascading_fault_tickets(20)
    )
    random.shuffle(all_tickets)
    return all_tickets


if __name__ == "__main__":
    tickets = generate_all()
    out_path = Path(__file__).parent / "synthetic_tickets.json"
    out_path.write_text(
        json.dumps(
            {
                "generated_at": datetime.utcnow().isoformat() + "Z",
                "total_tickets": len(tickets),
                "scenarios": [
                    "engine_overheating", "low_oil_pressure", "turbocharger_fault",
                    "coolant_leak", "electrical_fault", "fuel_system_fault",
                    "exhaust_aftertreatment", "transmission_drivetrain", "multi_system_failure",
                    "preventive_maintenance", "low_priority_edge_case", "ambiguous_evidence",
                    "no_fault_codes", "dpf_regen_failure", "intermittent_phantom_fault",
                    "environmental_edge_case", "contradictory_evidence", "repeat_offender",
                    "injector_combustion_fault", "cascading_multi_fault",
                ],
                "data_provenance": (
                    "Entirely synthetic data generated by generate_synthetic.py. "
                    "Fault codes sourced from public Cummins ISX/ISB/ISL/X15 documentation and SAE J1939 standard. "
                    "Sensor ranges derived from Kaggle Diesel Engine Faults Features Dataset concepts "
                    "and Cummins service manual thresholds. "
                    "No real vehicles, customers, or Cummins systems were used."
                ),
                "model_license": "Mistral 7B — Apache 2.0 (commercial use permitted)",
                "tickets": tickets,
            },
            indent=2,
        )
    )
    print(f"Generated {len(tickets)} synthetic tickets -> {out_path}")
