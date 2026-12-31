// `lab attic`: the Hall of Heroes' ladder climbed into its attic and back down, as a player does it (E at its foot, E
// at the hatch), in each view, read frame by frame:
// - how far each hand and foot that holds a rung is off it (`HOLD_OFF`, `FOOT_OFF`);
// - how far his body moves in a frame against the ladder (`JUMP`), the frame the attic takes the hall's place among
//   them, and that he never stands still on the way (`STILL`: a room not ready in time);
// - that he ends on the boards past the hatch, and back on the hall's, let go and standing.
// Its canary lifts one hand off its rung and puts the attic's ladder out of line with the hall's: both must be caught.
import { G } from '../../../src/state';
import { HALL_LADDER } from '../../../src/data/ladders';
import { CLIMB, holdsOf } from '../../../src/entities/climbPose';
import { ATTIC } from '../../../src/game/atticQuest';
import { odoOut } from '../../../src/game/odoLead';
import { atticLadder, climbing } from '../../../src/game/ladderClimb';
import { fistAxisLocal } from '../../../src/entities/models/hands';
import { HALL, TERRACE } from '../../../src/data/village';
import { ATTIC_FLOOR, HALL_FLOOR } from '../../../src/data/ladders';
import { viewMode, type ViewMode } from '../../../src/core/renderer';
import { HOLD_TO_USE, objectNear, villageObject } from '../../../src/game/village';
import { lookingAt, viewAs } from './houses';
import type { Lab, Pictured, Report } from './lab';
import { atticLead } from './atticLead';
import { atticBroken } from './atticBroken';
import { atticSearch } from './atticSearch';
import { inTheWay } from './inTheWay';
import { Vec3, type Node } from './sceneApi.ts';
import { touchMode } from './uiTouch';
import { toVillage } from './village';

/** What `lab attic` is asked. */
export interface AtticOptions {
  parts: ('climb' | 'lead' | 'search' | 'broken')[];
  views: ViewMode[];
  every: number;
  canary: boolean;
  /** each part filmed, with its sound (`atticFilm.ts`) */
  film: boolean;
  /** played with the touch controls out, as on a phone (with `--screen`, a phone's) */
  touch: boolean;
}

/** the farthest a holding hand's fist and a standing foot's ankle may be off their rung (m) */
const HOLD_OFF = 0.03, FOOT_OFF = 0.05;
/** the farthest his chest may move against the ladder in a frame (m), and the longest he may hang still (frames) */
const JUMP = 0.05, STILL = 20;
/** the longest anything may stand between the camera and him (frames: the glide in from above comes by a column) */
const HIDDEN = 24;

/** What stands between the camera and `to`, by name, or null: something solid and drawn, and not of himself. */
export const between = (to: Vec3): string | null =>
  inTheWay(G.camera.getWorldPosition(new Vec3()), to, 0.02, 0.45, G.player.obj);
/** the sight of him is read every so many frames: well under `HIDDEN` */
export const SIGHT_EVERY = 4;
/** Odo out, waited for on the browser's clock: his head comes from a worker, which the lab's frames never let in. */
export async function odoMade(lab: Lab): Promise<void> {
  const { realNow, realFrame } = window.__labClock, began = realNow();
  while (!odoOut()) {
    if (realNow() - began > ODO_MS) throw new Error('lab attic: Odo was never made');
    await lab.step(1);
    await realFrame();
  }
}
/** the longest he may take (ms) */
const ODO_MS = 20_000;
const CLIMB_FRAMES = 1500;
/** the farthest his chest may be from the node his merged body is culled at (m): culled at his place on the floor,
 *  he was gone from the view high on the ladder, all but his hands, with every other measure clean */
const AWAY = 2;

interface Read {
  hand: number;
  foot: number;
  jump: number;
  jumpAt: number;
  still: number;
  frames: number;
  swappedAt: number;
  /** the farthest his chest was from the node his merged body is culled at (m) */
  away: number;
  /** frames the camera had no clear line to his chest, and what stood in it, by name */
  hidden: Map<string, number>;
  /** where the camera was as the scenes changed */
  eye: string;
}

