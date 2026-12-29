// `foelook --shots film`: a foe in motion, as the game moves it and at its own pace: it rises in its battleground,
// comes at the hero, strikes at him as its own AI has it, is killed by a blow and lies till it has dissolved. The
// camera is held still at its side at a man's eye (bossSideView.ts), so a foot that slides or a joint that tears shows;
// a boss that comes at him covers more ground than a picture holds, and the camera goes along beside it.
// For the eye alone, and a PR's clips; what is judged is that each moment came: it walked, it struck, it died.
import { Vec3 } from './sceneApi.ts';
import type { Clip, Lab, Pictured, Tile } from './lab';
import type { Enemy } from '../../../src/entities/enemy';
import { ENEMIES, type EnemyId } from '../../../src/data/enemies';
import { FLOCK, MOONFALL } from '../../../src/data/foes/lunaveil';
import { G } from '../../../src/state';
import { lineClear } from '../../../src/world/navigation';
import { BOSS_FRAMES, FRAMES } from './foeFrames';
import { drawFrame } from './light';
import { canvasOf, readOpaque } from './pixels';
import { endSideView, holdSideView, sideClip, sideView, type SideView } from './bossSideView';
import { showRoot } from './rootShown';
import { MoonfallWatch, wayOut } from './moonfallWatch';

/** the film's rate (a second), and the game's frames to one of its own */
export const FILM_RATE = 30;
const EVERY = 2;
/** where the hero may stand: on rings this far from the arena's middle (m), this many places round each, facing round
 *  the ring either way or across it */
const RINGS = [13, 17, 21, 9, 6];
const ROUND = 20;
const TURNS = [Math.PI / 2, -Math.PI / 2, Math.PI];
/** the bosses that keep their ground, one rooted in it and one hung where it rose: neither comes at him */
const STAYS: EnemyId[] = ['bellwarden', 'rootmother'];
/** how far before him a foe rises (m; a boss further off by its own width), and how far past its range a shooter
 *  does: it comes into it, filmed alone */
const RISES_OFF = 5;
const SHOOTER_PAST = 2.5;
/** how far ahead of a boss the camera going along with it looks (m), the share of what it lags made up a picture, and
 *  how far along its way the sight to it is tried (m) */
const LEADS = 1;
const FOLLOWS = 0.16;
const TRIED_ALONG = [-1, 1, 3, 5, 7];
/** the length of the way the film takes in (m) */
const SPAN = 5;
/** the points of the foe's way the camera must see (shares of it), and the room its sight has from a prop (m) */
const SEEN_ALONG = [-0.5, -0.25, 0, 0.25, 0.5];
const SIGHT_ROOM = 0.5;
/** the room a boss's sight has from one, by its radius: it stood behind a column in what its middle's sight passed */
const SIGHT_WIDE = 1;
/** how far to its side the camera stands (m) for a man's height of foe, how high on the foe it looks (a share), and how
 *  much more of the floor before it is shown (a share of the picture's height: a body falls towards the camera) */
const SIDE = 6;
const LOOKS_AT = 0.42;
const NEARER = 0.22;
/** the share of the side view's raking light it's filmed by in the crypt's night: a husk's bones are pale */
const LIT = 0.14;
/** the frames given each part at most (rising, coming and striking, dead till it's gone), and shown after its strike */
const MOST = { rise: 600, walk: 180, strike: 420, dead: 420 };
const AFTER_STRIKE = 24;
/** the frames shown once it's gone */
const END = 16;
/** a picture's width at the most (px), and how well its JPEG is kept */
const WIDE = 960;
const QUALITY = 0.86;
/** the least way walked to count as having come at him (m), and how far a boss is let walk before it may strike: from
 *  where it rises most reach him with one attack or another, and were filmed standing */
const WALKED = 0.5;
const WALKS = 2.4;

/** the timers of a boss's attacks from afar held off for the whole film, so it comes up to him and strikes there: the
 *  Stag stood and breathed fire from where it rose */
const FROM_AFAR: Partial<Record<EnemyId, readonly string[]>> = { stag: ['breathT', 'chargeT'] };
/** how far he runs clear of props from her echoes (m) */
const ECHO_RUN = 9;
/** the frames Lunaveil's whole flight is let take */
const MOONFALL_MOST = Math.round(60 * (MOONFALL.hunt + MOONFALL.stuck + 5));
/** its attacks held off meanwhile (s till the next, set again each frame) */
const HELD = 1;

