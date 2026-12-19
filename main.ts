// Skylark Run — hand-written staging entry, best-flight-game-20261219-1200.
//
// What gets handed to the judge, in order:
//   game/         the playable flight game: one self-contained
//                 index.html, canvas chase view, ring course through
//                 the valley, runway landing, live HUD instruments
//   screenshots/  four real renders — start menu, mid-course rings,
//                 landing approach, final score — plane in frame
//   dossier.json  the vendored make.fun summary of the two above
//
// This program is the gatekeeper. It preflights every piece before
// copying a single byte: the page must look like the real game (not a
// stub), the shots must be 3-4 images inside the size caps, and the
// vendored dossier builder must be present. Only then does it stage
// game/ and screenshots/ into the output directory, print a manifest
// of what was staged, and write dossier.json. Any failure exits 1
// with the reason on stderr, so a bad hand-in dies here, locally,
// instead of silently inside the grader.
//
// Local check:  MAKEFUN_OUTPUT_DIR=/tmp/skylark-out node main.ts

import {
  cpSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const entryRoot = fileURLToPath(new URL('.', import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// Caps mirrored from this bounty's scorer; keep in sync with the kit.
const dossierCaps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

const SHOT_MIN_BYTES = 8000;
const SHOT_MAX_BYTES = 262144;
const PAGE_MIN_BYTES = 2000;

interface Preflight {
  ok: boolean;
  notes: string[];
  shots: string[];
}

function checkGamePage(notes: string[]): void {
  const page = join(entryRoot, 'game', 'index.html');
  if (!existsSync(page)) {
    notes.push('game/index.html is missing');
    return;
  }
  const bytes = statSync(page).size;
  if (bytes < PAGE_MIN_BYTES) {
    notes.push(`game/index.html is ${bytes} bytes, too small to be the game`);
    return;
  }
  const html = readFileSync(page, 'utf8');
  if (!/<canvas[\s>]/i.test(html)) notes.push('game/index.html has no <canvas> — not the flight game');
  if (!/<title>[^<]+<\/title>/i.test(html)) notes.push('game/index.html has no <title>');
}

function checkScreenshots(notes: string[]): string[] {
  const dir = join(entryRoot, 'screenshots');
  if (!existsSync(dir)) {
    notes.push('screenshots/ directory is missing');
    return [];
  }
  const images = readdirSync(dir)
    .filter((name) => /\.(png|jpe?g)$/i.test(name))
    .sort();
  if (images.length < 3) notes.push(`screenshots/: only ${images.length} images, need at least 3`);
  if (images.length > 4) notes.push(`screenshots/: ${images.length} images, at most 4 allowed`);
  for (const name of images) {
    const bytes = statSync(join(dir, name)).size;
    if (bytes > SHOT_MAX_BYTES) notes.push(`screenshots/${name}: ${bytes} bytes exceeds the 256 KiB cap`);
    if (bytes < SHOT_MIN_BYTES) notes.push(`screenshots/${name}: ${bytes} bytes, suspiciously small`);
  }
  return images;
}

function preflight(): Preflight {
  const notes: string[] = [];
  checkGamePage(notes);
  const shots = checkScreenshots(notes);
  if (!existsSync(join(entryRoot, 'vendor', 'makefun-game.ts'))) {
    notes.push('vendor/makefun-game.ts is missing');
  }
  return { ok: notes.length === 0, notes, shots };
}

function stage(): string[] {
  mkdirSync(outputDir, { recursive: true });
  cpSync(join(entryRoot, 'game'), join(outputDir, 'game'), { recursive: true });
  mkdirSync(join(outputDir, 'screenshots'), { recursive: true });
  cpSync(join(entryRoot, 'screenshots'), join(outputDir, 'screenshots'), { recursive: true });

  const manifest: string[] = [];
  const walk = (dir: string, prefix: string): void => {
    for (const name of readdirSync(dir).sort()) {
      const full = join(dir, name);
      if (statSync(full).isDirectory()) walk(full, `${prefix}${name}/`);
      else manifest.push(`${prefix}${name} (${statSync(full).size} bytes)`);
    }
  };
  walk(join(outputDir, 'game'), 'game/');
  walk(join(outputDir, 'screenshots'), 'screenshots/');
  return manifest;
}

function handIn(): number {
  const check = preflight();
  if (!check.ok) {
    for (const note of check.notes) console.error(`[Skylark Run] cannot hand in: ${note}`);
    return 1;
  }
  const manifest = stage();
  for (const line of manifest) console.log(`[Skylark Run] staged ${line}`);
  try {
    const dossier = buildDossier(outputDir, dossierCaps);
    writeFileSync(join(outputDir, 'dossier.json'), dossier);
    console.log(`[Skylark Run] dossier.json written (${dossier.length} chars) to ${outputDir}`);
    return 0;
  } catch (err) {
    if (err instanceof DossierError) {
      console.error(`[Skylark Run] dossier refused: ${err.message}`);
      return 1;
    }
    throw err;
  }
}

process.exitCode = handIn();
