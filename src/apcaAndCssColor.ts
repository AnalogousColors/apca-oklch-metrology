// Pure TypeScript APCA-W3 (0.0.98G-4g) & CSS Color 4 Parser Engine
// Zero runtime dependencies so both Astro/Vite bundles and Node.js native test runner execute identically.

export interface RGB {
  r: number; // 0-255
  g: number; // 0-255
  b: number; // 0-255
}

export interface HSL {
  h: number; // 0-360
  s: number; // 0-100
  l: number; // 0-100
}

export interface ParsedCssColor {
  hex: string;
  alpha: number;
  colorSpace: 'srgb' | 'oklch' | 'oklab' | 'display-p3';
}

export function hexToRgb(hex: string): RGB {
  let cleaned = hex.replace('#', '');
  if (cleaned.length === 3) {
    cleaned = cleaned.split('').map((c) => c + c).join('');
  }
  const num = parseInt(cleaned, 16);
  return {
    r: (num >> 16) & 255,
    g: (num >> 8) & 255,
    b: num & 255,
  };
}

export function rgbToHex(r: number, g: number, b: number): string {
  const clamp = (n: number) => Math.max(0, Math.min(255, Math.round(n)));
  const toHex = (n: number) => clamp(n).toString(16).padStart(2, '0').toUpperCase();
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

export function hslToRgb(h: number, s: number, l: number): RGB {
  h = ((h % 360) + 360) % 360;
  s = Math.max(0, Math.min(100, s)) / 100;
  l = Math.max(0, Math.min(100, l)) / 100;

  const c = (1 - Math.abs(2 * l - 1)) * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = l - c / 2;
  let r = 0;
  let g = 0;
  let b = 0;

  if (h < 60) {
    r = c; g = x; b = 0;
  } else if (h < 120) {
    r = x; g = c; b = 0;
  } else if (h < 180) {
    r = 0; g = c; b = x;
  } else if (h < 240) {
    r = 0; g = x; b = c;
  } else if (h < 300) {
    r = x; g = 0; b = c;
  } else {
    r = c; g = 0; b = x;
  }

  return {
    r: Math.round((r + m) * 255),
    g: Math.round((g + m) * 255),
    b: Math.round((b + m) * 255),
  };
}

export function sRGBToLinear(c: number): number {
  const norm = Math.max(0, Math.min(255, c)) / 255;
  return norm <= 0.04045 ? norm / 12.92 : Math.pow((norm + 0.055) / 1.055, 2.4);
}

export function linearToSRGB(c: number): number {
  c = Math.max(0, Math.min(1, c));
  const s = c <= 0.0031308 ? 12.92 * c : 1.055 * Math.pow(c, 1 / 2.4) - 0.055;
  return Math.round(s * 255);
}

export function xyzToRgb(x: number, y: number, z: number): RGB {
  x /= 100;
  y /= 100;
  z /= 100;
  const lr = x * 3.2404542 + y * -1.5371385 + z * -0.4985314;
  const lg = x * -0.9692660 + y * 1.8760108 + z * 0.0415560;
  const lb = x * 0.0556434 + y * -0.2040259 + z * 1.0572252;
  return {
    r: linearToSRGB(lr),
    g: linearToSRGB(lg),
    b: linearToSRGB(lb),
  };
}

export function oklabToRgb(L: number, a: number, b: number): RGB {
  const l_ = L + 0.3963377774 * a + 0.2158037573 * b;
  const m_ = L - 0.1055613458 * a - 0.0638541728 * b;
  const s_ = L - 0.0894841775 * a - 1.2914855480 * b;

  const l3 = l_ * l_ * l_;
  const m3 = m_ * m_ * m_;
  const s3 = s_ * s_ * s_;

  const lr = +4.0767439362 * l3 - 3.3077115913 * m3 + 0.2309699292 * s3;
  const lg = -1.2684380046 * l3 + 2.6097574011 * m3 - 0.3413193965 * s3;
  const lb = -0.0041960863 * l3 - 0.7034186147 * m3 + 1.7076147010 * s3;

  return {
    r: linearToSRGB(lr),
    g: linearToSRGB(lg),
    b: linearToSRGB(lb),
  };
}

/**
 * Canonical APCA-W3 (0.0.98G-4g) Accessible Perceptual Contrast Algorithm.
 * Returns signed Lc with 1 decimal place (positive = dark text on light bg, negative = light text on dark bg).
 */
export function calcAPCAPrecise(txtHex: string, bgHex: string): number {
  const fgRgb = hexToRgb(txtHex);
  const bgRgb = hexToRgb(bgHex);
  if (
    !fgRgb || !bgRgb ||
    Number.isNaN(fgRgb.r) || Number.isNaN(fgRgb.g) || Number.isNaN(fgRgb.b) ||
    Number.isNaN(bgRgb.r) || Number.isNaN(bgRgb.g) || Number.isNaN(bgRgb.b)
  ) {
    return 0;
  }

  const sRGBtoY = (r: number, g: number, b: number) => {
    const lR = Math.pow(Math.max(0, Math.min(255, r)) / 255, 2.4);
    const lG = Math.pow(Math.max(0, Math.min(255, g)) / 255, 2.4);
    const lB = Math.pow(Math.max(0, Math.min(255, b)) / 255, 2.4);
    return 0.2126729 * lR + 0.7151522 * lG + 0.0721750 * lB;
  };

  const yTxt = sRGBtoY(fgRgb.r, fgRgb.g, fgRgb.b);
  const yBg = sRGBtoY(bgRgb.r, bgRgb.g, bgRgb.b);

  const blkThrs = 0.022;
  const blkClmp = 1.414;
  const normTxt = yTxt > blkThrs ? yTxt : yTxt + Math.pow(blkThrs - yTxt, blkClmp);
  const normBg = yBg > blkThrs ? yBg : yBg + Math.pow(blkThrs - yBg, blkClmp);

  if (Math.abs(normBg - normTxt) < 0.0005) return 0;

  const loClip = 0.1;
  const loOffset = 0.027;
  let outputContrast = 0;

  if (normBg > normTxt) {
    const SAPC = (Math.pow(normBg, 0.56) - Math.pow(normTxt, 0.57)) * 1.14;
    outputContrast = SAPC < loClip ? 0 : SAPC - loOffset;
  } else {
    const SAPC = (Math.pow(normBg, 0.65) - Math.pow(normTxt, 0.62)) * 1.14;
    outputContrast = SAPC > -loClip ? 0 : SAPC + loOffset;
  }

  return Math.round(outputContrast * 1000) / 10;
}

export function calcAPCA(txtHex: string, bgHex: string): number {
  return Math.round(calcAPCAPrecise(txtHex, bgHex));
}

const CSS_NAMED_COLORS: Record<string, string> = {
  white: '#FFFFFF',
  black: '#000000',
  red: '#FF0000',
  green: '#008000',
  blue: '#0000FF',
  yellow: '#FFFF00',
  cyan: '#00FFFF',
  aqua: '#00FFFF',
  magenta: '#FF00FF',
  fuchsia: '#FF00FF',
  gray: '#808080',
  grey: '#808080',
  silver: '#C0C0C0',
  maroon: '#800000',
  olive: '#808000',
  lime: '#00FF00',
  teal: '#008080',
  navy: '#000080',
  purple: '#800080',
  orange: '#FFA500',
  pink: '#FFC0CB',
  indigo: '#4B0082',
  violet: '#EE82EE',
  rebeccapurple: '#663399',
  whitesmoke: '#F5F5F5',
  ivory: '#FFFFF0',
  snow: '#FFFAFA',
  ghostwhite: '#F8F8FF',
  aliceblue: '#F0F8FF',
};

function parseCssAlpha(rawAlpha?: string): number {
  if (!rawAlpha) return 1;
  const trimmed = rawAlpha.trim();
  if (trimmed.endsWith('%')) {
    const val = parseFloat(trimmed.slice(0, -1));
    return Number.isNaN(val) ? 1 : Math.max(0, Math.min(1, val / 100));
  }
  const val = parseFloat(trimmed);
  return Number.isNaN(val) ? 1 : Math.max(0, Math.min(1, val));
}

function parseCssAngleDeg(rawAngle: string): number {
  const s = rawAngle.trim().toLowerCase();
  const num = parseFloat(s);
  if (Number.isNaN(num)) return 0;
  if (s.endsWith('turn')) return num * 360;
  if (s.endsWith('rad')) return (num * 180) / Math.PI;
  if (s.endsWith('grad')) return num * 0.9;
  return num;
}

function parseCssUnitOrPct(token: string, pctScale: number, rawScale: number = 1): number {
  const s = token.trim();
  const num = parseFloat(s);
  if (Number.isNaN(num)) return 0;
  return s.endsWith('%') ? (num / 100) * pctScale : num * rawScale;
}

export function compositeRgbaOverHex(
  r: number,
  g: number,
  b: number,
  alpha: number,
  bgHex: string
): string {
  const a = Math.max(0, Math.min(1, alpha));
  if (a >= 0.999) return rgbToHex(r, g, b);
  const bg = hexToRgb(bgHex);
  if (!bg || Number.isNaN(bg.r)) return rgbToHex(r, g, b);
  return rgbToHex(
    r * a + bg.r * (1 - a),
    g * a + bg.g * (1 - a),
    b * a + bg.b * (1 - a)
  );
}

export function parseCssColor(
  raw: string,
  customVars?: Map<string, string>,
  backdropHex?: string,
  depth: number = 0
): ParsedCssColor | null {
  if (!raw || typeof raw !== 'string' || depth > 5) return null;
  let s = raw.trim().replace(/\s*!important\s*$/i, '').trim();
  if (!s) return null;

  if (/^var\(/i.test(s)) {
    const inner = s.slice(4, s.lastIndexOf(')')).trim();
    const commaIdx = inner.indexOf(',');
    const varName = (commaIdx === -1 ? inner : inner.slice(0, commaIdx)).trim();
    const fallback = commaIdx === -1 ? '' : inner.slice(commaIdx + 1).trim();
    const resolved = customVars?.get(varName);
    if (resolved) {
      const parsedVar = parseCssColor(resolved, customVars, backdropHex, depth + 1);
      if (parsedVar) return parsedVar;
    }
    if (fallback) {
      return parseCssColor(fallback, customVars, backdropHex, depth + 1);
    }
    return null;
  }

  const lower = s.toLowerCase();
  if (lower === 'transparent') {
    return backdropHex ? { hex: backdropHex.toUpperCase(), alpha: 0, colorSpace: 'srgb' } : null;
  }
  if (lower === 'inherit' || lower === 'initial' || lower === 'unset' || lower === 'currentcolor' || lower === 'none') {
    return null;
  }
  if (CSS_NAMED_COLORS[lower]) {
    return { hex: CSS_NAMED_COLORS[lower], alpha: 1, colorSpace: 'srgb' };
  }

  const hexMatch = lower.match(/^#([0-9a-f]{3,8})$/i);
  if (hexMatch) {
    const rawHex = hexMatch[1];
    let r = 0, g = 0, b = 0, alpha = 1;
    if (rawHex.length === 3 || rawHex.length === 4) {
      r = parseInt(rawHex[0] + rawHex[0], 16);
      g = parseInt(rawHex[1] + rawHex[1], 16);
      b = parseInt(rawHex[2] + rawHex[2], 16);
      if (rawHex.length === 4) alpha = parseInt(rawHex[3] + rawHex[3], 16) / 255;
    } else if (rawHex.length === 6 || rawHex.length === 8) {
      r = parseInt(rawHex.slice(0, 2), 16);
      g = parseInt(rawHex.slice(2, 4), 16);
      b = parseInt(rawHex.slice(4, 6), 16);
      if (rawHex.length === 8) alpha = parseInt(rawHex.slice(6, 8), 16) / 255;
    } else {
      return null;
    }
    const hex = backdropHex && alpha < 1
      ? compositeRgbaOverHex(r, g, b, alpha, backdropHex)
      : rgbToHex(r, g, b);
    return { hex, alpha, colorSpace: 'srgb' };
  }

  const rgbMatch = lower.match(/^rgba?\(\s*([^)]+)\s*\)$/i);
  if (rgbMatch) {
    const [colorPart, alphaPart] = rgbMatch[1].split('/').map((p) => p.trim());
    const parts = colorPart.includes(',')
      ? colorPart.split(',').map((p) => p.trim())
      : colorPart.split(/\s+/);
    if (parts.length >= 3) {
      const r = Math.max(0, Math.min(255, parseCssUnitOrPct(parts[0], 255)));
      const g = Math.max(0, Math.min(255, parseCssUnitOrPct(parts[1], 255)));
      const b = Math.max(0, Math.min(255, parseCssUnitOrPct(parts[2], 255)));
      const alpha = parseCssAlpha(alphaPart ?? parts[3]);
      if (alpha === 0 && !backdropHex) return null;
      const hex = backdropHex && alpha < 1
        ? compositeRgbaOverHex(r, g, b, alpha, backdropHex)
        : rgbToHex(r, g, b);
      return { hex, alpha, colorSpace: 'srgb' };
    }
  }

  const hslMatch = lower.match(/^hsla?\(\s*([^)]+)\s*\)$/i);
  if (hslMatch) {
    const [colorPart, alphaPart] = hslMatch[1].split('/').map((p) => p.trim());
    const parts = colorPart.includes(',')
      ? colorPart.split(',').map((p) => p.trim())
      : colorPart.split(/\s+/);
    if (parts.length >= 3) {
      const h = parseCssAngleDeg(parts[0]);
      const sat = parseCssUnitOrPct(parts[1], 100);
      const lig = parseCssUnitOrPct(parts[2], 100);
      const alpha = parseCssAlpha(alphaPart ?? parts[3]);
      if (alpha === 0 && !backdropHex) return null;
      const rgb = hslToRgb(h, sat, lig);
      const hex = backdropHex && alpha < 1
        ? compositeRgbaOverHex(rgb.r, rgb.g, rgb.b, alpha, backdropHex)
        : rgbToHex(rgb.r, rgb.g, rgb.b);
      return { hex, alpha, colorSpace: 'srgb' };
    }
  }

  const oklchMatch = lower.match(/^oklch\(\s*([^)]+)\s*\)$/i);
  if (oklchMatch) {
    const [colorPart, alphaPart] = oklchMatch[1].split('/').map((p) => p.trim());
    const parts = colorPart.split(/\s+/);
    if (parts.length >= 3) {
      const l = parseCssUnitOrPct(parts[0], 1);
      const c = parseCssUnitOrPct(parts[1], 0.4);
      const hDeg = parseCssAngleDeg(parts[2]);
      const alpha = parseCssAlpha(alphaPart);
      if (alpha === 0 && !backdropHex) return null;
      const rad = (hDeg * Math.PI) / 180;
      const rgb = oklabToRgb(l, c * Math.cos(rad), c * Math.sin(rad));
      const hex = backdropHex && alpha < 1
        ? compositeRgbaOverHex(rgb.r, rgb.g, rgb.b, alpha, backdropHex)
        : rgbToHex(rgb.r, rgb.g, rgb.b);
      return { hex, alpha, colorSpace: 'oklch' };
    }
  }

  const oklabMatch = lower.match(/^oklab\(\s*([^)]+)\s*\)$/i);
  if (oklabMatch) {
    const [colorPart, alphaPart] = oklabMatch[1].split('/').map((p) => p.trim());
    const parts = colorPart.split(/\s+/);
    if (parts.length >= 3) {
      const l = parseCssUnitOrPct(parts[0], 1);
      const a = parseCssUnitOrPct(parts[1], 0.4);
      const b = parseCssUnitOrPct(parts[2], 0.4);
      const alpha = parseCssAlpha(alphaPart);
      if (alpha === 0 && !backdropHex) return null;
      const rgb = oklabToRgb(l, a, b);
      const hex = backdropHex && alpha < 1
        ? compositeRgbaOverHex(rgb.r, rgb.g, rgb.b, alpha, backdropHex)
        : rgbToHex(rgb.r, rgb.g, rgb.b);
      return { hex, alpha, colorSpace: 'oklab' };
    }
  }

  const p3Match = lower.match(/^color\(\s*display-p3\s+([^)]+)\s*\)$/i);
  if (p3Match) {
    const [colorPart, alphaPart] = p3Match[1].split('/').map((p) => p.trim());
    const parts = colorPart.split(/\s+/);
    if (parts.length >= 3) {
      const toLin = (v: number) => (v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4));
      const pr = toLin(parseCssUnitOrPct(parts[0], 1));
      const pg = toLin(parseCssUnitOrPct(parts[1], 1));
      const pb = toLin(parseCssUnitOrPct(parts[2], 1));
      const alpha = parseCssAlpha(alphaPart);
      if (alpha === 0 && !backdropHex) return null;
      const X = (0.4865709486482162 * pr + 0.26566769316909306 * pg + 0.1982172852343625 * pb) * 100;
      const Y = (0.2289745640697488 * pr + 0.6917385218365064 * pg + 0.079286914093745 * pb) * 100;
      const Z = (0.04511338185890264 * pg + 1.043944368900976 * pb) * 100;
      const rgb = xyzToRgb(X, Y, Z);
      const hex = backdropHex && alpha < 1
        ? compositeRgbaOverHex(rgb.r, rgb.g, rgb.b, alpha, backdropHex)
        : rgbToHex(rgb.r, rgb.g, rgb.b);
      return { hex, alpha, colorSpace: 'display-p3' };
    }
  }

  return null;
}