/** What a film showed of its foe. */
export interface FoeFilmed {
  moments: Pictured[];
  line: string;
  problems: string[];
}

/** Foe `id` filmed from its rising to its end (its battleground up already). `canary` holds it still and unhurt: its
 *  walk, its strike and its death must each be missed. */
export async function filmFoe(lab: Lab, id: EnemyId, canary: boolean, front = false): Promise<FoeFilmed> {
  const height = (FRAMES[id] ?? BOSS_FRAMES[id]).high;
  const { radius, range, keepAway, boss } = ENEMIES[id];
  const bossOff = boss ? 2 * radius + (STAYS.includes(id) ? 0 : WALKS / 2) : 0;
  const off = keepAway ? range + SHOOTER_PAST : RISES_OFF + bossOff;
  const size = Math.max(1, height / 1.8);
  await lab.setup({});
  const follows = !!boss && !STAYS.includes(id);
  const { at, facing, view, middle, way, hidden } = stage(size, radius, off, follows);
  await lab.setup({ at, facing, view: 'top', yaw: 0 });
  lab.drawing = true;
  const hero = G.player;
  const foe = lab.spawnFoe(id, hero.pos.clone().addScaledVector(way, off));
  const from = foe.pos.clone();
  view.look.y = height * LOOKS_AT;
  // The wing pattern and the heart opening are edge-on from the normal gait camera.
  if (front) {
    view.look.copy(from);
    view.look.y += height * 0.48;
    view.pos.copy(view.look).addScaledVector(way, -height * 2.15);
    view.pos.y += height * 0.32;
  }
  const rake = G.arena.biome === 'crypt' && LIT;
  const lamp = boss ? size : 1;
  holdSideView(view, rake, lamp);
  const gone = new Vec3();
  const alongside = (): void => {
    const step = foe.pos.clone().sub(from).sub(gone).multiplyScalar(FOLLOWS);
    step.y = 0;
    gone.add(step);
    view.pos.add(step);
    view.look.add(step);
    holdSideView(view, rake, lamp);
  };
  const film: Tile[] = [];
  const hudShown = !document.getElementById('hud')!.classList.contains('hidden');
  try {
    await lab.step(2);
    const area = front ? { x: 0, y: 0, width: innerWidth, height: innerHeight }
      : sideClip(middle, way, 0, SPAN / 2 + 0.6 * size, height * 1.2);
    if (!front) area.height *= 1 + NEARER;
    let vulnerable = false;
    const sequence: string[] = [];
    const faults: string[] = [];
    const showCycle = front && id === 'lunaveil' && !canary;
    let overhead = false;
    let life = 0;
    let lost = 0;
    let poisonHits = 0, escaped = false, flockSeen = false;
    const moonfall = new MoonfallWatch(foe);
    let fled: [number, number] | null = null;
    // At yaw zero the stick is in world x,z. Cross the star pattern, then run back along
    // the same line so all three echoes are left behind. Prefer the side clear of props.
    const left = new Vec3(way.z, 0, -way.x);
    const room = hero.pos.clone().addScaledVector(left, 4);
    if (!lineClear(hero.pos.x, hero.pos.z, room.x, room.z, hero.radius)) left.multiplyScalar(-1);
    const shoot = (): void => { film.push(taken(lab, area)); };
    const filmed = async (frames: number, done: () => boolean): Promise<boolean> => {
      for (let frame = 0; frame < frames; frame += EVERY) {
        await lab.step(EVERY, () => {
          if (canary) foe.dazed = Infinity;
          for (const timer of FROM_AFAR[id] ?? []) (foe.brain as Record<string, unknown>)[timer] = Infinity;
          if (showCycle) {
            // The free camera idles the hero after every frame. Give the stick back to him.
            hero.idle = false;
            life = hero.life;
            const move = foe.action;
            const dodge = move?.name === 'starfall' && move.t > 0.3 && move.t < 0.86;
            const run = overhead && move?.name === 'echoes' && move.t > 0.14 && move.t < 2.14;
            // Stay for one pulse, then run back across the clear strip. The last pulse must miss.
            const retreat = move?.name === 'flock' ? move.t - FLOCK.gather - FLOCK.flight : 0;
            const away = moonfall.stick();
            if (away) return { aim: foe.pos, stick: away };
            if (run) {
              fled ??= wayOut(hero.pos.x - foe.pos.x, hero.pos.z - foe.pos.z, ECHO_RUN);
              return { aim: foe.pos, stick: fled };
            }
            const across = dodge ? 1 : retreat > 0.15 && retreat < 0.71 ? -1 : 0;
            return { aim: foe.pos, stick: [across * left.x, across * left.z] };
          }
          return {};
        }, () => {
          // The lab restores health before the next frame, so sample here.
          if (!showCycle) return;
          moonfall.look();
          const hit = Math.max(0, life - hero.life);
          lost += hit;
          if (foe.action?.name === 'flock') {
            const wings = G.scene.children.find(child => child.name === 'lunaveilFlock');
            if (wings) {
              flockSeen = true;
              const outside = Math.hypot(hero.pos.x - wings.position.x, hero.pos.z - wings.position.z)
                > FLOCK.radius + hero.radius;
              if (outside && poisonHits) escaped = true;
              if (outside && hit) faults.push('poison outside the flock');
            }
            if (hit) poisonHits++;
          }
        });
        clearOverFilm();
        vulnerable ||= foe.weak > 0;
        if (follows && !overhead) alongside();
        shoot();
        if (done()) return true;
      }
      return false;
    };
    await filmed(MOST.rise, () => foe.spawning <= 0);
    const stays = STAYS.includes(id);
    if (boss && !stays && !FROM_AFAR[id]) {
      await filmed(MOST.walk, () => {
        foe.cd = HELD;
        return strikes(foe) || foe.pos.distanceTo(from) >= WALKS;
      });
    }
    foe.cd = 0;
    const struck = await filmed(MOST.strike, () => strikes(foe));
    if (showCycle && foe.action) sequence.push(foe.action.name);
    if (struck) await filmed(MOST.strike, () => !strikes(foe));
    if (showCycle && struck) {
      if (!vulnerable) faults.push('missed first heart opening');
      // Cross half life between casts. Pull up to see both flanks and the lane between them.
      foe.takeDamage(foe.maxLife * 0.56, { from: hero.pos, type: 'physical' });
      overhead = true;
      view.look.copy(hero.pos).addScaledVector(way, 1.85);
      view.look.y += 0.48;
      view.pos.copy(view.look).addScaledVector(way, -8.4);
      view.pos.y += 12;
      holdSideView(view, rake, lamp);
      const counts = [['moonshear', 7], ['starfall', 1], ['flock', 1 + FLOCK.pulses], ['moonfall', 3],
        ['echoes', 5], ['moonfall', 3]] as const;
      let caught = false;
      for (const [name, events] of counts) {
        // Dodge the first dive. Stand under the second, brought forward in her order.
        if (caught && name === 'moonfall') foe.brain.lunaMove = 4;
        moonfall.dodging = !caught;
        const began = await filmed(150, () => strikes(foe));
        const move = foe.action;
        if (!began || !move) {
          faults.push(`missing ${name}`);
          break;
        }
        sequence.push(`${move.name} at ${film.length}`);
        if (move.name !== name || move.events.length !== events) {
          faults.push(`expected ${name} with ${events} beats, got ${move.name} with ${move.events.length}`);
        }
        if (name === 'echoes') vulnerable = false;
        lost = 0;
        const start = hero.pos.clone();
        const finished = await filmed(name === 'moonfall' ? MOONFALL_MOST : 300, () => !strikes(foe));
        const travelled = start.distanceTo(hero.pos);
        sequence.push(`${travelled.toFixed(1)} m, ${Math.round(lost)} life lost`);
        if (name === 'flock') {
          sequence.push(`${poisonHits} poison hits`);
          if (!flockSeen || !escaped || !poisonHits || poisonHits >= FLOCK.pulses)
            faults.push('missed poison or escape');
        } else if (name === 'moonfall') {
          faults.push(...moonfall.faults(lost));
          caught = true;
        } else if (lost) faults.push(`hit during ${name}`);
        if ((name === 'starfall' || name === 'echoes') && travelled < 2) faults.push(`no sidestep during ${name}`);
        if (!finished || move.events.some(event => !event.done)) faults.push(`${name} did not finish`);
      }
      if (foe.bossPhase !== 1 || sequence[0] !== 'echoes') faults.push('missed opening echoes or second phase');
    }
    // (its attack's own way with it: the Stag comes at him in a charge)
    const walked = foe.pos.distanceTo(from);
    await filmed(AFTER_STRIKE, () => false);
    if (!canary) foe.takeDamage(foe.life * 1.3, { from: hero.pos, type: 'physical' });
    const died = !foe.alive;
    const ended = died && await filmed(MOST.dead, () => !G.enemies.includes(foe));
    await filmed(END, () => false);
    const seconds = (film.length / FILM_RATE).toFixed(1);
    const past = hidden ? ` (${hidden} sights past a prop)` : '';
    const line = `${ENEMIES[id].name}, filmed ${seconds} s${past}: came ${walked.toFixed(1)} m, `
      + `${struck ? 'struck' : 'never struck'}, ${died ? 'died' : 'never died'}${ended ? ' and dissolved' : ''}`;
    const came = walked >= WALKED || stays;
    const missing = [!came && 'never came', !struck && 'never struck', !died && 'never died'].filter(Boolean);
    const problems = missing.length ? [`${id}'s film: ${missing.join(', ')}`] : [];
    if (id === 'lunaveil' && !vulnerable) problems.push('Lunaveil never exposed her heart after the echoes');
    const moves = sequence.length ? ' · ' + sequence.join(' → ') : '';
    return { moments: [{ label: `${id}-film`, tiles: film, notes: [] }], line: line + moves,
      problems: [...problems, ...faults] };
  } finally {
    showRoot('hud', hudShown);
    endSideView();
  }
}

