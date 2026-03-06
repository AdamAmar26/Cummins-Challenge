# Aftertreatment System Troubleshooting (DPF, SCR, DEF, EGR)

**Related Fault Codes:** 427, 428, 543–545, 2272–2276, 2010–2012, 3226, 3227, 3251, 3252, 3711, 3720, 3721, 3936, 4094, 4111, 4112, 4334, 4335, 6595–6601  
**Engine Families:** ISX, ISB, ISL, X15, B6.7, L9  
**Severity:** Moderate to Critical (EPA inducement = vehicle speed restriction)

---

## Aftertreatment System Components

```
Engine → DOC (Diesel Oxidation Catalyst) → DPF (Diesel Particulate Filter) → SCR (Selective Catalytic Reduction) → Tailpipe
                                                                                      ↑
                                                                               DEF Dosing Injector
```

### Diesel Particulate Filter (DPF)
Captures soot (carbon particles). Requires periodic regeneration to burn off accumulated soot.

**Regeneration Types:**
1. **Passive regen:** Occurs automatically at highway speeds when exhaust temp > 350°C
2. **Active regen:** ECM injects fuel post-combustion to raise DOC/DPF temp > 550°C
3. **Forced regen:** Performed with diagnostic tool when active regen is inhibited

**DPF Soot Load Thresholds (ISX/X15):**
- 0–50%: Normal operation
- 50–75%: More frequent active regen
- 75–100%: Active regen required; some derates apply
- >100% (ash + soot): Forced regen required; if fails, DPF needs ash cleaning or replacement

---

## DPF High Soot Load (Codes 3936, 4335)

### Why Soot Accumulates Too Fast
1. Excessive short-trip duty cycle (never getting exhaust hot enough for passive regen)
2. Faulty EGR valve (stuck open or closed)
3. Worn or leaking injectors contributing excess HC (unburned fuel)
4. Oil consumption (oil in exhaust poisons DOC, inhibiting regen)
5. Coolant in exhaust (EGR cooler leak) contaminating DPF

### Diagnostic Approach
1. Check DPF delta-P (differential pressure) sensor and codes 3251/3252 for sensor faults
2. Perform forced regen via INSITE — monitor temperatures during regen:
   - DOC inlet: should reach 550–650°C
   - DOC outlet: should exceed DOC inlet (showing DOC is converting HC)
   - DPF outlet: should approach DPF inlet temp as soot burns
3. If forced regen fails: DPF may need ash cleaning (200,000–300,000 km typical interval) or replacement

---

## SCR / DEF System (Codes 3226, 4094, 6595–6601)

### How SCR Works
DEF (32.5% urea/67.5% distilled water) is injected into the exhaust stream upstream of the SCR catalyst. Heat decomposes urea into ammonia (NH₃), which reacts with NOx over the catalyst to form harmless N₂ and H₂O.

**DEF Quality Requirement:** ISO 22241-1 certified only. Common contamination sources:
- Diluted DEF (less than 32% urea)
- Tap water used instead of DEF
- Oil, fuel, or coolant contamination
- Diesel fuel misfilled into DEF tank

### DEF Dosing System Faults (Codes 6595, 6596, 6597)
- **6595:** DEF pump motor open circuit → check pump wiring, test motor resistance
- **6596:** DEF dosing valve current below normal → check wiring, inspect for crystallization at injector tip
- **DEF crystallization:** White crystalline deposits form if DEF dries at injector tip. Dissolve with warm distilled water (never hot water or flame)

### EPA Inducement System
When SCR efficiency falls or DEF is absent/poor quality, EPA regulations mandate progressive speed restriction:
- **Stage 1:** Amber warning lamp
- **Stage 2:** Operator inducement — power derate
- **Stage 3:** Speed limited to 8 km/h (5 mph) — cannot be overridden without repair

---

## EGR System Faults (Codes 2272–2276, 2010–2012)

### EGR Purpose
Recirculates a portion of exhaust gas back into the intake to reduce NOx emissions by lowering combustion temperature.

### Common EGR Failures
- **Stuck closed:** Increased NOx; may trigger NOx inducement
- **Stuck open (Code 2276):** Rough idle, black smoke, DPF loading faster, white exhaust at idle
- **EGR cooler internal leak:** Coolant enters exhaust → white sweet-smelling smoke; contaminates DPF/SCR

### EGR Valve Carbon Buildup
Very common on high-mileage engines. Carbon restricts valve movement.
- Remove and clean with approved EGR cleaner
- Inspect cooler for cracks (pressure test with cooling system)
- Replace if valve cannot be cleaned or cooler is cracked

---

## Safety Notes

⚠️ **DPF exhaust outlet temperatures during active regen can exceed 600°C.** Do not park over dry vegetation or flammable material during regen.

⚠️ **Never use open flame to thaw frozen DEF lines or injectors.** Use low-temperature heating only.

⚠️ **EPA inducement is a legal requirement** and cannot be bypassed without proper repair. Attempting to defeat inducement systems violates EPA regulations.

⚠️ **DEF is mildly corrosive.** Avoid contact with painted surfaces and aluminum. Flush spills with water immediately.

---

## Preventive Maintenance Schedule

| Service | Interval | Notes |
|---------|----------|-------|
| DEF level check | Daily | Refill with certified DEF only |
| DPF ash service | 200,000 km / 5000 h | Cummins recommends cleaning, not replacement |
| EGR valve inspection | Every major service | Clean or replace if restricted |
| EGR cooler pressure test | Every 2 years | Check for internal leaks |
| SCR catalyst replacement | 400,000–500,000 km | If efficiency falls below threshold |
