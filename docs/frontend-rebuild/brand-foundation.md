# Cummins Brand Foundation

## Official Palette

| Token | Value | Usage |
|-------|-------|-------|
| `color.brand.red` | `#DA291C` (Pantone 485) | Primary CTAs, critical alerts, active nav indicator, focus rings |
| `color.brand.black` | `#000000` | Logo (light backgrounds), page header backgrounds, primary text |
| `color.brand.white` | `#FFFFFF` | Logo (dark backgrounds), clean surface backgrounds |

## Brand Rules

1. **Logo colors**: Only black or white — NEVER in red. Includes `®` registration mark at all times.
2. **Red usage**: Surgical — reserved for primary action buttons, critical system alerts, escalation banners, active navigation state. Not decorative.
3. **Typography**: `'Helvetica Neue', Helvetica, Arial, sans-serif` — no custom web fonts loaded. System stack ensures instant rendering.
4. **Industrial aesthetic**: Sharp corners (`rounded-md` max), no gradients in data panels, no glassmorphism, minimal shadows.
5. **Hierarchy**: Large bold tabular numerals for KPIs, category labels in `text-[11px] uppercase tracking-wider`.

## CSS Variables (shadcn mapping)

All tokens map to shadcn CSS variables in `index.css`:

```css
--primary: 4 74% 48%;           /* Cummins Red #DA291C */
--ring: 4 74% 48%;              /* Focus rings in brand red */
--background: 0 0% 100%;        /* Clean white */
--foreground: 0 0% 4%;          /* Near-black #0A0A0A */
```

Dark mode keeps `--primary` identical — red is consistent across themes.

## DTCG Token File

Full token definitions: `frontend/src/design-tokens/cummins.tokens.json`

Format: W3C Design Tokens Community Group (DTCG) 3.0 JSON.
