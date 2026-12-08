import {
  hexToRgb,
  rgbToHex,
  hslToRgb,
  oklabToRgb,
  calcAPCA,
  sRGBToLinear,
  type HSL,
} from './apcaAndCssColor.ts';

export type SchemeModel = 'oklch' | 'hsl' | 'ryb';
export type SchemeFilter = 'all' | '2' | '3' | '4plus' | 'mono';
export type SchemeMood = 'pure' | 'pastel' | 'vibrant' | 'deep' | 'muted';

export interface SchemeDefinition {
  id: string;
  title: string;
  countGroup: Exclude<SchemeFilter, 'all'>;
  getAngleBadge: (spread: number) => string;
  description: string;
  getAngles: (spread: number) => number[];
  isMonochrome?: boolean;
}

export interface SchemeOptions {
  model?: SchemeModel;
  spread?: number;
  mood?: SchemeMood;
}

export interface SchemeContrastMetrics {
  maxPairRatio: number;
  maxPairApca: number;
  maxNeutralRatio: number;
  maxNeutralApca: number;
  fgHex: string;
  bgHex: string;
  passAA: boolean;
  passAAA: boolean;
}

export interface GeneratedSchemeResult {
  def: SchemeDefinition;
  angleBadge: string;
  angles: number[];
  colors: string[];
  metrics: SchemeContrastMetrics;
}

const RYB_STOPS: Array<[number, number]> = [
  [0, 0],
  [60, 30],
  [120, 60],
  [180, 120],
  [240, 240],
  [300, 270],
  [360, 360],
];

function normalizeHue(deg: number): number {
  return ((deg % 360) + 360) % 360;
}

function rgbToHslLocal(r: number, g: number, b: number): HSL {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const l = (max + min) / 2;
  let h = 0;
  let s = 0;

  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case rn:
        h = (gn - bn) / d + (gn < bn ? 6 : 0);
        break;
      case gn:
        h = (bn - rn) / d + 2;
        break;
      case bn:
        h = (rn - gn) / d + 4;
        break;
    }
    h /= 6;
  }

  return {
    h: Math.round(h * 360),
    s: Math.round(s * 100),
    l: Math.round(l * 100),
  };
}

function hexToHslLocal(hex: string): HSL {
  const { r, g, b } = hexToRgb(hex);
  return rgbToHslLocal(r, g, b);
}

function hslToHexLocal(h: number, s: number, l: number): string {
  const { r, g, b } = hslToRgb(h, s, l);
  return rgbToHex(r, g, b);
}

function hexToOklchLocal(hex: string): { l: number; c: number; h: number } {
  const { r, g, b } = hexToRgb(hex);
  const lr = sRGBToLinear(r);
  const lg = sRGBToLinear(g);
  const lb = sRGBToLinear(b);
  const l_ = Math.cbrt(0.4122214708 * lr + 0.5363325363 * lg + 0.0514459929 * lb);
  const m_ = Math.cbrt(0.2119034982 * lr + 0.6806995451 * lg + 0.1073969566 * lb);
  const s_ = Math.cbrt(0.0883024619 * lr + 0.2817188376 * lg + 0.6299787005 * lb);
  const okL = 0.2104542553 * l_ + 0.7936177850 * m_ - 0.0040720468 * s_;
  const okA = 1.9779984951 * l_ - 2.4285922050 * m_ + 0.4505937099 * s_;
  const okB = 0.0259040371 * l_ + 0.7827717662 * m_ - 0.8086757660 * s_;
  const c = Math.sqrt(okA * okA + okB * okB);
  let h = Math.atan2(okB, okA) * (180 / Math.PI);
  if (h < 0) h += 360;
  return {
    l: Math.round(okL * 1000) / 1000,
    c: Math.round(c * 1000) / 1000,
    h: Math.round(h * 10) / 10,
  };
}

function formatOklchLocal(hex: string): string {
  const { l, c, h } = hexToOklchLocal(hex);
  return `oklch(${l} ${c} ${h})`;
}

