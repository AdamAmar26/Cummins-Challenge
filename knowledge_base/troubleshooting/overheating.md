# Engine Overheating Troubleshooting Guide

**Related Fault Codes:** 144, 145, 146, 151, 195, 196, 265, 278, 2375, 488, 4001, 5006, 5007  
**Engine Families:** ISX, ISB, ISL, X15, B6.7, L9, QSK, QSX  
**Severity Range:** Moderate (146) to Critical — STOP ENGINE (151)

---

## Understanding Overheating Severity Levels

| Code | Description | Action Required |
|------|-------------|-----------------|
| 146  | Coolant temp high — warning (FMI 15) | Reduce load, monitor |
| 151  | Coolant temp high — STOP ENGINE (FMI 16) | Shut down immediately |
| 4001 | Engine protection derate active | Power limited to 60% |
| 488  | High temp due to low power condition | Check intake restriction |

**Critical Rule:** Code 151 is a **STOP ENGINE** condition. Continued operation risks cracked cylinder head, warped head, blown head gasket, and piston seizure.

---

## Diagnostic Step-by-Step Procedure

### Step 1: Verify Genuine Overheating vs Sensor Fault
- Check coolant temp visually: is steam visible? Is radiator hose firm and pressurized?
- If coolant temp code active but engine feels cool, suspect sensor fault (check code 144/145 simultaneously)
- A faulty sensor (144 = voltage high → shorted) can trigger false 151 codes

### Step 2: Check Coolant Level
- **With engine cold only** — never remove pressure cap on a hot engine (steam blast injury risk)
- Check level at overflow reservoir first
- Critically low level → check for external leaks (hoses, connections, radiator, water pump)
- No visible external leak + oil milky → head gasket failure (internal leak)

### Step 3: Cooling System Inspection
- **Radiator:** Check for blocked fins (mud, bugs, debris), collapsed tubes, external leaks
- **Cooling fan:** Verify fan engagement (viscous or electric); check fan blade for damage
- **Water pump:** Check for weeping at weep hole (acceptable up to drops; stream = imminent failure)
- **Thermostat:** If engine warms very slowly, thermostat may be stuck open; if overheats quickly, stuck closed
- **Hoses:** Check for soft/collapsed hoses that restrict flow under vacuum

### Step 4: Engine Load and Ambient Conditions
- Extreme ambient temps (>40°C) reduce cooling capacity by 15–20%
- Continuous uphill grade at full load stresses cooling system
- Check that engine derating is working (should reduce power before overheating)

### Step 5: Combustion Gases in Coolant (Head Gasket Test)
- Use a combustion leak test kit (chemical test kit turns color if CO₂ present)
- White/sweet-smelling exhaust smoke suggests coolant burning
- Bubbling in coolant reservoir without engine warm = combustion gas ingress

---

## Common Root Causes and Frequency

| Root Cause | Frequency | Indicator |
|------------|-----------|-----------|
| Low coolant level (leak) | 35% | Visible external leak |
| Failed thermostat (stuck closed) | 20% | Rapid overheat, slow warmup |
| Blocked radiator | 15% | Higher temps in hot/dusty environments |
| Failed water pump | 12% | Weeping at weep hole, no flow |
| Head gasket failure | 10% | Milky oil, CO₂ in coolant, white smoke |
| Fan failure (viscous clutch) | 8% | Fan spins freely when hot (should be locked) |

---

## Safety Notes

⚠️ **NEVER remove the coolant pressure cap when engine is hot.** The system is pressurized (90–110 kPa). Removing cap releases pressurized steam that causes severe burns.

⚠️ **Do NOT add cold water to a hot engine.** Thermal shock can crack the cylinder head.

⚠️ **Do not restart engine after Code 151 until root cause is identified.**

⚠️ **If engine has been run significantly with Code 151 active, check for head gasket failure before restart.**

---

## Preventive Maintenance

- Check coolant concentration every 6 months (33–50% antifreeze in most climates)
- Flush and replace coolant per Cummins schedule (every 2 years or 240,000 km for ISX)
- Pressure test system annually for leaks
- Check thermostat operation during major service intervals
- Use only approved Cummins coolant (Fleetcool EX or equivalent ASTM D6210)
