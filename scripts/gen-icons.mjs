// Renders PWA/Android icons from SVG. Run: node scripts/gen-icons.mjs
import sharp from 'sharp';
import { mkdirSync, readFileSync } from 'node:fs';

const out = new URL('../apps/web/public/icons/', import.meta.url);
mkdirSync(out, { recursive: true });
const face = readFileSync(new URL('favicon.svg', out), 'utf8');

// Maskable: keep the face inside the 80 % safe circle.
const maskable = face.replace('<g transform="translate(0 6)">', '<g transform="translate(20 26) scale(0.8)">').replace('rx="44"', 'rx="0"');

// N3: notification badge must be a white silhouette on transparency, or Android draws a grey square.
const badge = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200"><defs><mask id="m"><rect width="200" height="200" fill="#fff"/><g fill="none" stroke="#000" stroke-width="12" stroke-linecap="round"><path d="M62 106 q12 -14 24 0"/><path d="M114 106 q12 -14 24 0"/></g><path d="M88 128 q12 -8 24 0 q-3 10 -12 12 q-9 -2 -12 -12 Z" fill="#000"/></mask></defs><g fill="#fff" mask="url(#m)"><circle cx="50" cy="62" r="24"/><circle cx="150" cy="62" r="24"/><ellipse cx="100" cy="110" rx="74" ry="64"/></g></svg>`;

const jobs = [
  ['icon-192.png', face, 192],
  ['icon-512.png', face, 512],
  ['maskable-512.png', maskable, 512],
  ['badge-96.png', badge, 96],
];
for (const [name, svg, size] of jobs) {
  await sharp(Buffer.from(svg), { density: 384 }).resize(size, size).png().toFile(new URL(name, out).pathname.replace(/^\/([A-Za-z]:)/, '$1'));
  console.log('wrote', name);
}