function contrastRatioLocal(hex1: string, hex2: string): number {
  const lum = (hex: string) => {
    const { r, g, b } = hexToRgb(hex);
    return 0.2126 * sRGBToLinear(r) + 0.7152 * sRGBToLinear(g) + 0.0722 * sRGBToLinear(b);
  };
  const l1 = lum(hex1);
  const l2 = lum(hex2);
  return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
}

/**
 * Maps an sRGB/HSL hue angle to a traditional Johannes Itten RYB painter wheel angle.
 */
export function hslHueToRybHue(hslHue: number): number {
  const h = normalizeHue(hslHue);
  for (let i = 0; i < RYB_STOPS.length - 1; i++) {
    const [ryb0, hsl0] = RYB_STOPS[i];
    const [ryb1, hsl1] = RYB_STOPS[i + 1];
    if (h >= hsl0 && h <= hsl1) {
      const t = hsl1 === hsl0 ? 0 : (h - hsl0) / (hsl1 - hsl0);
      return ryb0 + t * (ryb1 - ryb0);
    }
  }
  return h;
}

/**
 * Maps an RYB painter wheel angle back to digital HSL hue degrees.
 */
export function rybHueToHslHue(rybHue: number): number {
  const r = normalizeHue(rybHue);
  for (let i = 0; i < RYB_STOPS.length - 1; i++) {
    const [ryb0, hsl0] = RYB_STOPS[i];
    const [ryb1, hsl1] = RYB_STOPS[i + 1];
    if (r >= ryb0 && r <= ryb1) {
      const t = ryb1 === ryb0 ? 0 : (r - ryb0) / (ryb1 - ryb0);
      return normalizeHue(hsl0 + t * (hsl1 - hsl0));
    }
  }
  return r;
}

function oklabInGamut(l: number, c: number, hDeg: number): boolean {
  const rad = (hDeg * Math.PI) / 180;
  const a = c * Math.cos(rad);
  const b = c * Math.sin(rad);
  const l_ = l + 0.3963377774 * a + 0.2158037573 * b;
  const m_ = l - 0.1055613458 * a - 0.0638541728 * b;
  const s_ = l - 0.0894841775 * a - 1.2914855480 * b;
  const l3 = l_ * l_ * l_;
  const m3 = m_ * m_ * m_;
  const s3 = s_ * s_ * s_;
  const lr = +4.0767439362 * l3 - 3.3077115913 * m3 + 0.2309699292 * s3;
  const lg = -1.2684380046 * l3 + 2.6097574011 * m3 - 0.3413193965 * s3;
  const lb = -0.0041960863 * l3 - 0.7034186147 * m3 + 1.7076147010 * s3;
  const eps = -0.0005;
  const max = 1.0005;
  return (
    lr >= eps && lr <= max &&
    lg >= eps && lg <= max &&
    lb >= eps && lb <= max
  );
}

/**
 * Converts OKLCH coordinates into a gamut-mapped uppercase sRGB #HEX string while preserving hue and lightness.
 */
export function oklchToHex(l: number, c: number, hDeg: number): string {
  const clampedL = Math.min(0.99, Math.max(0.01, l));
  const h = normalizeHue(hDeg);
  let low = 0;
  let high = Math.max(0, c);

  if (!oklabInGamut(clampedL, high, h)) {
    for (let i = 0; i < 14; i++) {
      const mid = (low + high) / 2;
      if (oklabInGamut(clampedL, mid, h)) {
        low = mid;
      } else {
        high = mid;
      }
    }
  } else {
    low = high;
  }

  const rad = (h * Math.PI) / 180;
  const rgb = oklabToRgb(clampedL, low * Math.cos(rad), low * Math.sin(rad));
  return rgbToHex(rgb.r, rgb.g, rgb.b).toUpperCase();
}

