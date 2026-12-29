// `lab camerawall`: over the shoulder by a battleground's outer wall (the crypt's walls and gates, the thicket's
// bushes, rocks and leaves), the camera stays on his side of it and shows him, as it does by the village's buildings
// (`villageCameraWall.ts`, whose spots this reads). From play, in the crypt at wave 50: the camera stood outside the
// wall, its back seen from beyond and him behind it; the boom kept off the village's walls alone ("lets not dissolve
// for outer walls in both biomes, makes no sense... lets move closer to player"). `canary` lets the boom stand behind
// the wall, as it did.
import type { Lab, Pictured, Report } from './lab';
import { G } from '../../../src/state';
import { boomStandsBehind, faceCamera } from '../../../src/core/renderer';
import type { BiomeId } from '../../../src/data/biomes';
import { noSpotsRead, readSpot, wallAlong, type Read } from './villageCameraWall';

/** What `lab camerawall` takes. */
export interface FightCameraOptions {
  biomes: BiomeId[];
  /** the angles round the ring he's walked out along */
  angles: number;
  canary: boolean;
}

/** how far out from the middle he's walked from (m): off the dais, on the arena's own floor */
const FROM_OUT = 10;
/** which way he's turned at the wall, from facing back in: his back to it, then along it */
const TURNS = [{ name: 'backed', by: 0 }, { name: 'along', by: Math.PI / 2 }];

/** Positive when a gap in the drawn wall let the camera out beyond the arena floor. */
function pastRim(): number {
  const { x, z } = G.camera.position;
  return Math.hypot(x, z) - G.arena.wall.rimAt(x, z);
}

/** The camera read by the wall in the biome shown, at `angles` ways round its ring. */
async function readRing(lab: Lab, biome: BiomeId, angles: number, pictures: boolean): Promise<Read> {
  const read = noSpotsRead();
  for (let way = 0; way < angles; way++) {
    // (half a step round: the gates stand at the quarters, an opening the way out passes through)
    const angle = ((way + 0.5) / angles) * Math.PI * 2;
    const from = { x: Math.sin(angle) * FROM_OUT, z: Math.cos(angle) * FROM_OUT };
    const at = wallAlong(from, angle, true);
    if (!at) continue;
    for (const turn of TURNS) {
      const label = `${biome}, way ${way}, ${turn.name}`;
      const behind = read.behind;
      await readSpot(lab, read, at, angle + Math.PI + turn.by, label, pictures, undefined, true);
      if (read.behind === behind && pastRim() > 0) {
        read.behind++;
        read.behindAt.push(`${label}, outside the rim`);
      }
    }
  }
  return read;
}

/** Back up through each spawn lane. A portal bounds the floor even when the wall cast sees through it. */
async function backToGates(lab: Lab, biome: BiomeId, moments: Pictured[], canary: boolean) {
  const { player, arena } = G;
  if (arena.portals.length !== 4) throw new Error(`lab: ${biome}: missing spawn gates`);
  let outside = 0;
  let worst = -Infinity;
  for (const [index, gate] of arena.portals.entries()) {
    const facing = Math.atan2(gate.dir.x, gate.dir.z);
    player.place(gate.pos, facing);
    faceCamera(facing);
    let excess = -Infinity;
    await lab.step(75, () => ({ keys: ['s'] }), () => {
      excess = Math.max(excess, pastRim());
    });
    const { x, z } = player.pos;
    const gap = arena.wall.rimAt(x, z) - Math.hypot(x, z) - player.radius;
    if (Math.abs(gap) > 0.1) throw new Error(`lab: ${biome} gate ${index}: stopped ${gap.toFixed(2)} m short`);
    if (excess > 0) outside++;
    worst = Math.max(worst, excess);
    if (!canary && index === 0) moments.push(await lab.screenNow(`${biome} backed into portal`));
  }
  const distance = `${Math.abs(worst).toFixed(2)} m ${worst > 0 ? 'outside' : 'inside'}`;
  return { outside, line: `${biome}: camera outside at ${outside} of 4 gates, outermost position ${distance}` };
}

/** A cold boot has only built the first run's biome. Let the next one's build advance on the lab clock. */
async function switchBiome(lab: Lab, biome: BiomeId): Promise<void> {
  if (G.arena.biome === biome) return;
  if (G.mode === 'run' && !G.arena.biomeBuilt(biome)) {
    let done = false;
    const build = G.arena.buildBiome(biome);
    const settled = () => { done = true; };
    build.then(settled, settled);
    const started = window.__labClock.realNow();
    while (!done) {
      if (window.__labClock.realNow() - started > 15000) throw new Error(`lab: camerawall: waiting for ${biome}`);
      await lab.step(1);
      await window.__labClock.realFrame();
    }
    await build;
  }
  G.arena.setBiome(biome);
}

/** The line a biome's spots read. */
function lineOf(biome: BiomeId, read: Read, behind: number): string {
  const { spots, cutting, headOut, headHidden, unsteady } = read;
  const steady = unsteady.length ? ` (${unsteady.slice(0, 4).join(', ')})` : '';
  const where = read.behindAt.length ? ` (behind it: ${read.behindAt.slice(0, 4).join('; ')})` : '';
  return `${biome}: by the wall at ${spots} spots, over the shoulder: the camera behind it ${behind}, `
    + `its near plane through him ${cutting}, his crown out of the frame ${headOut}, his head hidden ${headHidden}, `
    + `never settling ${unsteady.length}${steady}${where}`;
}

/** `lab camerawall`: the camera kept on his side of each battleground's outer wall. */
export async function fightCameraWall(lab: Lab, options: FightCameraOptions): Promise<Report> {
  const was = G.arena.biome;
  const lines: string[] = [];
  const problems: string[] = [];
  const moments: Report['moments'] = [];
  let caught = 0;
  try {
    for (const biome of options.biomes) {
      await switchBiome(lab, biome);
      await lab.setup({ view: 'third' });
      if (G.arena.place !== biome) throw new Error(`lab: camerawall: expected ${biome}, got ${G.arena.place}`);
      boomStandsBehind(options.canary);
      const read = await readRing(lab, biome, options.angles, !options.canary);
      const gates = await backToGates(lab, biome, moments, options.canary);
      lines.push(gates.line);
      if (options.canary ? gates.outside === 0 : gates.outside > 0) problems.push(gates.line);
      boomStandsBehind(false);
      if (read.spots < options.angles) {
        throw new Error(`lab: camerawall: ${biome}: only ${read.spots} spots by its wall`);
      }
      const line = lineOf(biome, read, read.behind);
      lines.push(line);
      moments.push(...read.moments);
      if (options.canary) {
        if (read.behind > 0) caught++;
        continue;
      }
      if (read.behind || read.cutting || read.headOut || read.headHidden || read.unsteady.length) problems.push(line);
    }
  } finally {
    boomStandsBehind(false);
    await switchBiome(lab, was);
  }
  if (options.canary) {
    const all = caught === options.biomes.length;
    lines.push(`canary, the boom standing behind the wall: caught in ${caught} of ${options.biomes.length} biomes`);
    if (!all) problems.push('canary: the camera behind the wall went unseen');
  }
  return { text: lines.join('\n'), problems, moments };
}
