// Cinder Circuit's hand-in program (Node 22, standard library only). The game is the game/ folder
// beside this file: plain static files a desktop Chrome loads with no build step and no network
// request. The program copies game/ and screenshots/ to the grader's /output (MAKEFUN_OUTPUT_DIR
// stands in outside the grader) and writes /output/dossier.json with the vendored make.fun library,
// the summary the judge reads. The caps below are the gate's own, so a local run refuses nothing
// the scorer would accept.
//
// Play it locally with `node serve.ts`, then open http://localhost:8080.
// Hand it in locally with `mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts`.

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  mkdirSync(join(out, 'screenshots'), { recursive: true });
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

try {
  writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
  console.log('cinder circuit: game, screenshots and dossier written to', out);
} catch (error) {
  if (!(error instanceof DossierError)) throw error;
  // The grader keeps a run's output from you, so a local run is where you read the refusal first.
  console.error('main.ts: no dossier.json written:', error.message);
  process.exitCode = 1;
}