export const SCHEME_DEFINITIONS: SchemeDefinition[] = [
  {
    id: 'complementary',
    title: 'Complementary',
    countGroup: '2',
    getAngleBadge: () => 'Δ 180° Direct Opposites',
    description: 'Colors positioned 180° directly across the color wheel. Delivers maximum optical contrast and high-impact visual tension for conversion CTAs.',
    getAngles: () => [0, 180],
  },
  {
    id: 'analogous',
    title: 'Analogous',
    countGroup: '3',
    getAngleBadge: (spread) => `Δ ±${spread}° Adjacent Flow`,
    description: 'Colors situated immediately adjacent on the color wheel. Mimics natural light gradients in skies and oceans, reducing cognitive fatigue.',
    getAngles: (spread) => [-spread, 0, spread],
  },
  {
    id: 'triadic',
    title: 'Triadic',
    countGroup: '3',
    getAngleBadge: () => 'Δ 120° Equilateral Balance',
    description: 'Three colors equally spaced around the 360° wheel (120° apart). Stimulates all three retinal cone receptors in perfect optical equilibrium.',
    getAngles: () => [-120, 0, 120],
  },
  {
    id: 'monochromatic',
    title: 'Monochromatic',
    countGroup: 'mono',
    getAngleBadge: () => '5 Tonal Value Stops',
    description: 'Precise lightness and chroma ramps derived from a single hue. Guaranteed mathematical harmony, suited for editorial and enterprise UI systems.',
    getAngles: () => [0],
    isMonochrome: true,
  },
  {
    id: 'square-tetradic',
    title: 'Square Tetradic',
    countGroup: '4plus',
    getAngleBadge: () => 'Δ 90° Quadrilateral',
    description: 'Four colors evenly spaced at 90° intervals across the wheel. Offers maximum multi-modal differentiation across complex software dashboards.',
    getAngles: () => [0, 90, 180, 270],
  },
  {
    id: 'split-complementary',
    title: 'Split Complementary',
    countGroup: '3',
    getAngleBadge: (spread) => `Δ ${180 - spread}° / ${180 + spread}° Dual Branch`,
    description: 'Base color combined with two balanced neighbors flanking its direct complement. Retains vibrant visual contrast while softening harsh vibration.',
    getAngles: (spread) => [0, 180 - spread, 180 + spread],
  },
  {
    id: 'side-complementary',
    title: 'Side Complementary',
    countGroup: '2',
    getAngleBadge: (spread) => `Δ ${180 - spread}° Asymmetric Branch`,
    description: 'Combines the base color with a single neighbor of its complement. An asymmetrical and dynamic pairing popular in editorial branding.',
    getAngles: (spread) => [0, 180 - spread],
  },
  {
    id: 'double-complementary',
    title: 'Double Complementary',
    countGroup: '4plus',
    getAngleBadge: (spread) => `Rectangle ${spread}° × 180°`,
    description: 'Two adjacent complementary pairs forming a geometric rectangle across the wheel. Rich chromatic depth suited for dense component libraries.',
    getAngles: (spread) => [0, spread, 180, 180 + spread],
  },
  {
    id: 'double-split-complementary',
    title: 'Double Split Complementary',
    countGroup: '4plus',
    getAngleBadge: (spread) => `5-Point Chord (±${spread}° / 180°±${spread}°)`,
    description: 'A 5-color multi-axis chord placing balanced harmonies across both base and complement brackets for multi-tier interfaces.',
    getAngles: (spread) => [0, spread, 180 - spread, 180 + spread, 180 + spread * 2],
  },
];

function applyMoodToHsl(s: number, l: number, mood: SchemeMood): { s: number; l: number } {
  switch (mood) {
    case 'pastel':
      return { s: Math.min(72, Math.max(25, s * 0.65)), l: Math.max(76, Math.min(90, l + 16)) };
    case 'vibrant':
      return { s: Math.min(100, Math.max(78, s * 1.18)), l: Math.min(62, Math.max(46, l)) };
    case 'deep':
      return { s: Math.min(90, Math.max(38, s)), l: Math.max(22, Math.min(38, l * 0.62)) };
    case 'muted':
      return { s: Math.max(14, Math.min(38, s * 0.42)), l: Math.max(40, Math.min(68, l)) };
    default:
      return { s, l };
  }
}

