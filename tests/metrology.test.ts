import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calcAPCAPrecise,
  parseCssColor,
  computeContrastReport,
  computeWcagRatio,
  assessHalation,
  generateAllSchemes,
  oklchToHex,
} from '../src/index.ts';

test('APCA-W3 (0.0.98G-4g): dark-on-light and light-on-dark polarity correctness', () => {
  const darkOnLight = calcAPCAPrecise('#18181B', '#FAF9F6');
  const lightOnDark = calcAPCAPrecise('#E4E4E7', '#09090B');
  assert.ok(darkOnLight > 75, `expected darkOnLight > 75, got ${darkOnLight}`);
  assert.ok(lightOnDark < -75, `expected lightOnDark < -75, got ${lightOnDark}`);

  // Reversed fg/bg: WCAG ratio must remain symmetric while APCA signed Lc flips polarity asymmetrically
  const fwd = computeContrastReport('#FFFFFF', '#09090B');
  const rev = computeContrastReport('#09090B', '#FFFFFF');
  assert.ok(fwd && rev);
  assert.equal(fwd.wcag21.ratio, rev.wcag21.ratio);
  assert.equal(fwd.apca.signedLc, -107.8);
  assert.equal(rev.apca.signedLc, 105.9);
  assert.equal(fwd.apca.polarity, 'light-on-dark');
  assert.equal(rev.apca.polarity, 'dark-on-light');
});

test('CSS Color 4 parser: parses oklch, oklab, and rgb alpha compositing', () => {
  const c1 = parseCssColor('oklch(0.6 0.18 265)');
  assert.ok(c1 && /^#[0-9A-F]{6}$/.test(c1.hex));
  assert.equal(c1.colorSpace, 'oklch');

  const c2 = parseCssColor('rgba(79, 70, 229, 0.5)');
  assert.ok(c2 && Math.abs(c2.alpha - 0.5) < 0.01);
});

test('computeContrastReport: flags halation risk on #FFFFFF text over #09090B obsidian', () => {
  const harsh = assessHalation('#FFFFFF', '#09090B');
  assert.equal(harsh.hasRisk, true);

  const report = computeContrastReport('#E4E4E7', '#09090B');
  assert.ok(report, 'computeContrastReport should return a valid report');
  assert.equal(report.apca.passesBodyText, true);
  assert.equal(report.wcag21.passesAAA, true);
  assert.ok(computeWcagRatio('#E4E4E7', '#09090B') >= 15);
});

test('schemeEngine: builds all 9 harmonic schemes with RYB & OKLCH calibration', () => {
  const hex = oklchToHex(0.62, 0.19, 265);
  assert.match(hex, /^#[0-9A-F]{6}$/);

  const schemes = generateAllSchemes(hex, { model: 'oklch', spread: 30, mood: 'pure' });
  assert.equal(schemes.length, 9);
  for (const s of schemes) {
    assert.ok(s.colors.length >= 2);
  }
});
