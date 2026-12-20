// Skylark Run: Aurora Rescue — hand-written staging entry, final v3.
// Competition: best-flight-game-20261219-1200 ($100, top 50, free).
// Deadline: 2026-12-20 20:00 CST. Round 3 closes 14:00 CST.
//
// Score history and why this version exists:
//   v1 Canyon valley rings   265,363  rank 9,441/9,687
//   v2 Canyon Rush rings     256,406  rank 5,319/10,544
// Rank improved, absolute score fell, both far below the top-50
// prize line. Per the iteration rule we do not defend v2 and we do
// not stack more rings on it. v3 is a qualitative change:
//   * First screen: no menu panel over the action. A live aurora
//     archipelago scene, title top-left, mission card bottom-left,
//     one start button, and a small rescue plane low in frame so
//     every objective stays visible above it.
//   * Core loop: canyon ring-threading is gone. You airdrop supply
//     crates onto eight stranded rafts. A golden drop sight shows
//     the predicted splash point — faster and higher means more
//     lead, so speed and altitude are aiming decisions, not stats.
//     Bullseyes build combo, cyan gates refuel, storm cells break
//     hull and combo, and the run ends with a centred, low, slow
//     landing on the rescue strip.
//   * Visual: sunset canyon -> aurora night sea: animated northern
//     lights, moon, layered ridges, island chain with lighthouses,
//     beacon columns on rafts, parachute crates, clean top HUD.
//
// This program is the gatekeeper for the hand-in. Before copying a
// single byte it preflights everything the judge will see:
//   game/index.html   exists, is substantial, has <canvas> + <title>,
//                     is the Aurora Rescue build (not Canyon Rush),
//                     and runs a requestAnimationFrame loop
//   screenshots/      3-4 images, each 8 KiB..256 KiB
//   README.md         carries all three make.fun badge lines
//                     (main + rank.svg + reward.svg, repo-scoped)
//   LICENSE           present
//   .makefun/         owner.json carries a plausible payout wallet
//   vendor/           the vendored dossier builder is present
// Only then does it stage game/ + screenshots/ into the output
// directory, print a manifest with sizes, and write dossier.json via
// the vendored builder. Any failure exits 1 with reasons on stderr,
// so a bad hand-in dies locally instead of inside the grader.
//
// Local check:  MAKEFUN_OUTPUT_DIR=/tmp/skylark-out node main.ts
// (cwd does not matter: paths resolve from this file, not cwd.)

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
const TAG = '[Skylark Run v3 Aurora Rescue]';
const SLUG = 'best-flight-game-20261219-1200';
const REPO = 'flight-game-01';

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
const PAGE_MIN_BYTES = 6000;

interface Preflight {
  ok: boolean;
  notes: string[];
  shots: string[];
  pageBytes: number;
}

function checkGamePage(notes: string[]): number {
  const page = join(entryRoot, 'game', 'index.html');
  if (!existsSync(page)) {
    notes.push('game/index.html is missing');
    return 0;
  }
  const bytes = statSync(page).size;
  if (bytes < PAGE_MIN_BYTES) {
    notes.push(`game/index.html is ${bytes} bytes, too small to be the game`);
  }
  const html = readFileSync(page, 'utf8');
  if (!/<canvas[\s>]/i.test(html)) notes.push('game/index.html has no <canvas> — not the flight game');
  if (!/<title>[^<]+<\/title>/i.test(html)) notes.push('game/index.html has no <title>');
  if (!/Aurora Rescue/.test(html)) notes.push('game/index.html is not the v3 Aurora Rescue build');
  if (/Canyon Rush/.test(html)) notes.push('game/index.html still carries the v2 Canyon Rush build');
  if (!/requestAnimationFrame/.test(html)) notes.push('game/index.html has no animation loop');
  if (!/DROP SIGHT/.test(html)) notes.push('game/index.html has no drop-sight core loop');
  return bytes;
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
    if (bytes > SHOT_MAX_BYTES) {
      notes.push(`screenshots/${name}: ${bytes} bytes exceeds the 256 KiB cap`);
    }
    if (bytes < SHOT_MIN_BYTES) {
      notes.push(`screenshots/${name}: ${bytes} bytes, suspiciously small — blank render?`);
    }
  }
  return images;
}

function checkReadmeBadges(notes: string[]): void {
  const readme = join(entryRoot, 'README.md');
  if (!existsSync(readme)) {
    notes.push('README.md is missing');
    return;
  }
  const text = readFileSync(readme, 'utf8');
  const required = [
    `https://make.fun/badge/${SLUG}.svg`,
    `https://make.fun/badge/${SLUG}/w04227518-sudo/${REPO}/rank.svg`,
    `https://make.fun/badge/${SLUG}/w04227518-sudo/${REPO}/reward.svg`,
  ];
  for (const url of required) {
    if (!text.includes(url)) notes.push(`README.md is missing badge ${url}`);
  }
}

function checkOwner(notes: string[]): void {
  const ownerPath = join(entryRoot, '.makefun', 'owner.json');
  if (!existsSync(ownerPath)) {
    notes.push('.makefun/owner.json is missing');
    return;
  }
  try {
    const owner = JSON.parse(readFileSync(ownerPath, 'utf8')) as { wallet?: unknown };
    if (typeof owner.wallet !== 'string' || owner.wallet.length < 32) {
      notes.push('.makefun/owner.json has no plausible wallet');
    }
  } catch {
    notes.push('.makefun/owner.json is not valid JSON');
  }
}

function preflight(): Preflight {
  const notes: string[] = [];
  const pageBytes = checkGamePage(notes);
  const shots = checkScreenshots(notes);
  checkReadmeBadges(notes);
  checkOwner(notes);
  if (!existsSync(join(entryRoot, 'vendor', 'makefun-game.ts'))) {
    notes.push('vendor/makefun-game.ts is missing');
  }
  if (!existsSync(join(entryRoot, 'LICENSE'))) notes.push('LICENSE is missing');
  return { ok: notes.length === 0, notes, shots, pageBytes };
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
    for (const note of check.notes) console.error(`${TAG} cannot hand in: ${note}`);
    return 1;
  }
  console.log(
    `${TAG} preflight ok: game/index.html ${check.pageBytes} bytes, ` +
      `${check.shots.length} screenshots (${check.shots.join(', ')})`,
  );
  const manifest = stage();
  for (const line of manifest) console.log(`${TAG} staged ${line}`);
  try {
    const dossier = buildDossier(outputDir, dossierCaps);
    writeFileSync(join(outputDir, 'dossier.json'), dossier);
    console.log(`${TAG} dossier.json written (${dossier.length} chars) to ${outputDir}`);
    return 0;
  } catch (err) {
    if (err instanceof DossierError) {
      console.error(`${TAG} dossier refused: ${err.message}`);
      return 1;
    }
    throw err;
  }
}

process.exitCode = handIn();