function applyMoodToOklch(l: number, c: number, mood: SchemeMood): { l: number; c: number } {
  switch (mood) {
    case 'pastel':
      return { l: Math.max(0.82, Math.min(0.93, l + 0.16)), c: Math.min(0.11, Math.max(0.03, c * 0.55)) };
    case 'vibrant':
      return { l: Math.max(0.54, Math.min(0.72, l)), c: Math.min(0.29, Math.max(0.18, c * 1.25)) };
    case 'deep':
      return { l: Math.max(0.28, Math.min(0.45, l * 0.68)), c: Math.min(0.2, Math.max(0.06, c * 0.85)) };
    case 'muted':
      return { l: Math.max(0.48, Math.min(0.72, l)), c: Math.min(0.09, Math.max(0.025, c * 0.42)) };
    default:
      return { l, c };
  }
}

/**
 * Generates an array of hex colors for a scheme under the chosen color model, arc spread, and luminance mood.
 */
export function computeSchemeColors(
  baseHex: string,
  def: SchemeDefinition,
  options: SchemeOptions = {}
): string[] {
  const model: SchemeModel = options.model ?? 'oklch';
  const spread = Math.min(45, Math.max(15, options.spread ?? 30));
  const mood: SchemeMood = options.mood ?? 'pure';

  if (model === 'oklch') {
    const ok = hexToOklchLocal(baseHex);
    const { l, c } = applyMoodToOklch(ok.l, ok.c, mood);

    if (def.isMonochrome) {
      const stops = [
        { targetL: 0.28, cFactor: 0.72 },
        { targetL: 0.44, cFactor: 0.9 },
        { targetL: l, cFactor: 1 },
        { targetL: 0.74, cFactor: 0.78 },
        { targetL: 0.9, cFactor: 0.42 },
      ];
      return stops.map((st) => oklchToHex(st.targetL, c * st.cFactor, ok.h));
    }

    return def.getAngles(spread).map((offset) => {
      if (offset === 0 && mood === 'pure') return baseHex.toUpperCase();
      return oklchToHex(l, c, ok.h + offset);
    });
  }

  const hsl = hexToHslLocal(baseHex);
  const adjusted = applyMoodToHsl(hsl.s, hsl.l, mood);

  if (def.isMonochrome) {
    return [
      hslToHexLocal(hsl.h, Math.min(100, adjusted.s + 10), 20).toUpperCase(),
      hslToHexLocal(hsl.h, adjusted.s, 35).toUpperCase(),
      hslToHexLocal(hsl.h, adjusted.s, adjusted.l).toUpperCase(),
      hslToHexLocal(hsl.h, Math.max(20, adjusted.s - 15), 70).toUpperCase(),
      hslToHexLocal(hsl.h, Math.max(10, adjusted.s - 30), 88).toUpperCase(),
    ];
  }

  if (model === 'ryb') {
    const baseRybHue = hslHueToRybHue(hsl.h);
    return def.getAngles(spread).map((offset) => {
      if (offset === 0 && mood === 'pure') return baseHex.toUpperCase();
      const targetHslHue = rybHueToHslHue(baseRybHue + offset);
      return hslToHexLocal(targetHslHue, adjusted.s, adjusted.l).toUpperCase();
    });
  }

  return def.getAngles(spread).map((offset) => {
    if (offset === 0 && mood === 'pure') return baseHex.toUpperCase();
    return hslToHexLocal(normalizeHue(hsl.h + offset), adjusted.s, adjusted.l).toUpperCase();
  });
}

/**
 * Evaluates pairwise WCAG 2.1 ratio and APCA Lc score across a scheme and neutral extremes.
 */
