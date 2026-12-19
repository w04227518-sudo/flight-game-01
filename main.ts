// Skylark Run — entry program, hand-written for best-flight-game-20261219-1200.
//
// What the judge receives, in order:
//   1. game/        the playable static flight game (index.html, canvas
//                   chase view, ring course, runway landing, full HUD)
//   2. screenshots/ four real renders: menu, mid-course, rings-clear,
//                   final approach — aircraft in frame, instruments lit
//   3. dossier.json the vendored make.fun summary of both, under caps
//
// This file only validates and stages those pieces. It refuses early with
// a readable reason when a screenshot is missing or oversized, so a bad
// hand-in fails here instead of inside the grader. Run locally with:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const entryRoot = fileURLToPath(new URL('.', import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// Caps mirrored from the scorer for this bounty.
const dossierCaps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

interface Check { ok: boolean; notes: string[] }

function inspectEntry(): Check {
  const notes: string[] = [];
  const indexPage = join(entryRoot, 'game', 'index.html');
  if (!existsSync(indexPage)) notes.push('game/index.html is missing');
  else if (statSync(indexPage).size < 2000) notes.push('game/index.html looks like a stub');

  const shotsDir = join(entryRoot, 'screenshots');
  if (!existsSync(shotsDir)) {
    notes.push('screenshots/ directory is missing');
  } else {
    const images = readdirSync(shotsDir)
      .filter((name) => /\.(png|jpe?g)$/i.test(name))
      .sort();
    if (images.length < 3) notes.push(`screenshots/: ${images.length} images, need at least 3`);
    if (images.length > 4) notes.push(`screenshots/: ${images.length} images, at most 4`);
    for (const name of images) {
      const bytes = statSync(join(shotsDir, name)).size;
      if (bytes > 262144) notes.push(`screenshots/${name}: ${bytes} bytes exceeds 256 KiB`);
      if (bytes < 8000) notes.push(`screenshots/${name}: suspiciously small (${bytes} bytes)`);
    }
  }
  if (!existsSync(join(entryRoot, 'vendor', 'makefun-game.ts'))) {
    notes.push('vendor/makefun-game.ts is missing');
  }
  return { ok: notes.length === 0, notes };
}

function stageEntry(): void {
  mkdirSync(outputDir, { recursive: true });
  cpSync(join(entryRoot, 'game'), join(outputDir, 'game'), { recursive: true });
  mkdirSync(join(outputDir, 'screenshots'), { recursive: true });
  cpSync(join(entryRoot, 'screenshots'), join(outputDir, 'screenshots'), { recursive: true });
}

function handIn(): number {
  const check = inspectEntry();
  if (!check.ok) {
    for (const note of check.notes) console.error(`[Skylark Run] cannot hand in: ${note}`);
    return 1;
  }
  stageEntry();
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
