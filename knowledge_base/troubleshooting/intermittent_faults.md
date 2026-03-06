# Intermittent and Phantom Fault Diagnostic Guide

**Applies to:** All Cummins diesel engines  
**Challenge:** Faults that cannot be reproduced in workshop conditions  
**Related Concepts:** Connector integrity, thermal expansion, vibration, EMI, sensor calibration drift

---

## Why Intermittent Faults Are Difficult

Intermittent faults are the most challenging diagnostic category because:
- The fault is not present when inspection occurs
- Standard diagnostics (voltage/resistance tests) may pass
- Root cause may require hours of operation to reproduce
- Multiple potential causes often exist

**Key Principle:** Stored fault codes with no active codes indicate the fault occurred but is not currently present. Always investigate stored codes — intermittent critical faults can become permanent without warning.

---

## Data Logging Approach

**Best practice for intermittent diagnosis:**
1. Connect INSITE and set up data logging for all relevant parameters
2. Have technician or driver observe and trigger marker when fault occurs
3. Review logs to identify parameter deviations at time of fault
4. Look for: voltage spikes/drops, temperature anomalies, sensor dropout signatures

**What to log for common intermittent faults:**
- Low oil pressure codes → log oil pressure (SPN 100), engine speed (SPN 190), oil temp (SPN 175)
- Overspeed codes → log engine speed, accelerator position, vehicle speed
- Overheating codes → log coolant temp, fan speed, boost pressure, ambient temp

---

## Common Intermittent Fault Causes

### 1. Connector and Wiring Issues (Most Common)
**Cause:** Corrosion, fretting, thermal cycling loosening connections, chafing

**Symptoms:**
- Fault appears under vibration or specific temperature
- Fault appears after water exposure
- Code appears, disappears on next drive cycle

**Diagnosis:**
- Wiggle test: With DMM on suspect circuit, wiggle wiring harness systematically
- Voltage drop test: Apply load, measure drop across each connector (>0.2V on power = poor connection)
- Inspect connector pins for green corrosion, pushed-back pins, bent pins
- Spray connector with water to simulate rain ingress (if history of fault after rain)

### 2. Thermal Expansion Effects
**Cause:** Components expand with heat, changing clearances and contact resistance

**Symptoms:**
- Fault only appears after 30+ minutes of operation
- Fault worse in hot weather
- Common for: speed sensors (air gap changes with thermal expansion), VGT actuators

**Diagnosis:**
- Reproduce by operating at temperature when fault occurs
- Check clearances when cold vs operating temperature
- For speed sensors: measure air gap cold and at operating temperature

### 3. Vibration-Induced Faults
**Cause:** Loose components, worn mounts, resonance

**Symptoms:**
- Fault appears on rough roads or under heavy load
- Fault more common at specific RPM ranges (resonance)

**Diagnosis:**
- Inspect all sensor brackets and mounts for cracks or looseness
- Check harness routing for contact with vibrating engine components
- Verify injector hold-down clamps are properly torqued

### 4. EMI (Electromagnetic Interference)
**Cause:** Nearby radio transmitters, inverters, electric motors, alternator noise

**Symptoms:**
- Fault only near specific locations (dispatch centers, mine equipment)
- Multiple fault codes simultaneously; all clear on restart
- Speed sensor codes (most susceptible to EMI)

**Diagnosis:**
- Route sensor wiring away from power cables (minimum 100 mm separation)
- Verify shield continuity on shielded sensor cables
- Check alternator noise levels (>50 mV ripple = suspect)

### 5. Low-Level Sensor Contamination or Drift
**Cause:** Slight contamination, aging reference, oil or moisture at sensor tip

**Symptoms:**
- Parameter reads slightly out of range intermittently
- Code appears once or twice then doesn't return for weeks

**Diagnosis:**
- Compare readings between sensor and reference measurements
- Clean sensor tip/connector area
- Replace sensor if readings are consistently at the edge of range

---

## When to Escalate Intermittent Faults

**Always escalate to senior technician or Cummins support if:**
- Code 151 (STOP ENGINE) or Code 415 (critical oil pressure) stored intermittently
- Same intermittent code recurs 3+ times despite investigation
- Multiple unrelated codes appearing simultaneously and clearing
- Fault cannot be reproduced after 3+ diagnostic attempts
- Safety-critical symptoms reported (unexpected power loss, unexpected shutdown)

**Escalation path:**
1. Senior Workshop Technician
2. Cummins Regional Technical Support (1-800-CUMMINS)
3. Cummins INSITE remote diagnostics session
