// ============================================================================
// Source: scripts/build-icons.mjs
// Version: 0.10.0 — 2026-12-11
// Why: The brand mark only exists as src/app/icon.svg, and installed-app icons
//      must be PNG: Android needs 192 and 512, iOS reads apple-icon.png and
//      ignores the manifest, and Chrome wants 16/32/48/128 — 128 is also the
//      icon the Web Store listing shows. Rendering them here keeps one source
//      of truth for all of them. The iPhone/iPad icon (variant C, Farjad, 11 Dec)
//      is green to the edge with the sunrise re-centred, in light, dark and
//      tinted appearances, built from the same paths read out of icon.svg.
// Env / Deps: sharp (already present via Next's image optimisation). Run with
//      `npm run build:icons` after changing the mark; outputs are committed.
// ============================================================================

import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const source = await readFile(join(root, 'src/app/icon.svg'));

// The mark's own rays are cream, so it needs the cream surface behind it to read
// at all; --color-paper is that surface. Padding keeps it off the icon's edges.
const BACKGROUND = '#f7f8f4';
// At 16px a 16% inset leaves an 11px glyph, which reads as a smudge in the
// toolbar. Small icons get less breathing room and more mark.
const PADDING = 0.16;
const SMALL_PADDING = 0.06;
const paddingFor = (size) => (size <= 48 ? SMALL_PADDING : PADDING);

const TARGETS = [
  { file: 'public/icon-192.png', size: 192 },
  { file: 'public/icon-512.png', size: 512 },
  { file: 'src/app/apple-icon.png', size: 180 },
  // Chrome: 16 and 32 in the toolbar and tab, 48 on chrome://extensions, 128
  // in the Web Store listing and the install dialog.
  { file: 'public/icon-16.png', size: 16 },
  { file: 'public/icon-32.png', size: 32 },
  { file: 'public/icon-48.png', size: 48 },
  { file: 'public/icon-128.png', size: 128 },
];

// The Android app's icons for Android 7 (API 24–25), which predate adaptive
// icons; from 8 on, res/mipmap-anydpi-v26 draws the vector mark instead. One
// square and one round file per density, 48dp each.
const ANDROID_RES = 'mobile/android/app/app/src/main/res';
const ANDROID_DENSITIES = { mdpi: 48, hdpi: 72, xhdpi: 96, xxhdpi: 144, xxxhdpi: 192 };
for (const [density, size] of Object.entries(ANDROID_DENSITIES)) {
  TARGETS.push({ file: `${ANDROID_RES}/mipmap-${density}/ic_launcher.png`, size });
  TARGETS.push({ file: `${ANDROID_RES}/mipmap-${density}/ic_launcher_round.png`, size, round: true });
}

// The iPhone app's launch image lives in the same asset catalog; its icon is
// drawn separately below (variant C), not as a padded mark on paper.
const IOS_ASSETS = 'mobile/ios/app/App/App/Assets.xcassets';

for (const { file, size, round, opaque } of TARGETS) {
  const inner = Math.round(size * (1 - paddingFor(size) * 2));
  const mark = await sharp(source, { density: 512 }).resize(inner, inner).png().toBuffer();
  const out = join(root, file);
  await mkdir(dirname(out), { recursive: true });
  let icon = sharp({ create: { width: size, height: size, channels: 4, background: BACKGROUND } })
    .composite([{ input: mark, gravity: 'centre' }]);
  if (round) {
    // The launcher shows the round file as-is, so the circle is cut here.
    const circle = Buffer.from(`<svg width="${size}" height="${size}"><circle cx="${size / 2}" cy="${size / 2}" r="${size / 2}"/></svg>`);
    icon = sharp(await icon.png().toBuffer()).composite([{ input: circle, blend: 'dest-in' }]);
  }
  if (opaque) icon = sharp(await icon.png().toBuffer()).flatten({ background: BACKGROUND }).removeAlpha();
  await icon.png().toFile(out);
  console.log(`wrote ${file} (${size}x${size})`);
}

// The iOS launch image: paper, with the mark at a sixth of the width in the middle
// — the storyboard scales it to fill, so a large mark would be cropped on a phone.
const SPLASH = 2732;
const splashMark = await sharp(source, { density: 1024 }).resize(Math.round(SPLASH / 6)).png().toBuffer();
const splash = await sharp({ create: { width: SPLASH, height: SPLASH, channels: 3, background: BACKGROUND } })
  .composite([{ input: splashMark, gravity: 'centre' }])
  .png()
  .toBuffer();
