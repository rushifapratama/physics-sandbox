// Tumbleworks entry (Node 22, standard library only): the game is this
// directory's game/ folder, plain static files a desktop browser loads
// offline (game/index.html and its ES modules, no library and no network
// request), and this program hands it in. It copies game/ and screenshots/
// from beside this file to /output and writes /output/dossier.json, the
// summary the judge reads, with the vendored make.fun library.
//
// Serve it locally with `node serve.ts`, then open http://localhost:8080.
// Outside the grader's container, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
// Two extra modes help before submitting:
//   node main.ts --check    verify every required file is in place
//   node main.ts --summary  print a human-readable build report

import { closeSync, cpSync, existsSync, mkdirSync, openSync, readFileSync, readSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';
const args = process.argv.slice(2);

/** Everything the entry must ship, beside this file. */
const REQUIRED = [
  'game/index.html',
  'game/src/main.js',
  'game/src/physics.js',
  'game/src/world.js',
  'game/src/render.js',
  'game/src/input.js',
  'game/src/audio.js',
  'game/src/shots.js',
  'game/src/config.js',
  'game/src/random.js',
  'vendor/makefun-game.ts',
  'LICENSE',
  'README.md',
  '.makefun/owner.json',
  'screenshots/1-start.jpg',
  'screenshots/2-play.jpg',
  'screenshots/3-collapse.jpg',
  'screenshots/4-vehicle.jpg',
];

function missingFiles() {
  return REQUIRED.filter((rel) => !existsSync(join(here, rel)));
}

function treeBytes(dir) {
  let total = 0;
  let files = 0;
  const stack = [dir];
  while (stack.length > 0) {
    const current = stack.pop();
    for (const entry of readdirSync(current, { withFileTypes: true })) {
      const path = join(current, entry.name);
      if (entry.isDirectory()) stack.push(path);
      else if (entry.isFile()) {
        total += statSync(path).size;
        files += 1;
      }
    }
  }
  return { total, files };
}

function shotList() {
  const dir = join(here, 'screenshots');
  if (!existsSync(dir)) return [];
  return readdirSync(dir)
    .filter((name) => !name.startsWith('.'))
    .sort()
    .map((name) => {
      const path = join(dir, name);
      const size = statSync(path).size;
      const head = Buffer.alloc(8);
      const fd = openSync(path, 'r');
      try {
        readSync(fd, head, 0, 8, 0);
      } finally {
        closeSync(fd);
      }
      const kind = head[0] === 0xff && head[1] === 0xd8 ? 'JPEG' : 'PNG';
      return { name, kind, size };
    });
}

if (args.includes('--check')) {
  const missing = missingFiles();
  if (missing.length > 0) {
    for (const rel of missing) console.error(`main.ts --check: missing ${rel}`);
    process.exit(1);
  }
  console.log(`main.ts --check: all ${REQUIRED.length} required files are in place`);
  process.exit(0);
}

if (args.includes('--summary')) {
  const game = treeBytes(join(here, 'game'));
  const shots = shotList();
  console.log('Tumbleworks — a build-and-smash physics sandbox');
  console.log(`game/: ${game.files} files, ${(game.total / 1024).toFixed(1)} KiB`);
  console.log(`screenshots: ${shots.length} images`);
  for (const shot of shots) console.log(`  ${shot.name} (${shot.kind}, ${(shot.size / 1024).toFixed(0)} KiB)`);
  const dossier = existsSync(join(here, 'out', 'dossier.json'))
    ? JSON.parse(readFileSync(join(here, 'out', 'dossier.json'), 'utf8'))
    : null;
  if (dossier) console.log(`dossier: ${dossier.images?.length ?? 0} images, ${(JSON.stringify(dossier).length / 1024).toFixed(0)} KiB of text`);
  process.exit(0);
}

const missing = missingFiles();
if (missing.length > 0) {
  for (const rel of missing) console.error(`main.ts: missing required file ${rel}`);
  process.exit(1);
}

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });

// The scorer's own caps (reference/gate.json): only text_max_bytes shapes the
// bytes; the others refuse an entry the scorer would refuse (more than 4
// screenshots or one over 256 KiB; more than 993 files in game/ or 48 MiB of
// game files, in all, or a path under game/ over 1000 bytes).
const caps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};
try {
  writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  console.error(`main.ts: no dossier.json written: ${err.message}`);
  process.exitCode = 1;
}
