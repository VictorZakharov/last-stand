// `foelook --shots film`: a foe in motion, as the game moves it and at its own pace: it rises in its battleground,
// comes at the hero, strikes at him as its own AI has it, is killed by a blow and lies till it has dissolved. The
// camera is held still at its side at a man's eye (bossSideView.ts), so a foot that slides or a joint that tears shows.
// For the eye alone, and a PR's clips; what is judged is that each moment came: it walked, it struck, it died.
import { Vec3 } from './sceneApi.ts';
import type { Clip, Lab, Pictured, Tile } from './lab';
import type { Enemy } from '../../../src/entities/enemy';
import { ENEMIES, type EnemyId } from '../../../src/data/enemies';
import { G } from '../../../src/state';
import { lineClear } from '../../../src/world/navigation';
import { FRAMES } from './foeFrames';
import { drawFrame } from './light';
import { canvasOf, readOpaque } from './pixels';
import { endSideView, holdSideView, sideClip, sideView, type SideView } from './bossSideView';

/** the film's rate (a second), and the game's frames to one of its own */
export const FILM_RATE = 30;
const EVERY = 2;
/** where the hero may stand: on rings this far from the arena's middle (m), this many places round each, facing round
 *  the ring either way or across it */
const RINGS = [13, 17, 21];
const ROUND = 10;
const TURNS = [Math.PI / 2, -Math.PI / 2, Math.PI];
/** how far before him a foe rises (m), and how far past its range a shooter does: it comes into it, filmed alone */
const RISES_OFF = 5;
const SHOOTER_PAST = 2.5;
/** the length of the way the film takes in (m) */
const SPAN = 5;
/** the points of the foe's way the camera must see (shares of it), and the room its sight has from a prop (m) */
const SEEN_ALONG = [-0.5, -0.25, 0, 0.25, 0.5];
const SIGHT_ROOM = 0.5;
/** how far to its side the camera stands (m) for a man's height of foe, how high on the foe it looks (a share), and how
 *  much more of the floor before it is shown (a share of the picture's height: a body falls towards the camera) */
const SIDE = 6;
const LOOKS_AT = 0.42;
const NEARER = 0.22;
/** the share of the side view's raking light it's filmed by in the crypt's night: a husk's bones are pale */
const LIT = 0.14;
/** the frames given each part at most (rising, coming and striking, dead till it's gone), and shown after its strike */
const MOST = { rise: 600, strike: 420, dead: 420 };
const AFTER_STRIKE = 24;
/** the frames shown once it's gone */
const END = 16;
/** a picture's width at the most (px), and how well its JPEG is kept */
const WIDE = 960;
const QUALITY = 0.86;
/** the least way walked to count as having come at him (m) */
const WALKED = 0.5;

/** What a film showed of its foe. */
export interface FoeFilmed {
  moments: Pictured[];
  line: string;
  problems: string[];
}

/** Foe `id` filmed from its rising to its end (its battleground up already). `canary` holds it still and unhurt: its
 *  walk, its strike and its death must each be missed. */
export async function filmFoe(lab: Lab, id: EnemyId, canary: boolean): Promise<FoeFilmed> {
  const height = FRAMES[id].high;
  const { radius, range, keepAway } = ENEMIES[id];
  const off = keepAway ? range + SHOOTER_PAST : RISES_OFF;
  const size = Math.max(1, height / 1.8);
  await lab.setup({});
  const { at, facing, view, middle, way } = stage(size, radius, off);
  await lab.setup({ at, facing, view: 'top', yaw: 0 });
  lab.drawing = true;
  const hero = G.player;
  const foe = lab.spawnFoe(id, hero.pos.clone().addScaledVector(way, off));
  const from = foe.pos.clone();
  view.look.y = height * LOOKS_AT;
  holdSideView(view, G.arena.biome === 'crypt' && LIT);
  const film: Tile[] = [];
  try {
    await lab.step(2);
    const area = sideClip(middle, way, 0, SPAN / 2 + 0.6 * size, height * 1.2);
    area.height *= 1 + NEARER;
    const shoot = (): void => { film.push(taken(lab, area)); };
    const filmed = async (frames: number, done: () => boolean): Promise<boolean> => {
      for (let frame = 0; frame < frames; frame += EVERY) {
        await lab.step(EVERY, () => {
          if (canary) foe.dazed = Infinity;
          return {};
        });
        shoot();
        if (done()) return true;
      }
      return false;
    };
    await filmed(MOST.rise, () => foe.spawning <= 0);
    foe.cd = 0;
    const struck = await filmed(MOST.strike, () => strikes(foe));
    const walked = foe.pos.distanceTo(from);
    if (struck) await filmed(MOST.strike, () => !strikes(foe));
    await filmed(AFTER_STRIKE, () => false);
    if (!canary) foe.takeDamage(foe.life * 1.3, { from: hero.pos, type: 'physical' });
    const died = !foe.alive;
    const gone = died && await filmed(MOST.dead, () => !G.enemies.includes(foe));
    await filmed(END, () => false);
    const seconds = (film.length / FILM_RATE).toFixed(1);
    const line = `${ENEMIES[id].name}, filmed ${seconds} s: came ${walked.toFixed(1)} m, `
      + `${struck ? 'struck' : 'never struck'}, ${died ? 'died' : 'never died'}${gone ? ' and dissolved' : ''}`;
    const missing = [walked < WALKED && 'never came', !struck && 'never struck', !died && 'never died'].filter(Boolean);
    const problems = missing.length ? [`${id}'s film: ${missing.join(', ')}`] : [];
    return { moments: [{ label: `${id}-film`, tiles: film, notes: [] }], line, problems };
  } finally {
    endSideView();
  }
}

