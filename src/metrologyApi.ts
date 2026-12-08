// src/lib/metrologyApi.ts
// Lightweight, edge-first color metrology & token generator built on apcaAndCssColor.ts.
// Avoids bundling 335KB color-name catalogs into API/MCP endpoints and runs cleanly in Node tests.
import {
  calcAPCAPrecise,
  hexToRgb,
  parseCssColor,
  rgbToHex,
  sRGBToLinear,
} from './apcaAndCssColor.ts';

export interface ContrastReport {
  foreground: { input: string; hex: string; oklch: string };
  background: { input: string; hex: string; oklch: string };
  apca: {
    signedLc: number;
    absLc: number;
    polarity: 'dark-on-light' | 'light-on-dark';
    passesBodyText: boolean; // |Lc| >= 75
    passesLargeTextAndUi: boolean; // |Lc| >= 60
    passesSpotNonText: boolean; // |Lc| >= 45
  };
  wcag21: {
    ratio: number;
    passesAA: boolean; // >= 4.5
    passesAALarge: boolean; // >= 3.0
    passesAAA: boolean; // >= 7.0
  };
  halation: {
    hasRisk: boolean;
    level: 'none' | 'moderate' | 'severe';
    recommendation?: string;
  };
  specVersion: string;
}

function relativeLuminance(hex: string): number {
  const { r, g, b } = hexToRgb(hex);
  return 0.2126 * sRGBToLinear(r) + 0.7152 * sRGBToLinear(g) + 0.0722 * sRGBToLinear(b);
}

export function computeWcagRatio(hex1: string, hex2: string): number {
  const l1 = relativeLuminance(hex1);
  const l2 = relativeLuminance(hex2);
  const brightest = Math.max(l1, l2);
  const darkest = Math.min(l1, l2);
  return Number(((brightest + 0.05) / (darkest + 0.05)).toFixed(2));
}

export function toOklchCoords(hex: string): { l: number; c: number; h: number } {
  const { r, g, b } = hexToRgb(hex);
  const lr = sRGBToLinear(r);
  const lg = sRGBToLinear(g);
  const lb = sRGBToLinear(b);

  const l_ = Math.cbrt(0.4122214708 * lr + 0.5363325363 * lg + 0.0514459929 * lb);
  const m_ = Math.cbrt(0.2119034982 * lr + 0.6806995451 * lg + 0.1073969566 * lb);
  const s_ = Math.cbrt(0.0883024619 * lr + 0.2817188376 * lg + 0.6299787005 * lb);

  const L = 0.2104542553 * l_ + 0.793617785 * m_ - 0.0040720468 * s_;
  const a = 1.9779984951 * l_ - 2.428592205 * m_ + 0.4505937099 * s_;
  const bk = 0.0259040371 * l_ + 0.7827717662 * m_ - 0.808675766 * s_;

  const C = Math.sqrt(a * a + bk * bk);
  let H = Math.atan2(bk, a) * (180 / Math.PI);
  if (H < 0) H += 360;

  return {
    l: Math.round(L * 1000) / 1000,
    c: Math.round(C * 1000) / 1000,
    h: Math.round(H * 10) / 10,
  };
}

export function formatOklchString(hex: string): string {
  const { l, c, h } = toOklchCoords(hex);
  return `oklch(${l} ${c} ${h})`;
}

export function assessHalation(fgHex: string, bgHex: string): ContrastReport['halation'] {
  const fgLum = relativeLuminance(fgHex);
  const bgLum = relativeLuminance(bgHex);
  if (bgLum < 0.05 && fgLum > 0.85) {
    return {
      hasRisk: true,
      level: 'severe',
      recommendation: 'Cap foreground ink luminance below 0.85 (e.g. #E4E4E7) on near-black OLED surfaces to prevent astigmatic halation.',
    };
  }
  if (bgLum < 0.08 && fgLum > 0.78) {
    return {
      hasRisk: true,
      level: 'moderate',
      recommendation: 'Consider stepped zinc foreground ink (#D4D4D8) for comfortable extended dark-mode reading.',
    };
  }
  return { hasRisk: false, level: 'none' };
}

export function computeContrastReport(fgInput: string, bgInput: string): ContrastReport | null {
  const bgParsed = parseCssColor(bgInput);
  if (!bgParsed) return null;
  const fgParsed = parseCssColor(fgInput, undefined, bgParsed.hex);
  if (!fgParsed) return null;

  const signedLc = Number(calcAPCAPrecise(fgParsed.hex, bgParsed.hex).toFixed(1));
  const absLc = Number(Math.abs(signedLc).toFixed(1));
  const ratio = computeWcagRatio(fgParsed.hex, bgParsed.hex);
  const halation = assessHalation(fgParsed.hex, bgParsed.hex);

  return {
    foreground: {
      input: fgInput,
      hex: fgParsed.hex,
      oklch: formatOklchString(fgParsed.hex),
    },
    background: {
      input: bgInput,
      hex: bgParsed.hex,
      oklch: formatOklchString(bgParsed.hex),
    },
    apca: {
      signedLc,
      absLc,
      polarity: signedLc >= 0 ? 'dark-on-light' : 'light-on-dark',
      passesBodyText: absLc >= 75,
      passesLargeTextAndUi: absLc >= 60,
      passesSpotNonText: absLc >= 45,
    },
    wcag21: {
      ratio,
      passesAA: ratio >= 4.5,
      passesAALarge: ratio >= 3.0,
      passesAAA: ratio >= 7.0,
    },
    halation,
    specVersion: 'APCA-W3 0.0.98G-4g + WCAG 2.1',
  };
}