const TAILWIND_NEUTRAL_PALETTE: Record<string, Record<string, string>> = {
  slate: { '50': '#F8FAFC', '100': '#F1F5F9', '200': '#E2E8F0', '300': '#CBD5E1', '400': '#94A3B8', '500': '#64748B', '600': '#475569', '700': '#334155', '800': '#1E293B', '900': '#0F172A', '950': '#020617' },
  gray: { '50': '#F9FAFB', '100': '#F3F4F6', '200': '#E5E7EB', '300': '#D1D5DB', '400': '#9CA3AF', '500': '#6B7280', '600': '#4B5563', '700': '#374151', '800': '#1F2937', '900': '#111827', '950': '#030712' },
  zinc: { '50': '#FAFAFA', '100': '#F4F4F5', '200': '#E4E4E7', '300': '#D4D4D8', '400': '#A1A1AA', '500': '#71717A', '600': '#52525B', '700': '#3F3F46', '800': '#27272A', '900': '#18181B', '950': '#09090B' },
  neutral: { '50': '#FAFAFA', '100': '#F5F5F5', '200': '#E5E5E5', '300': '#D4D4D4', '400': '#A3A3A3', '500': '#737373', '600': '#525252', '700': '#404040', '800': '#262626', '900': '#171717', '950': '#0A0A0A' },
  stone: { '50': '#FAFAF9', '100': '#F5F5F4', '200': '#E7E5E4', '300': '#D6D3D1', '400': '#A8A29E', '500': '#78716C', '600': '#57534E', '700': '#44403C', '800': '#292524', '900': '#1C1917', '950': '#0C0A09' },
};