/** One way of the ladder climbed, every frame read. */
async function climbed(
  lab: Lab, way: string, options: AtticOptions, moments: Pictured[],
): Promise<Read | string> {
  const read: Read = {
    hand: 0, foot: 0, jump: 0, jumpAt: 0, still: 0, frames: 0, swappedAt: -1, away: 0, hidden: new Map(), eye: '',
  };
  const at = new Vec3(), was = new Vec3(), palm = new Vec3(), culledAt = new Vec3();
  let before = false, room = G.arena.room, still = 0;
  // (held, as every way in and out is)
  await lab.step(Math.ceil(HOLD_TO_USE * 60) + 4, () => ({ keys: ['e'] }));
  for (let k = 0; k < 400 && !G.player.climb; k++) await lab.step(1);
  if (!G.player.climb) {
    moments.push(await lab.screen(`${way}: he never took hold`));
    const { pos, walkTo, seized, inScene } = G.player;
    const going = walkTo ? `walking to ${walkTo.x.toFixed(2)}, ${walkTo.z.toFixed(2)}` : 'standing';
    return `${way}: he never took hold (at ${pos.x.toFixed(2)}, ${pos.z.toFixed(2)}, ${going}, `
      + `near ${objectNear()?.id ?? 'nothing'}, climbing ${climbing()}, seized ${seized}, in a scene ${inScene})`;
  }
  while (climbing() && read.frames < CLIMB_FRAMES) {
    const climber = G.player.climb!;
    lab.drawing = true;
    await lab.step(1);
    lab.drawing = false;
    if (!G.player.climb) break;
    const { joints: j, hands } = G.player.model;
    if (options.canary && read.frames === 60) j!.handL.position.x += 0.12;
    G.player.obj.updateWorldMatrix(true, true);
    if (climber.weight > 0.999) {
      for (const hold of holdsOf(climber)) {
        if (!hold.holding) continue;
        if (hold.limb.startsWith('foot')) {
          (hold.limb === 'footL' ? j!.ankleL : j!.ankleR).getWorldPosition(at);
          const level = Math.hypot(at.x - hold.at.x, at.z - hold.at.z) - CLIMB.ankle;
          read.foot = Math.max(read.foot, Math.abs(level));
        } else {
          const h = hold.limb === 'handL' ? hands!.L : hands!.R;
          h.vis.localToWorld(fistAxisLocal(h, CLIMB.grip, palm));
          read.hand = Math.max(read.hand, palm.distanceTo(hold.at));
        }
      }
    }
    j!.chest.getWorldPosition(at);
    for (const mesh of G.player.heroAsOne.drawnMeshes()) {
      const node = options.canary ? G.player.obj : mesh.userData.drawnOn as Node;
      read.away = Math.max(read.away, node.getWorldPosition(culledAt).distanceTo(at));
    }
    const shift = options.canary && climber.ladder.y < 0 ? 0.2 : 0;
    at.set(at.x - climber.ladder.x + shift, at.y - climber.ladder.y, at.z - climber.ladder.z);
    if (before) {
      const moved = at.distanceTo(was);
      if (moved > read.jump) [read.jump, read.jumpAt] = [moved, read.frames];
      still = moved < 0.0008 ? still + 1 : 0;
      read.still = Math.max(read.still, still);
    }
    was.copy(at);
    before = true;
    const looks = viewMode() !== 'first' && read.frames % SIGHT_EVERY === 0;
    const block = looks ? between(j!.chest.getWorldPosition(at)) : null;
    if (block) read.hidden.set(block, (read.hidden.get(block) ?? 0) + SIGHT_EVERY);
    if (G.arena.room !== room) {
      room = G.arena.room;
      read.swappedAt = read.frames;
      read.eye = G.camera.position.toArray().map((v) => v.toFixed(2)).join(' ')
        + `, his chest ${at.toArray().map((v) => v.toFixed(2)).join(' ')}`;
      moments.push(await lab.screen(`${way}: the frame it changes`));
    } else if (read.frames % options.every === 0) moments.push(await lab.screen(`${way}, frame ${read.frames}`));
    read.frames++;
  }
  return read;
}