/** A place to film at: the hero's, his facing (deg), the camera beside the foe's way to him, the way's middle and its
 *  heading out from him, and how many of the sights to the way a prop stands in. */
interface Stage {
  at: [number, number];
  facing: number;
  view: SideView;
  middle: Vec3;
  way: Vec3;
  hidden: number;
}

/** The place whose camera sees the foe's way best: a clear line to it, and the least drawn before it (all along the
 *  way where it `follows` the foe). */
function stage(size: number, radius: number, off: number, follows: boolean): Stage {
  let best: Stage | null = null;
  let fewest = Infinity;
  for (const ring of RINGS) {
    for (let k = 0; k < TURNS.length * ROUND && fewest > 0; k++) {
      const turn = 2 * Math.PI * k / ROUND;
      const at: [number, number] = [ring * Math.sin(turn), ring * Math.cos(turn)];
      const heading = turn + TURNS[Math.floor(k / ROUND)];
      const way = new Vec3(Math.sin(heading), 0, Math.cos(heading));
      const midway = follows ? off - LEADS : off > RISES_OFF ? off - SHOOTER_PAST / 2 : off / 2 + radius;
      const middle = new Vec3(at[0], 0, at[1]).addScaledVector(way, midway);
      if (!lineClear(at[0], at[1], at[0] + way.x * off, at[1] + way.z * off, radius)) continue;
      let view: SideView;
      try {
        view = sideView(middle, way, SIDE * size, radius);
      } catch {
        continue;
      }
      const room = Math.max(SIGHT_ROOM, radius * SIGHT_WIDE);
      const hidden = (follows ? TRIED_ALONG : [0]).reduce((sum, along) => {
        const [eye, on] = [view.pos, middle].map((spot) => spot.clone().addScaledVector(way, -along));
        return sum + hiddenFrom(eye, on, way, room);
      }, 0);
      if (hidden >= fewest) continue;
      fewest = hidden;
      best = { at, facing: heading * 180 / Math.PI, view, middle, way, hidden };
    }
  }
  if (!best) throw new Error('lab: foelook: no place in the arena to film a foe from its side');
  return best;
}

/** How many of the way's points (`SEEN_ALONG`) a prop stands before, or within `room` of its sight, from `eye`. */
const hiddenFrom = (eye: Vec3, middle: Vec3, way: Vec3, room: number): number => SEEN_ALONG.filter((along) => {
  const to = middle.clone().addScaledVector(way, along * SPAN);
  return !lineClear(eye.x, eye.z, to.x, to.z, room);
}).length;

/** What the page draws over the fight taken off: a boss's bar and the question about slow frames (asked again as it
 *  likes) lay across the top of a tall one. */
function clearOverFilm(): void {
  showRoot('hud', false);
  document.querySelector<HTMLButtonElement>('#perf-ask:not(.hidden) .pa-later')?.click();
}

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
