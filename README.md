<div align="center">

# `@analogouscolor/apca-oklch-metrology`

<a href="./LICENSE"><img src="./assets/badges/license-mit.svg" alt="License: MIT" /></a>
<a href="#"><img src="./assets/badges/zero-deps.svg" alt="Zero Dependencies" /></a>
<a href="https://analogouscolor.com/verify"><img src="./assets/badges/spec.svg" alt="APCA-W3 0.0.98G-4g" /></a>

**Zero-dependency APCA-W3 (`0.0.98G-4g`) perceptual contrast engine, CSS Color 4 parser, astigmatic halation detector, and 9-mode OKLCH / RYB chromatic harmony generator.**

[Try Live Contrast Audit](https://analogouscolor.com/verify) &bull; [Palette Generator](https://analogouscolor.com/generate) &bull; [Color Wheel Pro](https://analogouscolor.com/color-wheel-pro)

</div>

---

### Quick Usage

```ts
import {
  computeContrastReport,
  generateAllSchemes,
  oklchToHex,
} from '@analogouscolor/apca-oklch-metrology';

// 1. Audit perceptual APCA Lc + WCAG 2.1 + OLED Halation
const report = computeContrastReport('#E4E4E7', '#09090B');
console.log(report.apca.absLc, report.wcag21.passesAAA, report.halation.hasRisk);

// 2. Generate 9 harmonic palettes calibrated in OKLCH or painter RYB space
const anchor = oklchToHex(0.62, 0.19, 265);
const schemes = generateAllSchemes(anchor, { model: 'oklch', spread: 30, mood: 'pure' });
```

### Measured Optical Contrast &amp; Astigmatic Halation Benchmarks

Using pure math (`APCA-W3 0.0.98G-4g` + OLED Halation detection), teams avoid the common dark-mode trap of pairing `#FFFFFF` body copy on pure `#09090B` obsidian:

| Pair (`Foreground` on `Background`) | Measured `OKLCH` Foreground | `APCA |Lc|` | `WCAG 2.1` | OLED Halation Risk |
| :--- | :--- | :--- | :--- | :--- |
| `#FFFFFF` on `#09090B` (Pure White / Obsidian) | `oklch(1 0 89.9)` | `107.8 Lc` | `19.9:1` | **Severe Risk** |
| `#E4E4E7` on `#09090B` (Stepped Zinc / Obsidian) | `oklch(0.92 0.004 286.3)` | `90.4 Lc` | `15.68:1` | **None (Safe)** |
| `#18181B` on `#FAF9F6` (Charcoal / Matte Paper) | `oklch(0.21 0.006 285.9)` | `100.9 Lc` | `16.83:1` | **None (Safe)** |
| `#283618` on `#FEFAE0` (Deep Moss / Parchment) | `oklch(0.312 0.053 129.6)` | `95.5 Lc` | `12.24:1` | **None (Safe)** |
| `#FACC15` on `#18181B` (Calibrated Amber / Ink) | `oklch(0.861 0.173 91.9)` | `77.6 Lc` | `11.57:1` | **None (Safe)** |

### Backing Research ([Chromatica Journal](https://analogouscolor.com/journal))

* [APCA vs WCAG 2.1 for High-Density Dark Modes](https://analogouscolor.com/journal/apca-vs-wcag-2-1-the-emerging-contrast-paradigm-for-high-density-dark-modes)
* [Why Colors Look Faded to Older Eyes (Aging Retina Contrast)](https://analogouscolor.com/journal/why-colors-look-faded-to-older-eyes-the-biological-query-that-builds-trust)
* [Retinal Lateral Inhibition &amp; the Bezold Optical Assimilation Effect](https://analogouscolor.com/journal/retinal-lateral-inhibition-designing-palettes-for-the-bezold-optical-assimilation-effect)
* [Open Benchmark Datasets (`chromatica-research`)](https://github.com/AnalogousColors/chromatica-research)

### Verification

```bash
npm test
npm run typecheck
```
