// Skylark Run v4 — Dawn Courier hand-in entry, final.
// Competition: best-flight-game-20261219-1200 ($100, top 50, free).
// Final round closes 2026-12-20 20:00 CST.
//
// Why v4 exists: v3 (Aurora Rescue) scored 349,588 at rank 5,463 —
// better than v2, still far from the top-50 prize line, so per the
// iteration rule the next version must change qualitatively, not
// stack quantity. v4 moves the camera behind the plane at sunrise
// over an alpine valley and turns the loop into a six-village mail
// run: chase the golden beacon, lead the drop sight, ride thermals,
// dodge birds and spires, then land on the dawn strip.
//
// This entry preflights everything the grader and the bounty page
// care about, stages game/ + screenshots/ into the output directory
// (only named subpaths are touched, never the whole output tree),
// and writes a dossier with a hashed manifest. Every path resolves
// from this file's own location via import.meta.url — never
// process.cwd() — because the grader runs with cwd at the root.
import { createHash } from "node:crypto";
import {
  cpSync,
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const SLUG = "best-flight-game-20261219-1200";
const REPO = "w04227518-sudo/flight-game-01";
const here = dirname(fileURLToPath(import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR || join(here, "output");

function need(path: string, label: string): string {
  if (!existsSync(path)) throw new Error(`missing ${label}: ${path}`);
  return path;
}
function sha256(path: string): string {
  return createHash("sha256").update(readFileSync(path)).digest("hex");
}

// --- game page -------------------------------------------------------
const gamePage = need(join(here, "game", "index.html"), "game page");
const html = readFileSync(gamePage, "utf8");
for (const marker of ["<canvas", "<title>", "DAWN COURIER", "requestAnimationFrame"]) {
  if (!html.includes(marker)) throw new Error(`game page lacks marker: ${marker}`);
}
if (html.length < 8000) throw new Error("game page suspiciously small");

// --- README badges: main + rank + reward, all three, linked ---------
const readme = readFileSync(need(join(here, "README.md"), "README"), "utf8");
const badgeNeedles = [
  `https://make.fun/badge/${SLUG}.svg`,
  `https://make.fun/badge/${SLUG}/${REPO}/rank.svg`,
  `https://make.fun/badge/${SLUG}/${REPO}/reward.svg`,
];
for (const needle of badgeNeedles) {
  if (!readme.includes(needle)) throw new Error(`README missing badge: ${needle}`);
}
if (!readme.includes("Dawn Courier")) throw new Error("README is not the v4 text");

// --- owner + licence --------------------------------------------------
const owner = JSON.parse(
  readFileSync(need(join(here, ".makefun", "owner.json"), "owner.json"), "utf8"),
) as { wallet?: string };
if (!owner.wallet || owner.wallet.length < 32) {
  throw new Error("owner.json has no plausible wallet");
}
const licence = readFileSync(need(join(here, "LICENSE"), "LICENSE"), "utf8");
if (!licence.includes("MIT")) throw new Error("LICENSE is not MIT");

// --- screenshots: exactly four, capped size --------------------------
const shots = ["1-start.jpg", "2-play.jpg", "3-land.jpg", "4-final.jpg"];
const onDisk = readdirSync(join(here, "screenshots")).filter((f) => f.endsWith(".jpg"));
if (onDisk.length !== shots.length) {
  throw new Error(`expected ${shots.length} screenshots, found ${onDisk.length}`);
}
for (const name of shots) {
  const path = need(join(here, "screenshots", name), `screenshot ${name}`);
  const bytes = statSync(path).size;
  if (bytes < 5000 || bytes > 256 * 1024) {
    throw new Error(`screenshot ${name} size out of range: ${bytes}`);
  }
}

// --- stage only the named subpaths ------------------------------------
mkdirSync(out, { recursive: true });
for (const sub of ["game", "screenshots"]) {
  rmSync(join(out, sub), { recursive: true, force: true });
  cpSync(join(here, sub), join(out, sub), { recursive: true });
}
rmSync(join(out, "dossier.json"), { force: true });

const manifest = ["game/index.html", ...shots.map((n) => `screenshots/${n}`)].map(
  (rel) => ({ path: rel, bytes: statSync(join(here, rel)).size, sha256: sha256(join(here, rel)) }),
);
const dossier = {
  title: "Skylark Run: Dawn Courier",
  version: 4,
  competition: SLUG,
  entry: "game/index.html",
  controls: "mouse/arrows steer, SPACE drop, SHIFT boost, CTRL brake, P pause, M mute",
  loop: "deliver mail to six dawn villages, ride thermals, dodge birds/spires, land",
  manifest,
  gameHtmlChars: html.length,
};
writeFileSync(join(out, "dossier.json"), JSON.stringify(dossier, null, 2));
console.log(`staged Dawn Courier v4 (${manifest.length} files) -> ${out}`);
for (const row of manifest) console.log(`  ${row.path}  ${row.bytes}B  ${row.sha256.slice(0, 12)}`);