for (const name of ['splash-2732x2732.png', 'splash-2732x2732-1.png', 'splash-2732x2732-2.png']) {
  const out = join(root, `${IOS_ASSETS}/Splash.imageset/${name}`);
  await mkdir(dirname(out), { recursive: true });
  await sharp(splash).toFile(out);
  console.log(`wrote ${IOS_ASSETS}/Splash.imageset/${name} (${SPLASH}x${SPLASH})`);
}

// ---------------------------------------------------------------------------
// The iPhone/iPad app icon — variant C (Farjad, 11 Dec 2026).
// Green fills the whole canvas; there is no paper tile. The sunrise (sun, bar,
// rays) is re-centred and the page's folded corner stays at the bottom right,
// where it sits when the page itself is scaled to the canvas. The geometry is
// READ from src/app/icon.svg, never copied: the compound evenodd path is split
// into its four subpaths (page outline, sun, bar, fold) and the stroked rays
// are turned into filled capsules (identical when rasterised).
// Three 1024px files in one asset catalog, as appearance variants: iOS 15–17
// use only the light one; iOS 18+ pick dark or tinted from the Home Screen.
// ---------------------------------------------------------------------------
const svgText = source.toString('utf8');
const paths = [...svgText.matchAll(/<path\b([^>]*)\/>/g)].map((m) => m[1]);
const attr = (tag, name) => tag.match(new RegExp(`\\s${name}="([^"]*)"`))?.[1];
const pageTag = paths.find((t) => attr(t, 'fill-rule') === 'evenodd');
const raysTag = paths.find((t) => attr(t, 'stroke'));
if (!pageTag || !raysTag) throw new Error('icon.svg: expected one evenodd page path and one stroked rays path');

// Each subpath after the first opens with a relative `m`; after `Z` the pen is
// back at the previous subpath's start, so the absolute start is that start
// plus the offset. Everything after the moveto is kept as written.
const subpaths = [];
{
  let start = [0, 0];
  for (const part of attr(pageTag, 'd').split(/(?=[Mm])/)) {
    const m = part.match(/^([Mm])\s*(-?[\d.]+)[\s,]*(-?[\d.]+)/);
    if (!m) throw new Error(`icon.svg: cannot read subpath ${part}`);
    const [x, y] = [Number(m[2]), Number(m[3])];
    start = m[1] === 'M' ? [x, y] : [start[0] + x, start[1] + y];
    subpaths.push(`M${start[0]} ${start[1]}${part.slice(m[0].length)}`);
  }
}
if (subpaths.length !== 4) throw new Error(`icon.svg: expected 4 subpaths (page, sun, bar, fold), got ${subpaths.length}`);
const [, SUN, BAR, FOLD] = subpaths;

// The rays: `M x y v dy` and `m dx dy dx dy` pairs, all relative after the
// first moveto. Each moveto + one lineto is one ray segment.
const SEGMENTS = [];
{
  const tokens = attr(raysTag, 'd').match(/[MmVvHhLl]|-?[\d.]+/g);
  let pen = [0, 0];
  let i = 0;
  const num = () => Number(tokens[i++]);
  while (i < tokens.length) {
    const cmd = tokens[i++];
    if (cmd === 'M' || cmd === 'm') {
      const [x, y] = [num(), num()];
      pen = cmd === 'M' ? [x, y] : [pen[0] + x, pen[1] + y];
      // An implicit lineto may follow a moveto's coordinates.
      if (i < tokens.length && !/[A-Za-z]/.test(tokens[i])) {
        const [dx, dy] = [num(), num()];
        const to = cmd === 'M' ? [dx, dy] : [pen[0] + dx, pen[1] + dy];
        SEGMENTS.push([...pen, ...to]);
        pen = to;
      }
    } else if (cmd === 'v') { const to = [pen[0], pen[1] + num()]; SEGMENTS.push([...pen, ...to]); pen = to; }
    else if (cmd === 'h') { const to = [pen[0] + num(), pen[1]]; SEGMENTS.push([...pen, ...to]); pen = to; }
    else throw new Error(`icon.svg: unexpected ray command ${cmd}`);
  }
}
if (SEGMENTS.length !== 3) throw new Error(`icon.svg: expected 3 rays, got ${SEGMENTS.length}`);
const RAY_WIDTH = Number(attr(raysTag, 'stroke-width') ?? 3);