function hslToHexSimple(h: number, s: number, l: number): string {
  const hn = ((h % 360) + 360) % 360;
  const sn = Math.max(0, Math.min(100, s)) / 100;
  const ln = Math.max(0, Math.min(100, l)) / 100;
  const c = (1 - Math.abs(2 * ln - 1)) * sn;
  const x = c * (1 - Math.abs(((hn / 60) % 2) - 1));
  const m = ln - c / 2;
  let r = 0, g = 0, b = 0;
  if (hn < 60) { r = c; g = x; }
  else if (hn < 120) { r = x; g = c; }
  else if (hn < 180) { g = c; b = x; }
  else if (hn < 240) { g = x; b = c; }
  else if (hn < 300) { r = x; b = c; }
  else { r = c; b = x; }
  return rgbToHex((r + m) * 255, (g + m) * 255, (b + m) * 255);
}

function rgbToHslSimple(hex: string): { h: number; s: number; l: number } {
  const { r: r255, g: g255, b: b255 } = hexToRgb(hex);
  const r = r255 / 255, g = g255 / 255, b = b255 / 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b);
  const l = (max + min) / 2;
  let h = 0, s = 0;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case r: h = (g - b) / d + (g < b ? 6 : 0); break;
      case g: h = (b - r) / d + 2; break;
      case b: h = (r - g) / d + 4; break;
    }
    h *= 60;
  }
  return { h: Math.round(h), s: Math.round(s * 100), l: Math.round(l * 100) };
}

export interface DesignTokensBundle {
  prefix: string;
  colors: Array<{ name: string; hex: string; oklch: string }>;
  dtcg: Record<string, any>;
  tailwindV4: string;
  cssVariables: string;
  primaryShadeRamp: Array<{ shade: number; hex: string; oklch: string; wcagWhite: number; wcagBlack: number }>;
}

export function buildDesignTokensBundle(rawColors: string[], rawPrefix = 'brand'): DesignTokensBundle | null {
  const prefix = (rawPrefix || 'brand').toLowerCase().replace(/[^a-z0-9_-]/g, '-').replace(/^-+|-+$/g, '') || 'brand';
  const parsedColors = rawColors
    .map((c) => parseCssColor(c)?.hex)
    .filter((c): c is string => Boolean(c))
    .slice(0, 12);

  if (parsedColors.length === 0) return null;

  const semanticNames = ['primary', 'secondary', 'accent', 'surface', 'muted', 'highlight'];
  const entries = parsedColors.map((hex, i) => ({
    name: semanticNames[i] || `stop-${i + 1}`,
    hex,
    oklch: formatOklchString(hex),
  }));

  const primaryHsl = rgbToHslSimple(parsedColors[0]);
  const shadeStops = [
    { shade: 50, l: 96, sScale: 0.8 },
    { shade: 100, l: 91, sScale: 0.85 },
    { shade: 200, l: 82, sScale: 0.9 },
    { shade: 300, l: 72, sScale: 0.95 },
    { shade: 400, l: 60, sScale: 1.0 },
    { shade: 500, l: 50, sScale: 1.0 },
    { shade: 600, l: 40, sScale: 1.0 },
    { shade: 700, l: 30, sScale: 0.95 },
    { shade: 800, l: 22, sScale: 0.9 },
    { shade: 900, l: 14, sScale: 0.85 },
    { shade: 950, l: 8, sScale: 0.8 },
  ];

  const primaryShadeRamp = shadeStops.map(({ shade, l, sScale }) => {
    const hex = hslToHexSimple(primaryHsl.h, Math.min(100, Math.max(10, primaryHsl.s * sScale)), l);
    return {
      shade,
      hex,
      oklch: formatOklchString(hex),
      wcagWhite: computeWcagRatio(hex, '#FFFFFF'),
      wcagBlack: computeWcagRatio(hex, '#000000'),
    };
  });

  const dtcg: Record<string, any> = {
    [prefix]: {
      ...Object.fromEntries(
        entries.map((e) => [
          e.name,
          {
            $type: 'color',
            $value: e.hex,
            $extensions: { 'com.analogouscolor.oklch': e.oklch },
          },
        ])
      ),
      scale: Object.fromEntries(
        primaryShadeRamp.map((s) => [
          String(s.shade),
          { $type: 'color', $value: s.hex, $extensions: { 'com.analogouscolor.oklch': s.oklch } },
        ])
      ),
    },
  };

  const tailwindV4 = [
    '@theme {',
    ...entries.map((e) => `  --color-${prefix}-${e.name}: ${e.oklch}; /* ${e.hex} */`),
    ...primaryShadeRamp.map((s) => `  --color-${prefix}-${s.shade}: ${s.oklch}; /* ${s.hex} */`),
    '}',
  ].join('\n');

  const cssVariables = [
    ':root {',
    ...entries.map((e) => `  --${prefix}-${e.name}: ${e.hex};`),
    '}',
  ].join('\n');

  return {
    prefix,
    colors: entries,
    dtcg,
    tailwindV4,
    cssVariables,
    primaryShadeRamp,
  };
}
