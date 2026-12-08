// Copies the release APK next to the landing page: apps/web/public/download/SaqBol.apk + apk.json.
// The landing reads apk.json for the version and size; Caddy serves both from the image (rebuild caddy after this).
//
//   cd apps/android && ./gradlew assembleRelease
//   node scripts/publish-apk.mjs            # or: node scripts/publish-apk.mjs path/to/app.apk
import { createHash } from 'node:crypto';
import { copyFileSync, existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const outDir = join(root, 'apps/android/app/build/outputs/apk/release');
const src = resolve(process.argv[2] ?? join(outDir, 'app-release.apk'));
if (!existsSync(src)) {
  console.error(`APK not found: ${src}\nBuild it first: cd apps/android && ./gradlew assembleRelease`);
  process.exit(1);
}

let version = null;
try {
  const meta = JSON.parse(readFileSync(join(dirname(src), 'output-metadata.json'), 'utf8'));
  version = meta.elements?.[0]?.versionName ?? null;
} catch {
  /* an APK passed by path may have no metadata next to it */
}
if (!version) {
  const gradle = readFileSync(join(root, 'apps/android/app/build.gradle'), 'utf8');
  version = gradle.match(/versionName\s+'([^']+)'/)?.[1] ?? null;
}

const dest = join(root, 'apps/web/public/download');
mkdirSync(dest, { recursive: true });
copyFileSync(src, join(dest, 'SaqBol.apk'));
const bytes = statSync(src).size;
const sha256 = createHash('sha256').update(readFileSync(src)).digest('hex');
const info = { version, bytes, sha256, minAndroid: '7.0', published: new Date().toISOString().slice(0, 10) };
writeFileSync(join(dest, 'apk.json'), JSON.stringify(info, null, 2) + '\n');
console.log(`SaqBol ${version}: ${(bytes / 1048576).toFixed(1)} MB → apps/web/public/download/SaqBol.apk`);