export function computeSchemeContrastMetrics(colors: string[]): SchemeContrastMetrics {
  let maxPairRatio = 1;
  let maxPairApca = 0;
  let fgHex = colors[0] || '#111827';
  let bgHex = colors[colors.length - 1] || '#FFFFFF';

  for (let i = 0; i < colors.length; i++) {
    for (let j = i + 1; j < colors.length; j++) {
      const ratio = contrastRatioLocal(colors[i], colors[j]);
      const apca = Math.max(Math.abs(calcAPCA(colors[i], colors[j])), Math.abs(calcAPCA(colors[j], colors[i])));
      if (ratio > maxPairRatio) {
        maxPairRatio = ratio;
        maxPairApca = apca;
        fgHex = colors[i];
        bgHex = colors[j];
      }
    }
  }

  let maxNeutralRatio = 1;
  let maxNeutralApca = 0;
  for (const hex of colors) {
    const rw = contrastRatioLocal(hex, '#FFFFFF');
    const rb = contrastRatioLocal(hex, '#09090B');
    const aw = Math.abs(calcAPCA(hex, '#FFFFFF'));
    const ab = Math.abs(calcAPCA(hex, '#09090B'));
    if (rw > maxNeutralRatio) maxNeutralRatio = rw;
    if (rb > maxNeutralRatio) maxNeutralRatio = rb;
    if (aw > maxNeutralApca) maxNeutralApca = aw;
    if (ab > maxNeutralApca) maxNeutralApca = ab;
  }

  return {
    maxPairRatio: Number(maxPairRatio.toFixed(1)),
    maxPairApca: Math.round(maxPairApca),
    maxNeutralRatio: Number(maxNeutralRatio.toFixed(1)),
    maxNeutralApca: Math.round(maxNeutralApca),
    fgHex,
    bgHex,
    passAA: maxPairRatio >= 4.5,
    passAAA: maxPairRatio >= 7.0,
  };
}

/**
 * Generates all 9 color schemes for the current base color, color space model, spread, and mood.
 */
export function generateAllSchemes(
  baseHex: string,
  options: SchemeOptions = {}
): GeneratedSchemeResult[] {
  const spread = Math.min(45, Math.max(15, options.spread ?? 30));
  return SCHEME_DEFINITIONS.map((def) => {
    const colors = computeSchemeColors(baseHex, def, options);
    return {
      def,
      angleBadge: def.getAngleBadge(spread),
      angles: def.getAngles(spread),
      colors,
      metrics: computeSchemeContrastMetrics(colors),
    };
  });
}

/**
 * Maps an angle list to visual wheel marker coordinates on an SVG polar wheel of radius r around (cx, cy).
 */
export function computeWheelMarkerPoints(
  baseHex: string,
  offsets: number[],
  model: SchemeModel,
  cx = 110,
  cy = 110,
  r = 78
): Array<{ hex: string; x: number; y: number; hueDeg: number; isRoot: boolean }> {
  const baseHsl = hexToHslLocal(baseHex);
  const baseOklch = hexToOklchLocal(baseHex);
  const rootHue = model === 'oklch'
    ? baseOklch.h
    : model === 'ryb'
      ? hslHueToRybHue(baseHsl.h)
      : baseHsl.h;

  return offsets.map((offset) => {
    const hueDeg = normalizeHue(rootHue + offset);
    const rad = ((hueDeg - 90) * Math.PI) / 180;
    const displayHex = model === 'oklch'
      ? oklchToHex(baseOklch.l, baseOklch.c, hueDeg)
      : model === 'ryb'
        ? hslToHexLocal(rybHueToHslHue(hueDeg), baseHsl.s, baseHsl.l)
        : hslToHexLocal(hueDeg, baseHsl.s, baseHsl.l);
    return {
      hex: offset === 0 ? baseHex.toUpperCase() : displayHex.toUpperCase(),
      x: Number((cx + r * Math.cos(rad)).toFixed(2)),
      y: Number((cy + r * Math.sin(rad)).toFixed(2)),
      hueDeg,
      isRoot: offset === 0,
    };
  });
}

/**
 * Generates multi-format code tokens across all generated schemes for the Export modal.
 */
