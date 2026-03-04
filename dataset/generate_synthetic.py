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


def generate_all() -> list:
    all_tickets = (
        gen_overheating_tickets(24)
        + gen_oil_pressure_tickets(22)
        + gen_turbocharger_tickets(22)
        + gen_coolant_leak_tickets(20)
        + gen_electrical_tickets(20)
        + gen_fuel_system_tickets(22)
        + gen_exhaust_aftertreatment_tickets(22)
        + gen_transmission_drivetrain_tickets(16)
        + gen_multi_system_failure_tickets(14)
        + gen_preventive_maintenance_tickets(14)
        + gen_edge_case_tickets()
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
                    "engine_overheating",
                    "low_oil_pressure",
                    "turbocharger_fault",
                    "coolant_leak",
                    "electrical_fault",
                    "fuel_system_fault",
                    "exhaust_aftertreatment",
                    "transmission_drivetrain",
                    "multi_system_failure",
                    "preventive_maintenance",
                    "low_priority_edge_case",
                    "ambiguous_evidence",
                    "no_fault_codes",
                ],
                "data_provenance": (
                    "Entirely synthetic data generated by generate_synthetic.py. "
                    "Fault codes sourced from public Cummins ISX documentation. "
                    "No real vehicles, customers, or Cummins systems were used."
                ),
                "model_license": "Mistral 7B — Apache 2.0 (commercial use permitted)",
                "tickets": tickets,
            },
            indent=2,
        )
    )
    print(f"Generated {len(tickets)} synthetic tickets -> {out_path}")