function wrong(way: string, r: Read): string[] {
  const problems: string[] = [];
  if (r.hand > HOLD_OFF) problems.push(`${way}: a hand ${(r.hand * 100).toFixed(1)} cm off its rung`);
  if (r.foot > FOOT_OFF) problems.push(`${way}: a foot ${(r.foot * 100).toFixed(1)} cm off its rung`);
  if (r.jump > JUMP) {
    const far = (r.jump * 100).toFixed(1);
    problems.push(`${way}: his chest jumped ${far} cm in a frame (${r.jumpAt} of ${r.frames})`);
  }
  const hidden = [...r.hidden.values()].reduce((sum, n) => sum + n, 0);
  if (hidden > HIDDEN) {
    const by = [...r.hidden].map(([name, n]) => `${name} ${n}`).join(', ');
    problems.push(`${way}: hidden from the camera for ${hidden} frames, by ${by} `
      + `(as the scene changed, it at ${r.eye})`);
  }
  if (r.away > AWAY) {
    problems.push(`${way}: his body culled at a place ${r.away.toFixed(1)} m from his chest `
      + '(out of view, it takes him with it)');
  }
  if (r.still > STILL) problems.push(`${way}: he hung still for ${r.still} frames`);
  if (r.swappedAt < 0) problems.push(`${way}: the scene never changed`);
  return problems;
}

/** The parts asked for, one after the other. */
export async function attic(lab: Lab, options: AtticOptions): Promise<Report> {
  const text: string[] = [], problems: string[] = [], moments: Pictured[] = [];
  const add = (r: Report): void => {
    text.push(r.text);
    problems.push(...r.problems);
    moments.push(...(r.moments ?? []));
  };
  if (options.touch) {
    await toVillage(lab);
    await touchMode(lab);
  }
  if (options.parts.includes('climb')) add(await climbs(lab, options));
  if (options.parts.includes('lead')) {
    for (const view of options.views) add(await atticLead(lab, { ...options, view }));
  }
  if (options.parts.includes('search')) {
    for (const view of options.views) add(await atticSearch(lab, { ...options, view }));
  }
  if (options.parts.includes('broken')) add(await atticBroken(lab, options.canary));
  return { text: text.join('\n'), problems, moments };
}

/** The ladder climbed up and down in each view asked for. */
async function climbs(lab: Lab, options: AtticOptions): Promise<Report> {
  const moments: Pictured[] = [], problems: string[] = [], lines: string[] = [];
  if (HALL_FLOOR !== TERRACE.high || ATTIC_FLOOR !== HALL.wallHigh) {
    problems.push('the ladder is not the hall\'s height');
  }
  await toVillage(lab);
  // (Odo's quest behind him: before it the hatch is bolted)
  G.profile.questAttic = ATTIC.done;
  let caught = 0;
  for (const view of options.views) {
    const { stand, at } = villageObject('atticLadder')!;
    await lookingAt(lab, stand, Math.atan2(at[0] - stand[0], at[1] - stand[1]));
    await viewAs(lab, view);
    await lab.step(20);
    moments.push(await lab.screen(`${view}: at its foot`));
    for (const up of [true, false]) {
      const way = `${view}, ${up ? 'up' : 'down'}`;
      const read = await climbed(lab, way, options, moments);
      if (typeof read === 'string') {
        problems.push(read);
        break;
      }
      lines.push(`${way}: ${read.frames} frames, hands ${(read.hand * 100).toFixed(1)} cm and feet `
        + `${(read.foot * 100).toFixed(1)} cm off their rungs at most, his chest ${(read.jump * 100).toFixed(1)} cm a `
        + `frame at most, still ${read.still} frames, the scene changed at ${read.swappedAt}`);
      const found = wrong(way, read);
      if (options.canary) caught += found.length ? 1 : 0;
      else problems.push(...found);
      if ((G.arena.room === 'attic') !== up) problems.push(`${way}: he ended in ${G.arena.room ?? 'the village'}`);
      const ladder = up ? atticLadder() : HALL_LADDER;
      const off = Math.abs(G.player.pos.x - ladder.x);
      if (off > 0.2 || G.player.seized || G.player.lift) problems.push(`${way}: he was not let go beside the ladder`);
      await lab.step(50);
      moments.push(await lab.screen(`${way}: after it`));
    }
  }
  if (options.canary && caught < options.views.length * 2) problems.push('canary: a planted fault went unseen');
  return { text: lines.join('\n'), problems, moments };
}
