// `lab castlebirds`: the hero walked up to each of Highwarden's ravens, on the ground and then along the walls' walk.
// From play: "bird stopped reacting to player approaching them" (they were told where he'd been put aside for the
// folk of the other floor, a kilometre off, and he walked through them). Each must be off before he's upon it. `canary`
// tells them so again: he must be read as walking onto one.
import { G } from '../../../src/state';
import { walkAt } from '../../../src/data/castlePlan';
import { goTo } from '../../../src/game/village';
import { groundHeight, setAloft } from '../../../src/world/ground';
import { reaches } from '../../../src/world/walkPath';
import { RAVENS_CANARY } from '../../../src/world/castle/birds';
import type { Node } from './sceneApi.ts';
import type { Fixture, Lab, Report } from './lab';
import { toLobby } from './hallMoves';
import { goInto, placeAt } from './roomsEntered';
import { unposed } from './unposed';

/** What `lab castlebirds` takes. */
export interface CastleBirdsOptions { canary: boolean; fixture: Fixture }

type Spot = readonly [number, number];

/** the cells his way there is looked for in (m) */
const CELL = 0.25;
/** how far off a raven he sets out from (m), the longest he walks (s), and the nearest one may let him come (m) */
const SETS_OUT = 5;
const WALKS = 4;
const NEAREST = 1.1;
/** how far over its ground a raven is flying (m) */
const FLYING = 0.5;
/** how near one on the wall he comes along the walk (m), and how soon it must be off (s) */
const COMES_BY = 1.6;
const OFF_WITHIN = 1;
/** the longest a flight takes (s) */
const LANDED = 9;

/** The ward's ravens, as they're drawn. */
function ravensOf(): Node[] {
  const ravens: Node[] = [];
  G.scene.traverse((node) => {
    if (node.name === 'raven') ravens.push(node);
  });
  if (!ravens.length) throw new Error('lab: castlebirds: no raven in the ward');
  return ravens;
}

/** How far `raven` is from him over the ground (m). */
const apart = (raven: Node): number =>
  Math.hypot(raven.position.x - G.player.pos.x, raven.position.z - G.player.pos.z);

/** Open ground `SETS_OUT` off a raven with a straight way to it. */
function setOutFrom({ x, z }: { x: number; z: number }): Spot | null {
  for (let k = 0; k < 16; k++) {
    const way = (k * Math.PI) / 8;
    const at: Spot = [x + Math.sin(way) * SETS_OUT, z + Math.cos(way) * SETS_OUT];
    if (reaches(at[0], at[1], x, z, G.player.radius, CELL) && groundHeight(at[0], at[1]) < 2) return at;
  }
  return null;
}

/** He walks at `raven` on the ground: how near he had come as it flew (m), or the nearest he came to it sat there. */
async function walkedAt(lab: Lab, raven: Node): Promise<{ near: number; flew: boolean } | null> {
  const from = setOutFrom(raven.position);
  if (!from) return null;
  setAloft(false);
  placeAt(from, Math.atan2(raven.position.x - from[0], raven.position.z - from[1]));
  const ground = raven.position.y;
  let near = Infinity;
  for (let frame = 0; frame < WALKS * 60; frame++) {
    if (frame % 10 === 0) goTo(raven.position.x, raven.position.z, groundHeight(raven.position.x, raven.position.z));
    await lab.step(1);
    near = Math.min(near, apart(raven));
    if (raven.position.y > ground + FLYING) return { near, flew: true };
  }
  return { near, flew: false };
}

/** A spot of the walls' walk `COMES_BY` off a raven on the wall; null where there's none. */
function walkBy({ x, z }: { x: number; z: number }): Spot | null {
  for (let k = 0; k < 24; k++) {
    const way = (k * Math.PI) / 12;
    const at: Spot = [x + Math.sin(way) * COMES_BY, z + Math.cos(way) * COMES_BY];
    if (walkAt(at[0], at[1]) !== null && reaches(at[0], at[1], at[0], at[1], G.player.radius, CELL)) return at;
  }
  return null;
}

/** He comes by `raven` on the wall, along its walk: whether it's off within `OFF_WITHIN`; null where he can't stand
 * by it. */
async function cameBy(lab: Lab, raven: Node): Promise<boolean | null> {
  setAloft(true);
  const at = walkBy(raven.position);
  if (!at) return null;
  const [x, z] = [raven.position.x, raven.position.z];
  placeAt(at, Math.atan2(x - at[0], z - at[1]));
  for (let frame = 0; frame < OFF_WITHIN * 60; frame++) {
    await lab.step(1);
    if (Math.hypot(raven.position.x - x, raven.position.z - z) > 0.3) return true;
  }
  return false;
}

/** `lab castlebirds`: each raven walked up to on the ground, and come by on the wall. */
export async function castleBirds(lab: Lab, { canary, fixture }: CastleBirdsOptions): Promise<Report> {
  await lab.setup(fixture);
  await toLobby(lab);
  await goInto(lab, 'castle');
  const lines: string[] = [];
  const problems: string[] = [];
  let [walked, passed] = [0, 0];
  RAVENS_CANARY.blind = canary;
  try {
    await unposed(async () => {
      for (const [k, raven] of ravensOf().entries()) {
        const name = `raven ${k + 1}`;
        const met = await walkedAt(lab, raven);
        if (!met) {
          lines.push(`${name}: no open way to it`);
          continue;
        }
        walked++;
        lines.push(`${name}: ${met.flew ? 'flew' : 'sat on'}, ${met.near.toFixed(2)} m from him`);
        if (!met.flew || met.near < NEAREST) {
          problems.push(`${name}: he came within ${met.near.toFixed(2)} m of it${met.flew ? ''
            : ', and it never flew'}`);
        }
        if (!met.flew) continue;
        await lab.step(LANDED * 60);
        const off = await cameBy(lab, raven);
        if (off === null) continue;
        passed++;
        lines.push(`${name}, on the wall: ${off ? 'off as he came by' : 'sat on as he came by'}`);
        if (!off) problems.push(`${name}: it sat on the wall with him ${COMES_BY} m from it`);
      }
    });
  } finally {
    RAVENS_CANARY.blind = false;
    setAloft(false);
  }
  if (!walked) problems.push('castlebirds: no raven could be walked up to');
  if (canary) {
    const caught = problems.length > 0;
    lines.push(`canary, the ravens blind to him: ${caught ? 'caught' : 'NOT caught'}`);
    return { text: lines.join('\n'), problems: caught ? [] : ['castlebirds: ravens blind to him went unseen'],
      moments: [] };
  }
  if (walked && !passed) problems.push('castlebirds: none on the wall could be come by');
  return { text: lines.join('\n'), problems, moments: [] };
}
