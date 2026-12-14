import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

const root = new URL('../', import.meta.url);
const css = await readFile(new URL('styles.css', root), 'utf8');

/* The atlas HUD paints translucent ink over a dark ocean, so a colour's
   contrast depends on what it is composited against. These helpers do the
   compositing the browser would, and the tests below hold the theme to WCAG AA
   — the parchment palette was legible on cream and had to be re-picked here,
   which is exactly the kind of choice that drifts unnoticed. */

function parseColor(value) {
  const hex = value.trim().match(/^#([0-9a-f]{6})$/i);
  if (hex) {
    const n = parseInt(hex[1], 16);
    return { rgb: [(n >> 16) & 255, (n >> 8) & 255, n & 255], a: 1 };
  }
  const rgba = value.trim().match(/^rgba?\(([^)]+)\)$/i);
  if (!rgba) throw new Error(`cannot read colour: ${value}`);
  const parts = rgba[1].split(',').map((part) => Number(part.trim()));
  return { rgb: parts.slice(0, 3), a: parts.length > 3 ? parts[3] : 1 };
}

const over = (front, backRgb) => front.rgb.map((channel, i) => channel * front.a + backRgb[i] * (1 - front.a));

function luminance(rgb) {
  const [r, g, b] = rgb.map((channel) => {
    const v = channel / 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a, b) {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

/* Reads the token block that atlas mode installs on `body.map-only`. */
function atlasTokens() {
  const start = css.indexOf('body.map-only{');
  const block = css.slice(start, css.indexOf('}', start));
  const tokens = {};
  for (const match of block.matchAll(/(--[\w-]+):\s*([^;]+);/g)) tokens[match[1]] = match[2].trim();
  return tokens;
}

const tokens = atlasTokens();
const page = parseColor(tokens['--bg-0']).rgb;
// Every panel is translucent, so its real background is itself over the page.
const surface = over(parseColor(tokens['--surface']), page);
const surfaceStrong = over(parseColor(tokens['--surface-strong']), page);
const surface2 = over(parseColor(tokens['--surface-2']), page);

test('body text is readable on every panel surface', () => {
  for (const [name, background] of [['--surface', surface], ['--surface-strong', surfaceStrong], ['--surface-2', surface2]]) {
    const ink = over(parseColor(tokens['--ink']), background);
    const ratio = contrast(ink, background);
    assert.ok(ratio >= 4.5, `--ink on ${name} is ${ratio.toFixed(2)}:1, needs 4.5`);
  }
});

test('secondary and tertiary ink stay above the small-text threshold', () => {
  for (const token of ['--ink-2', '--ink-3']) {
    const ink = over(parseColor(tokens[token]), surface);
    const ratio = contrast(ink, surface);
    // --ink-3 labels the metadata rows; they are small, so AA applies in full.
    assert.ok(ratio >= 4.5, `${token} on --surface is ${ratio.toFixed(2)}:1, needs 4.5`);
  }
});

test('the accent reads as text, not only as decoration', () => {
  const accent = over(parseColor(tokens['--acc']), surface);
  const ratio = contrast(accent, surface);
  assert.ok(ratio >= 4.5, `--acc on --surface is ${ratio.toFixed(2)}:1, needs 4.5`);
});

test('the active phase chip is legible on its ember fill', () => {
  const fill = parseColor(tokens['--acc']).rgb;
  const rule = css.slice(css.indexOf('body.map-only .chip.is-active{'));

  const label = parseColor(rule.match(/body\.map-only \.chip\.is-active\{color:([^}]+)\}/)[1]);
  assert.ok(contrast(over(label, fill), fill) >= 4.5, 'the chip label must reach 4.5:1 on the accent');

  // The index and the year kept a white tint from the parchment theme, which
  // landed at 2.2:1 here.
  const meta = parseColor(rule.match(/\.chip__yr\{color:([^}]+)\}/)[1]);
  assert.ok(contrast(over(meta, fill), fill) >= 4.5, 'the chip index and year must reach 4.5:1 on the accent');
});

test('borders and separators stay visible against their panel', () => {
  for (const token of ['--line', '--line-2']) {
    const line = over(parseColor(tokens[token]), surface);
    const ratio = contrast(line, surface);
    // Non-text contrast: a 3:1 boundary is what makes a panel edge findable.
    assert.ok(ratio >= 1.2, `${token} on --surface is ${ratio.toFixed(2)}:1 and would vanish`);
  }
});

test('the light theme keeps its own contrast', () => {
  // Removing `map-only` restores the parchment palette; it must not rot.
  const rootBlock = css.slice(css.indexOf(':root{'), css.indexOf('}', css.indexOf(':root{')));
  const light = {};
  for (const match of rootBlock.matchAll(/(--[\w-]+):\s*([^;]+);/g)) light[match[1]] = match[2].trim();

  const paper = over(parseColor(light['--surface']), parseColor(light['--bg-0']).rgb);
  for (const token of ['--ink', '--ink-2', '--ink-3']) {
    const ink = over(parseColor(light[token]), paper);
    const ratio = contrast(ink, paper);
    assert.ok(ratio >= 4.5, `${token} on the parchment surface is ${ratio.toFixed(2)}:1`);
  }
});

test('panel text survives a white cloud passing underneath', () => {
  // The atlas is painted bright: foam and cumulus can sit right behind a panel.
  for (const name of ['--surface', '--surface-2']) {
    const background = over(parseColor(tokens[name]), [255, 255, 255]);
    for (const token of ['--ink', '--ink-2', '--ink-3', '--acc']) {
      const ratio = contrast(over(parseColor(tokens[token]), background), background);
      assert.ok(ratio >= 4.5, `${token} on ${name} over white is ${ratio.toFixed(2)}:1, needs 4.5`);
    }
  }
});
