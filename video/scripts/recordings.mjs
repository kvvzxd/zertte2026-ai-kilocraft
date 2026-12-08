// Writes src/data/recordings.json: which demo clips exist in public/demo and their length in frames.
import { readdirSync, writeFileSync, existsSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { join } from 'node:path';

const dir = join(import.meta.dirname, '..', 'public', 'demo');
const out = {};
if (existsSync(dir)) {
  for (const f of readdirSync(dir).filter((x) => x.endsWith('.mp4'))) {
    const probe = execFileSync('npx', ['remotion', 'ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', join(dir, f)], { shell: true }).toString().trim();
    out[f.replace(/\.mp4$/, '')] = { file: `demo/${f}`, frames: Math.floor(parseFloat(probe) * 30) };
  }
}
writeFileSync(join(import.meta.dirname, '..', 'src', 'data', 'recordings.json'), JSON.stringify(out, null, 1));
console.log(out);