export function generateSchemeExportCode(
  baseHex: string,
  schemes: GeneratedSchemeResult[],
  format: string,
  resolveName: (hex: string) => string = (h) => h
): string {
  const baseName = resolveName(baseHex);

  if (format === 'tailwind') {
    let code = `/* Tailwind CSS v4 Theme Tokens: ${baseHex} (${baseName}) */\n@theme {\n`;
    for (const s of schemes) {
      code += `  /* ${s.def.title} (${s.angleBadge}) */\n`;
      s.colors.forEach((c, idx) => {
        code += `  --color-${s.def.id}-${idx + 1}: ${c};\n`;
      });
    }
    code += `}`;
    return code;
  }

  if (format === 'oklch-css') {
    let code = `/* CSS Color 4 OKLCH Tokens: Anchor ${baseHex} (${baseName}) */\n:root {\n  --base-anchor-oklch: ${formatOklchLocal(baseHex)};\n`;
    for (const s of schemes) {
      code += `\n  /* ${s.def.title} (${s.angleBadge}) */\n`;
      s.colors.forEach((c, idx) => {
        code += `  --scheme-${s.def.id}-${idx + 1}: ${formatOklchLocal(c)}; /* ${c} */\n`;
      });
    }
    code += `}`;
    return code;
  }

  if (format === 'scss') {
    let code = `// SCSS Variables: Anchor ${baseHex} (${baseName})\n$base-anchor: ${baseHex};\n`;
    for (const s of schemes) {
      code += `\n// ${s.def.title}\n`;
      s.colors.forEach((c, idx) => {
        code += `$scheme-${s.def.id}-${idx + 1}: ${c};\n`;
      });
    }
    return code;
  }

  if (format === 'css') {
    let code = `/* CSS Custom Properties: Derived from ${baseHex} (${baseName}) */\n:root {\n  --base-anchor-hue: ${baseHex};\n`;
    for (const s of schemes) {
      code += `\n  /* ${s.def.title} */\n`;
      s.colors.forEach((c, idx) => {
        code += `  --scheme-${s.def.id}-${idx + 1}: ${c};\n`;
      });
    }
    code += `}`;
    return code;
  }

  if (format === 'dtcg') {
    const dtcgObj: Record<string, unknown> = {
      baseAnchor: {
        $value: baseHex,
        $type: 'color',
        $description: `Primary Reference Hue: ${baseName}`,
      },
      schemes: Object.fromEntries(
        schemes.map((s) => [
          s.def.id,
          {
            $description: `${s.def.title} (${s.angleBadge})`,
            colors: s.colors.map((c, i) => ({
              $value: c,
              oklch: formatOklchLocal(c),
              $type: 'color',
              role: `tone-${i + 1}`,
              name: resolveName(c),
            })),
          },
        ])
      ),
    };
    return JSON.stringify(dtcgObj, null, 2);
  }

  return '';
}

/**
 * Generates an SVG swatch card representation of a generated scheme for instant vector download.
 */
export function buildSchemeSvgCard(
  title: string,
  baseHex: string,
  colors: string[],
  model: SchemeModel,
  resolveName: (hex: string) => string = (h) => h
): string {
  const width = 840;
  const height = 280;
  const swatchCount = Math.max(1, colors.length);
  const pad = 32;
  const innerW = width - pad * 2;
  const sw = innerW / swatchCount;

  const rects = colors
    .map((hex, i) => {
      const x = pad + i * sw;
      const name = resolveName(hex).replace(/[<>&"]/g, '');
      return `
      <rect x="${x.toFixed(1)}" y="96" width="${sw.toFixed(1)}" height="120" fill="${hex}" />
      <text x="${(x + 12).toFixed(1)}" y="242" font-family="ui-monospace, monospace" font-size="13" font-weight="700" fill="#0f172a">${hex}</text>
      <text x="${(x + 12).toFixed(1)}" y="260" font-family="system-ui, sans-serif" font-size="11" fill="#64748b">${name}</text>`;
    })
    .join('');

  const safeTitle = title.replace(/[<>&"]/g, '');
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
  <rect width="${width}" height="${height}" rx="20" fill="#ffffff"/>
  <rect x="1" y="1" width="${width - 2}" height="${height - 2}" rx="19" fill="none" stroke="#e2e8f0"/>
  <text x="${pad}" y="46" font-family="system-ui, sans-serif" font-size="22" font-weight="800" fill="#0f172a">${safeTitle} Scheme</text>
  <text x="${pad}" y="70" font-family="ui-monospace, monospace" font-size="12" fill="#4f46e5">Anchor: ${baseHex} • Engine: ${model.toUpperCase()} • analogouscolor.com/color-scheme-generator</text>
  <g clip-path="url(#swatchClip)">
    <defs><clipPath id="swatchClip"><rect x="${pad}" y="96" width="${innerW}" height="120" rx="14"/></clipPath></defs>
    ${rects}
  </g>
</svg>`;
}
