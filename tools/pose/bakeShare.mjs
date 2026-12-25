// A process of `npm run pose -- --bake`: motions baked for the game, and each played back by the game's own player
// against the studio's (bakeCheck.ts), in Node with no browser.
import { readFileSync, writeFileSync } from 'node:fs';
import { basename, join } from 'node:path';
import { gameHost, ROOT } from '../lab/headless/host.mjs';
import { engineCalls } from '../lab/headless/hero.mjs';
import { paintNothing } from '../lab/headless/unpainted.mjs';
import { readMotion, sumOf } from './like.mjs';

const { files, check, others, told } = JSON.parse(process.argv[2]);
const BAKED = join(ROOT, 'src/data/sitMotions');

const host = await gameHost({ width: 1280, height: 720 });
await engineCalls(host.load);
await paintNothing(host.load);
const { setRelief } = await host.load('/src/world/ground.ts');
setRelief({ half: 1, cell: 1, n: 3, heights: new Float32Array(9), dais: false });
const { bake } = await host.load('/tools/pose/bake.ts');
const { checkBaked } = await host.load('/tools/pose/bakeCheck.ts');
for (const file of files) {
  const name = basename(file, '.json');
  const motion = readMotion(file);
  const began = performance.now();
  const kept = join(BAKED, `${name}.json`);
  const { baked: made, drawn } = await bake(motion, name, sumOf(motion));
  const baked = check ? JSON.parse(readFileSync(kept, 'utf8')) : made;
  const text = JSON.stringify(baked);
  if (!check) writeFileSync(kept, `${text}\n`);
  const lines = await checkBaked(motion, JSON.parse(text), drawn, others, told);
  if (baked.sum !== sumOf(motion)) lines.push('LOOK: the motion has changed since it was baked');
  const seconds = ((performance.now() - began) / 1000).toFixed(1);
  process.send({ name, lines: [`${name}: ${(text.length / 1024).toFixed(0)} KB in ${seconds} s`, ...lines] });
}
process.exit(0);
