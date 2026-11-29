// Tumbleworks — entrypoint. Hands the game in: copies game/ and
// screenshots/ to the output directory and writes dossier.json with
// buildDossier from vendor/makefun-game.ts.
//
//   node main.ts                 hand the entry in (output: $MAKEFUN_OUTPUT_DIR or /output)
//   node main.ts --check         verify every required file is in place
//   node main.ts --summary       print a build report
import { cp, mkdir, readdir, readFile, stat, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

// JPEG files start FF D8 FF; PNG files start 89 50 4E 47. A screenshot
// that does not open with one of those headers is not an image.
const IMAGE_MAGIC: [number[], string][] = [
  [[0xff, 0xd8, 0xff], 'JPEG'],
  [[0x89, 0x50, 0x4e, 0x47], 'PNG']
];

async function imageKind(path: string): Promise<string | null> {
  try {
    const head = await readFile(path);
    const bytes = [...head.subarray(0, 4)];
    for (const [magic, name] of IMAGE_MAGIC) {
      if (magic.every((b, i) => bytes[i] === b)) return name;
    }
    return null;
  } catch {
    return null;
  }
}

const ROOT = dirname(fileURLToPath(import.meta.url));

// Every file the entry must hold. Screenshots are checked by name.
const REQUIRED = [
  'main.ts',
  'serve.ts',
  'README.md',
  'LICENSE',
  'shots.json',
  '.makefun/owner.json',
  'vendor/makefun-game.ts',
  'game/index.html',
  'game/src/config.js',
  'game/src/random.js',
  'game/src/physics.js',
  'game/src/world.js',
  'game/src/render.js',
  'game/src/audio.js',
  'game/src/input.js',
  'game/src/main.js',
  'screenshots/1-start.jpg',
  'screenshots/2-play.jpg',
  'screenshots/3-collapse.jpg',
  'screenshots/4-vehicle.jpg'
];

async function exists(path: string): Promise<boolean> {
  try {
    await stat(path);
    return true;
  } catch {
    return false;
  }
}

async function walk(dir: string): Promise<string[]> {
  const out: string[] = [];
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) out.push(...(await walk(full)));
    else out.push(full);
  }
  return out;
}

async function check(): Promise<number> {
  let missing = 0;
  for (const rel of REQUIRED) {
    const path = join(ROOT, rel);
    let ok = await exists(path);
    // Screenshots must also be real images, not a renamed text file.
    if (ok && rel.startsWith('screenshots/')) {
      const kind = await imageKind(path);
      if (!kind) {
        console.log(`BAD  ${rel} (not a JPEG/PNG image)`);
        missing += 1;
        continue;
      }
      console.log(`ok   ${rel} (${kind})`);
      continue;
    }
    console.log((ok ? 'ok   ' : 'MISS ') + rel);
    if (!ok) missing += 1;
  }
  if (missing === 0) {
    console.log(`check: all ${REQUIRED.length} required files in place`);
    return 0;
  }
  console.error(`check: ${missing} required file(s) missing`);
  return 1;
}

async function summary(): Promise<number> {
  const gameFiles = await walk(join(ROOT, 'game'));
  let gameBytes = 0;
  for (const f of gameFiles) gameBytes += (await stat(f)).size;
  console.log(`game: ${gameFiles.length} files, ${gameBytes} bytes`);
  const shots = (await readdir(join(ROOT, 'screenshots'))).sort();
  for (const name of shots) {
    const size = (await stat(join(ROOT, 'screenshots', name))).size;
    console.log(`screenshot: ${name} ${size} bytes`);
  }
  console.log(`required files: ${REQUIRED.length}`);
  // If a previous hand-in wrote a dossier, report its size too.
  const dossierPath = join(ROOT, 'dossier.json');
  if (await exists(dossierPath)) {
    const size = (await stat(dossierPath)).size;
    console.log(`dossier: ${size} bytes`);
  }
  return 0;
}

async function handIn(): Promise<number> {
  const outDir = process.env.MAKEFUN_OUTPUT_DIR || '/output';
  await mkdir(outDir, { recursive: true });
  await cp(join(ROOT, 'game'), join(outDir, 'game'), { recursive: true });
  await cp(join(ROOT, 'screenshots'), join(outDir, 'screenshots'), { recursive: true });
  const dossier = await buildDossier(ROOT, { text_max_bytes: 163840 });
  await writeFile(join(outDir, 'dossier.json'), dossier);
  const size = (await stat(join(outDir, 'dossier.json'))).size;
  console.log(`handed in: game/ + screenshots/ copied to ${outDir}, dossier.json ${size} bytes`);
  return 0;
}

const args = new Set(process.argv.slice(2));
const code = args.has('--check')
  ? await check()
  : args.has('--summary')
    ? await summary()
    : await handIn();
process.exit(code);
