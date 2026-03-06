# Fuel System Troubleshooting Guide

**Related Fault Codes:** 157, 254, 255, 261, 263, 322–334, 449, 546, 547, 559, 651, 1119–1121, 2200, 2201, 2249, 2634, 3698, 3699  
**Engine Families:** ISX, ISB, ISL, X15, B6.7, L9  
**Severity:** Moderate to Critical

---

## Cummins High-Pressure Common Rail (HPCR) Fuel System

The ISX/X15 uses a high-pressure common rail system operating at **100–200 MPa (15,000–29,000 psi)** rail pressure. This is among the highest fuel system pressures in the industry.

**Key Components:**
1. **Lift pump / Transfer pump:** Draws fuel from tank, delivers at 480–620 kPa (70–90 psi) to HP pump
2. **High-pressure fuel pump (HPP):** Pressurizes fuel to rail pressure; driven by engine camshaft
3. **Common fuel rail:** Accumulates high-pressure fuel; serves all injectors
4. **Injectors:** Electronically-controlled; inject at precise timing controlled by ECM
5. **Rail pressure sensor:** SPN 157 — monitors actual rail pressure

---

## Low Rail Pressure (Codes 263, 449, 559)

### Symptoms
- Hard or extended cranking before start
- Power loss under load (ECM reduces fueling to protect injectors)
- Black smoke (late/insufficient injection)
- Engine misfire or rough running
- Code 263: Rail pressure below normal (FMI 1)
- Code 449: Fuel pressure low — power derate active

### Diagnostic Steps

**Step 1: Check lift pump delivery pressure**
- Install pressure gauge on HP pump inlet
- Required: 480–620 kPa at idle; if low → lift pump fault or fuel supply restriction
- Check: clogged fuel filter (most common), restricted supply line, failed lift pump

**Step 2: Fuel filter condition**
- Primary filter: 30–40 micron; secondary: 2–5 micron
- Replace both filters; note condition of old filters (metallic particles = HP pump wear)
- Drain water separator if present

**Step 3: Air in fuel system**
- Air causes intermittent low pressure and hard starting
- Sources: cracked supply line, loose fittings, failed lift pump inlet seal
- Bleed system and run to verify

**Step 4: Injector return flow test (leakage test)**
- High injector return flow indicates worn or stuck-open injectors
- Each injector return: typically 0–30 mL/min at idle; >80 mL = replace injector
- High return flow causes low rail pressure even with good HP pump

**Step 5: HP pump delivery test**
- If lift pump output is good but rail pressure still low → HP pump fault
- HP pump replacement requires verifying drive gear condition

---

## High Rail Pressure (Codes 261, 157)

### Causes
- Fuel pressure relief valve stuck closed or over-set
- Injector return flow blocked (stuck-closed injector)
- HP pump metering valve stuck open (over-delivery)

### Safety Note
⚠️ **High rail pressure (>210 MPa) is extremely dangerous.** High-pressure fuel injection can penetrate skin and cause severe injury. Never work on pressurized fuel system. Allow 10 minutes after shutdown before opening any high-pressure connections.

---

## Injector Faults (Codes 322–334, 651)

### Injector Circuit Faults
- **FMI 5 (current below normal):** Open circuit in injector wiring or failed solenoid coil
- **FMI 6 (current above normal):** Short circuit in injector wiring
- **FMI 7 (mechanical not responding):** Injector solenoid OK but mechanical components not actuating

### Injector Replacement
1. After replacing any injector, **program trim codes using Cummins INSITE**
2. Trim codes are on the injector label (QR code or alphanumeric string)
3. Failure to program trim codes results in poor fuel balance and black smoke
4. After programming, perform cylinder contribution test to verify balance

### Fuel Dilution in Oil
Leaking injectors allow fuel to drain down into the crankcase:
- Oil level rises above max dipstick mark
- Oil smells of diesel
- Very low oil viscosity
- **Danger:** Fuel dilution removes lubrication — risk of bearing failure

---

## Water in Fuel (Code 2200)

Symptoms: Rough running, misfires, injector/pump corrosion

Procedure:
1. Drain water separator immediately
2. Check fuel tank for water (bottom sample)
3. If heavy contamination: drain tank, clean, refill with fresh fuel
4. Purge high-pressure system by cranking with known-clean fuel

---

## Safety Notes

⚠️ **HPCR system pressures (up to 200 MPa) are lethal.** High-pressure fuel stream can penetrate skin, causing fuel embolism and amputation. NEVER use bare hand or cloth to find high-pressure leaks.

⚠️ **Fuel is flammable.** No open flames near fuel system work.

⚠️ **Depressurize system before opening any connections** (minimum 10 minutes after shutdown; key off).
