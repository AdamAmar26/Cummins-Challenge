# Turbocharger Fault Troubleshooting Guide

**Related Fault Codes:** 122, 123, 125, 126, 153, 155, 2185, 2186, 2420–2432, 3711, 3714, 3868, 596, 1696, 1697  
**Engine Families:** ISX, ISB, ISL, X15, B6.7, L9  
**Severity Range:** Low (sensor circuits) to Critical (overboost, mechanical failure)

---

## Turbocharger System Overview

The Cummins ISX/X15 uses a Variable Geometry Turbocharger (VGT) with an electronically controlled actuator that adjusts vane position to optimize boost across the entire RPM range. The ISB and ISL typically use fixed geometry turbos with wastegates.

**Key Measurements:**
- Boost pressure (MAP sensor, SPN 102): 140–240 kPa at rated load
- Turbo inlet temp (SPN 172): should be near ambient
- Turbine inlet temp (SPN 173): max ~700°C sustained
- Turbo speed (SPN 103): 50,000–130,000 RPM at load

---

## Low Boost / Under-Boost Diagnosis (Code 125, 3714)

### Symptoms
- Low power (especially at higher speeds/loads)
- Black exhaust smoke (rich mixture due to insufficient air)
- Boost pressure below 100 kPa at rated load
- Code 125: Intake manifold pressure below normal (FMI 17)

### Step 1: Check for Air System Leaks
- Inspect all boost piping from compressor outlet to intake manifold
- Pay special attention to: intercooler connections, rubber couplers/clamps, aftercooler hose joints
- Use soap solution or compressed air pressure test to find leaks
- Even small leaks cause significant boost loss at high load

### Step 2: Check Air Filter / Intake Restriction
- Severely restricted air filter causes under-boost and eventually turbo damage
- Check restriction indicator; replace filter if indicator in red zone
- Measure intake restriction with manometer: > 25 inH₂O = restrict; replace filter

### Step 3: Inspect Turbocharger Compressor Wheel
- Check compressor inlet for wheel rub marks or blade damage
- Blade damage = FOD (foreign object damage) — determine source to prevent recurrence
- Check shaft radial and axial play:
  - Radial play (new): 0.38–0.64 mm; replace if > 1.0 mm
  - Axial play (new): 0.025–0.076 mm; replace if > 0.127 mm

### Step 4: VGT Actuator (ISX/X15)
- Check VGT actuator connector and wiring
- Use INSITE to perform VGT actuator sweep test
- Carbon/soot buildup on VGT vanes is common cause of restricted vane movement
- Clean vanes with approved solvent spray; do not use abrasives

---

## Over-Boost Diagnosis (Code 3868, 126)

### Symptoms
- Code 3868: Turbo compressor outlet pressure above normal (FMI 16)
- Engine may derate to prevent over-boost damage
- Possible surging at part-load

### Causes
- VGT vanes stuck in closed position (excess soot buildup)
- VGT actuator control circuit fault
- Wastegate valve stuck closed (fixed-geometry turbos)

### Resolution
- Clean VGT assembly
- Test actuator control response with scan tool
- Replace VGT assembly if mechanical cleaning fails

---

## Turbocharger Oil Leakage (Blue/Grey Smoke)

### Causes
- High crankcase pressure forcing oil past turbo seals (check code 3110/3111)
- Worn turbo center housing bearings (bearing end play excessive)
- Clogged turbo oil drain line (oil backs up, leaks past seals)

### Inspection
- Check oil drain line from turbo to block for kinks, blockage, or collapsed hose
- Check oil return line is not submerged in crankcase oil (backpressure)
- Inspect compressor housing interior for oil film (inlet = compressor seal; outlet = turbine seal)

---

## Turbocharger Damage from Oil Starvation

**Causes:** Low oil pressure (Code 415), oil supply line restriction, cold start without adequate oil priming

**Signs:** Scoring on journal bearings, discolored or burnt oil in center housing, blue/grey smoke on startup that clears

**Prevention:**
- Allow engine to idle 3–5 minutes before shutdown after heavy operation (turbo cool-down)
- Check oil pressure within 30 seconds of start; shut down if pressure not achieved
- Use only API CK-4 or CI-4 PLUS oils

---

## Safety Notes

⚠️ **Never operate with known turbo shaft wobble** — blade contact with housing can cause catastrophic blade failure.

⚠️ **Turbocharger runs at 750°C+ turbine temperatures.** Allow adequate cool-down before maintenance.

⚠️ **After turbo replacement, pre-oil the center housing** by cranking engine with fuel shutoff before starting.