// Colours, each one a globals.css token:
//   #214f40  --color-forest / --color-forest-deep (light) — the light icon's field
//   #f7f8f4  --color-paper (light)                         — the light icon's mark
//   #8cc7ad  --color-forest (dark)                         — the dark icon's mark
const IOS = { field: '#214f40', mark: '#f7f8f4', markDark: '#8cc7ad' };

// A round-capped stroke segment as a filled capsule outline.
const capsule = ([x1, y1, x2, y2], r) => {
  const L = Math.hypot(x2 - x1, y2 - y1);
  const nx = (-(y2 - y1) / L) * r;
  const ny = ((x2 - x1) / L) * r;
  const f = (v) => +v.toFixed(4);
  return `M${f(x1 + nx)} ${f(y1 + ny)}L${f(x2 + nx)} ${f(y2 + ny)}A${r} ${r} 0 0 0 ${f(x2 - nx)} ${f(y2 - ny)}L${f(x1 - nx)} ${f(y1 - ny)}A${r} ${r} 0 0 0 ${f(x1 + nx)} ${f(y1 + ny)}Z`;
};
const ICON = 1024;
const group = (s, tx, ty, inner) => `<g transform="translate(${tx} ${ty}) scale(${s})">${inner}</g>`;
// The page 8..56 (of the 64-unit viewBox) maps onto 0..1024: that is where the
// fold lands. CORNER is the region outside the page's cut diagonal (x+y=95),
// extended so the canvas edge never shows a seam.
const sPage = ICON / 48;
const oPage = -8 * sPage;
const CORNER = 'M35 60L60 35V60Z';
// The sunrise at 17x (its 31-unit width with round caps ≈ 51.5% of the canvas),
// centred horizontally and its centre (32, 26.75) at 482px, 30px above the
// middle — ≈ 51.5% × 47.3% for its visual centre, leaving a gap above the fold.
const sSun = 17;
const oSunX = ICON / 2 - 32 * sSun;
const oSunY = 482 - 26.75 * sSun;
const iconSvg = (mark, field) => {
  const sunrise = `<path d="${SUN}" fill="${mark}"/><path d="${BAR}" fill="${mark}"/><path d="${SEGMENTS.map((sg) => capsule(sg, RAY_WIDTH / 2)).join('')}" fill="${mark}"/>`;
  const fold = `<path d="${FOLD}" fill="${mark}"/><path d="${CORNER}" fill="${mark}"/>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${ICON}" height="${ICON}" viewBox="0 0 ${ICON} ${ICON}">${field ? `<rect width="${ICON}" height="${ICON}" fill="${field}"/>` : ''}${group(sSun, oSunX, oSunY, sunrise)}${group(sPage, oPage, oPage, fold)}</svg>`;
};

const APPICON = `${IOS_ASSETS}/AppIcon.appiconset`;
const appearances = [
  // Light: opaque, no alpha — the App Store rejects an icon with one.
  { file: 'AppIcon-1024.png', svg: iconSvg(IOS.mark, IOS.field) },
  // Dark: the mark alone on a transparent canvas; iOS supplies the dark
  // background behind it, as Apple's dark-icon guidance asks.
  { file: 'AppIcon-1024-dark.png', svg: iconSvg(IOS.markDark, null), luminosity: 'dark', alpha: true },
  // Tinted: a grayscale image the system tints; white mark on black.
  { file: 'AppIcon-1024-tinted.png', svg: iconSvg('#ffffff', '#000000'), luminosity: 'tinted', gray: true },
];
await rm(join(root, APPICON), { recursive: true, force: true });
await mkdir(join(root, APPICON), { recursive: true });
for (const { file, svg, alpha, gray } of appearances) {
  let img = sharp(Buffer.from(svg), { density: 72 }).resize(ICON, ICON);
  if (!alpha) img = img.flatten({ background: '#000000' }).removeAlpha();
  if (gray) img = img.grayscale().toColourspace('b-w');
  await img.png().toFile(join(root, APPICON, file));
  console.log(`wrote ${APPICON}/${file} (${ICON}x${ICON})`);
}
const contents = {
  images: appearances.map(({ file, luminosity }) => ({
    ...(luminosity ? { appearances: [{ appearance: 'luminosity', value: luminosity }] } : {}),
    filename: file,
    idiom: 'universal',
    platform: 'ios',
    size: `${ICON}x${ICON}`,
  })),
  info: { author: 'xcode', version: 1 },
};
await writeFile(join(root, APPICON, 'Contents.json'), `${JSON.stringify(contents, null, 2)}\n`);
console.log(`wrote ${APPICON}/Contents.json`);
