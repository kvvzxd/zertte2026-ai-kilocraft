// Renders the Android (TWA) launcher, notification and shortcut icons from the PWA favicon.
// Run: node scripts/gen-android-icons.mjs
import sharp from 'sharp';
import { mkdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const res = fileURLToPath(new URL('../apps/android/app/src/main/res/', import.meta.url));
const face = readFileSync(new URL('../apps/web/public/icons/favicon.svg', import.meta.url), 'utf8').trim();
const BRAND = '#0EA5E9';

// Face without the rounded blue tile: the adaptive-icon background layer supplies the colour.
const faceInner = face.replace(/^<svg[^>]*>/, '').replace(/<\/svg>$/, '').replace(/<rect[^>]*\/>/, '');

// Adaptive foreground: 108dp canvas, only the central 66dp circle is guaranteed visible.
// The smile ends are ~103 units from the face centre (100,112) → scale 33/103.
const adaptive = (inner) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 108 108"><g transform="translate(22 18) scale(0.32)">${inner}</g></svg>`;

// Monochrome (Android 13 themed icons) and notification icon: white silhouette with cut-out eyes
// and nose on transparency, same shape as the PWA badge (N3: anything opaque renders as a grey square).
const monoSvg = (vb, transform) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vb}"><defs><mask id="m" maskUnits="userSpaceOnUse" x="-50" y="-50" width="300" height="300"><rect x="-50" y="-50" width="300" height="300" fill="#fff"/><g fill="none" stroke="#000" stroke-width="12" stroke-linecap="round"><path d="M62 106 q12 -14 24 0"/><path d="M114 106 q12 -14 24 0"/></g><path d="M88 128 q12 -8 24 0 q-3 10 -12 12 q-9 -2 -12 -12 Z" fill="#000"/></mask></defs><g transform="${transform}"><g fill="#fff" mask="url(#m)"><circle cx="50" cy="62" r="24"/><circle cx="150" cy="62" r="24"/><ellipse cx="100" cy="110" rx="74" ry="64"/></g></g></svg>`;

// Lucide glyphs (ISC) for the launcher shortcuts, white on a brand circle.
const glyph = (paths) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48"><circle cx="24" cy="24" r="24" fill="${BRAND}"/><g transform="translate(12 12)" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${paths}</g></svg>`;
const shieldCheck = glyph('<path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-.84c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"/><path d="m9 12 2 2 4-4"/>');
const bookOpen = glyph('<path d="M12 7v14"/><path d="M3 18a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h5a4 4 0 0 1 4 4 4 4 0 0 1 4-4h5a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1h-6a3 3 0 0 0-3 3 3 3 0 0 0-3-3z"/>');

const densities = { mdpi: 1, hdpi: 1.5, xhdpi: 2, xxhdpi: 3, xxxhdpi: 4 };
const jobs = [];
for (const [d, k] of Object.entries(densities)) {
  jobs.push([`mipmap-${d}/ic_launcher.png`, face, 48 * k]); // legacy launchers (< API 26)
  jobs.push([`mipmap-${d}/ic_launcher_foreground.png`, adaptive(faceInner), 108 * k]);
  jobs.push([`mipmap-${d}/ic_launcher_monochrome.png`, monoSvg('0 0 108 108', 'translate(21 19) scale(0.33)'), 108 * k]);
  jobs.push([`mipmap-${d}/ic_shortcut_check.png`, shieldCheck, 48 * k]);
  jobs.push([`mipmap-${d}/ic_shortcut_lessons.png`, bookOpen, 48 * k]);
  jobs.push([`drawable-${d}/ic_notification_icon.png`, monoSvg('0 0 200 200', 'translate(0 -4)'), 24 * k]);
}

for (const [path, svg, size] of jobs) {
  mkdirSync(res + path.split('/')[0], { recursive: true });
  await sharp(Buffer.from(svg), { density: 600 }).resize(Math.round(size), Math.round(size)).png().toFile(res + path);
}
console.log(`wrote ${jobs.length} icons into ${res}`);