function resolveTailwindColorClass(cls: string, vars?: Map<string, string>): string | null {
  const clean = cls.replace(/^(?:dark:|light:)/i, '').replace(/^(?:bg|text)-/, '').split('/')[0];
  if (clean === 'white') return '#FFFFFF';
  if (clean === 'black') return '#000000';
  if (clean.startsWith('[') && clean.endsWith(']')) {
    const inner = clean.slice(1, -1).replace(/_/g, ' ');
    return parseCssColor(inner, vars)?.hex || null;
  }
  const m = clean.match(/^(slate|gray|zinc|neutral|stone)-(50|100|200|300|400|500|600|700|800|900|950)$/);
  if (m) {
    return TAILWIND_NEUTRAL_PALETTE[m[1]]?.[m[2]] || null;
  }
  return null;
}

/**
 * Extracts inline `style="..."` and Tailwind `bg-*` / `text-*` utility classes
 * directly from `<html>` and `<body>` elements in static HTML.
 */
export function extractHtmlBodyTokens(
  html: string,
  vars?: Map<string, string>
): { canvasHex: string | null; inkHex: string | null; isDarkDefault: boolean } {
  const htmlTag = html.match(/<html\b([^>]*)>/i)?.[1] || '';
  const bodyTag = html.match(/<body\b([^>]*)>/i)?.[1] || '';

  const htmlClass = htmlTag.match(/\bclass=["']([^"']*)["']/i)?.[1] || '';
  const bodyClass = bodyTag.match(/\bclass=["']([^"']*)["']/i)?.[1] || '';
  const htmlDataTheme = htmlTag.match(/\bdata-theme=["']([^"']*)["']/i)?.[1] || '';

  const isDarkDefault =
    /\bdark\b/i.test(htmlClass) ||
    /\bdark\b/i.test(bodyClass) ||
    htmlDataTheme.toLowerCase() === 'dark';

  const htmlStyle = htmlTag.match(/\bstyle=["']([^"']*)["']/i)?.[1] || '';
  const bodyStyle = bodyTag.match(/\bstyle=["']([^"']*)["']/i)?.[1] || '';

  let canvasHex: string | null = null;
  let inkHex: string | null = null;

  for (const styleStr of [bodyStyle, htmlStyle]) {
    if (!styleStr) continue;
    if (!canvasHex) {
      const bgMatch = styleStr.match(/(?:^|;)\s*background(?:-color)?\s*:\s*([^;]+)/i);
      if (bgMatch?.[1]) {
        const parsed = parseCssColor(bgMatch[1], vars);
        if (parsed && parsed.alpha > 0) canvasHex = parsed.hex;
      }
    }
    if (!inkHex) {
      const colorMatch = styleStr.match(/(?:^|;)\s*color\s*:\s*([^;]+)/i);
      if (colorMatch?.[1]) {
        const parsed = parseCssColor(colorMatch[1], vars, canvasHex || undefined);
        if (parsed && parsed.alpha > 0) inkHex = parsed.hex;
      }
    }
  }

  const allClasses = `${bodyClass} ${htmlClass}`.split(/\s+/).filter(Boolean);

  if (!canvasHex) {
    if (isDarkDefault) {
      const darkBgCls = allClasses.find((c) => /^dark:bg-/i.test(c));
      if (darkBgCls) canvasHex = resolveTailwindColorClass(darkBgCls, vars);
    }
    if (!canvasHex) {
      const baseBgCls = allClasses.find((c) => /^bg-/i.test(c));
      if (baseBgCls) canvasHex = resolveTailwindColorClass(baseBgCls, vars);
    }
  }

  if (!inkHex) {
    if (isDarkDefault) {
      const darkTextCls = allClasses.find((c) => /^dark:text-/i.test(c));
      if (darkTextCls) inkHex = resolveTailwindColorClass(darkTextCls, vars);
    }
    if (!inkHex) {
      const baseTextCls = allClasses.find((c) => /^text-/i.test(c));
      if (baseTextCls) inkHex = resolveTailwindColorClass(baseTextCls, vars);
    }
  }

  return { canvasHex, inkHex, isDarkDefault };
}
