# DPF Forced Regeneration Procedure

**Applies to:** Cummins ISX, ISB, ISL, X15, B6.7, L9 with DPF  
**Required Tool:** Cummins INSITE software (laptop interface) or Cummins Quick-Serve kits  
**Time Required:** 20–45 minutes for active regen cycle  
**Triggers:** Codes 3936, 4335, soot load >75% with inhibited active regen

---

## Pre-Regen Safety Checklist

⚠️ **DPF exhaust outlet temperatures exceed 600°C during regen.**

- [ ] Perform regen OUTDOORS only — enclosed space regen is a fire and asphyxiation hazard
- [ ] Ensure exhaust outlet is not directed at any flammable material (vegetation, buildings, vehicles)
- [ ] Maintain minimum 1 meter clearance around exhaust system
- [ ] Have fire extinguisher within reach
- [ ] Do not leave vehicle unattended during regen cycle
- [ ] Engine must be at normal operating temperature before initiating regen

---

## Pre-Regen Diagnostics

Before initiating forced regen, investigate why active regen was inhibited:

1. **Check all active fault codes via INSITE**
2. Common regen inhibit causes:
   - Low coolant level (regen requires full thermal management capacity)
   - Low fuel level (<15% — regen uses extra fuel)
   - PTO active (most systems inhibit regen with PTO engaged)
   - Engine protection codes active
   - Low engine oil level
3. **Resolve all inhibit conditions before proceeding**

---

## Step-by-Step Forced Regeneration Procedure

### Using Cummins INSITE

1. Connect INSITE to vehicle diagnostic port (9-pin J1939 connector)
2. Navigate to: **Aftertreatment** → **Diesel Particulate Filter** → **Force DPF Regeneration**
3. Verify pre-conditions shown in INSITE are all satisfied (green checkmarks)
4. Note current soot load percentage
5. Initiate forced regen
6. Engine speed will increase to ~1200–1500 RPM automatically
7. Monitor temperatures during regen:
   - DOC inlet: rises to 550–650°C
   - DPF inlet: follows DOC within 50°C
   - DPF outlet: initially lower, then rises as soot burns
8. Regen completes when DPF outlet temp approaches inlet temp (soot consumed)
9. Total cycle: 20–45 minutes depending on soot load

### Without INSITE (Parked Regen Switch — if equipped)

Some vehicle applications have a parked regen switch on dash:
1. Park vehicle in safe outdoor location
2. Hold regen switch for 3 seconds to initiate
3. Amber lamp flashes during active regen
4. Lamp extinguishes when complete
5. Check soot load with INSITE after completion to verify

---

## Monitoring During Regen

| Parameter | Expected Value | Concern if... |
|-----------|---------------|---------------|
| DOC inlet temp | 550–650°C | < 400°C after 10 min = DOC not lighting off |
| DOC outlet temp | Should exceed DOC inlet | < DOC inlet = DOC catalyst degraded |
| DPF outlet temp | Rising through regen | Spike >700°C = excessive soot burning (thermal event) |
| Engine coolant temp | Normal (80–95°C) | Overheating = abort regen |
| Exhaust back pressure | Falling through regen | Not decreasing = DPF not regenerating |

---

## If Forced Regen Fails

**Possible causes:**
1. **DOC catalyst degraded:** Cannot achieve light-off temperature
   - Cause: Sulfur poisoning, silicone contamination, oil/coolant contamination
   - Action: DOC replacement required
2. **DPF physically damaged:** Cracked substrate
   - Cause: Thermal stress from repeated partial regens, impact damage
   - Action: DPF replacement
3. **Excessive ash loading:** Ash builds up over 200,000 km and cannot be burned
   - Action: DPF ash cleaning service (professional service recommended)
4. **EGT sensor fault:** Regen controller cannot manage temperatures correctly
   - Action: Replace faulty EGT sensor before regen

---

## Post-Regen Verification

1. Read soot load in INSITE: should be <20% after successful regen
2. Clear associated fault codes
3. Perform short test drive at highway speed to verify regen completes passively
4. Document: date, soot load before/after, regen duration, any anomalies

---

## DPF Ash Service Interval

Ash (non-combustible engine oil residue) accumulates regardless of regen frequency:
- **ISX/X15:** Ash service every 300,000–500,000 km (varies by application and oil consumption rate)
- Service is performed by certified Cummins service centers using specialized cleaning equipment
- Ash service restores DPF to near-new backpressure performance