/** A place to film at: the hero's, his facing (deg), the camera beside the foe's way to him, the way's middle and its
 *  heading out from him. */
interface Stage {
  at: [number, number];
  facing: number;
  view: SideView;
  middle: Vec3;
  way: Vec3;
}

/** The place whose camera sees the foe's way best: a clear line to it, and the least drawn before it. */
function stage(size: number, radius: number, off: number): Stage {
  let best: Stage | null = null;
  let fewest = Infinity;
  for (const ring of RINGS) {
    for (let k = 0; k < TURNS.length * ROUND && fewest > 0; k++) {
      const turn = 2 * Math.PI * k / ROUND;
      const at: [number, number] = [ring * Math.sin(turn), ring * Math.cos(turn)];
      const heading = turn + TURNS[Math.floor(k / ROUND)];
      const way = new Vec3(Math.sin(heading), 0, Math.cos(heading));
      const midway = off > RISES_OFF ? off - SHOOTER_PAST / 2 : off / 2 + radius;
      const middle = new Vec3(at[0], 0, at[1]).addScaledVector(way, midway);
      if (!lineClear(at[0], at[1], at[0] + way.x * off, at[1] + way.z * off, radius)) continue;
      let view: SideView;
      try {
        view = sideView(middle, way, SIDE * size, radius);
      } catch {
        continue;
      }
      const hidden = hiddenFrom(view.pos, middle, way);
      if (hidden >= fewest) continue;
      fewest = hidden;
      best = { at, facing: heading * 180 / Math.PI, view, middle, way };
    }
  }
  if (!best) throw new Error('lab: foelook: no place in the arena to film a foe from its side');
  return best;
}

/** How many of the way's points (`SEEN_ALONG`) a prop stands before, seen from `eye`. */
const hiddenFrom = (eye: Vec3, middle: Vec3, way: Vec3): number => SEEN_ALONG.filter((along) => {
  const to = middle.clone().addScaledVector(way, along * SPAN);
  return !lineClear(eye.x, eye.z, to.x, to.z, SIGHT_ROOM);
}).length;

/** Whether a foe is in the middle of an attack (or a throw) of its own. */
const strikes = (foe: Enemy): boolean => foe.action !== null;

/** The frame's `area` as it stands, a film's frame of it. */
function taken(lab: Lab, area: Clip): Tile {
  drawFrame(lab);
  const left = Math.max(0, area.x);
  const top = Math.max(0, area.y);
  const width = Math.min(innerWidth, area.x + area.width) - left;
  const height = Math.min(innerHeight, area.y + area.height) - top;
  const image = readOpaque({ left, top, width, height });
  const scale = Math.min(1, WIDE / image.width);
  const canvas = document.createElement('canvas');
  // (even sides: what a film's codec takes)
  canvas.width = 2 * Math.round(image.width * scale / 2);
  canvas.height = 2 * Math.round(image.height * scale / 2);
  canvas.getContext('2d')!.drawImage(canvasOf(image), 0, 0, canvas.width, canvas.height);
  return { view: 'film', png: canvas.toDataURL('image/jpeg', QUALITY), width: canvas.width, height: canvas.height };
}
