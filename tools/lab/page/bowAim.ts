// `lab bowaim`: whether the aim, the line drawn for a shot and the arrow agree. Each of the ranger's drawn shots is
// drawn over things in the training yard (the quintain's hanging sack and shield, the straw targets and the gap between
// them, the pell, a bale, the grass near and far) in each view, or over the floor and the props of a battleground, and
// loosed. Read on the screen as it was drawn, in pixels: from the
// crosshair (the pointer, from above) to the line's end,
// and to where the arrow really stopped. From play: "Aim not accurate ... Aim should be with mouse when in brids eye
// view". From above a shot may rightly be stopped on its way to the pointer: there the way it leaves is read against
// the way from the bow to the pointer's spot, and the line's end against the arrow. `canary` turns the drawn line
// aside and expects every reading to catch it.
import type { BiomeId } from '../../../src/data/biomes';
import { Camera, Vec2, Vec3 } from './sceneApi.ts';
import { settleCamera, type ViewMode } from '../../../src/core/renderer';
import { YARD, YARD_DUMMIES } from '../../../src/data/village';
import { YARD_DRESSING } from '../../../src/data/yardDressing';
import { ARROW } from '../../../src/entities/models/bow';
import { laserPaths, showLaser } from '../../../src/fx/aimLaser';
import { SINK, clearSpent, spentPoints } from '../../../src/fx/stuckArrows';
import { G } from '../../../src/state';
import { toggleMenuStowed } from '../../../src/ui/menus';
import { groundHeight } from '../../../src/world/ground';
import { SKILL_KEYS } from '../../../src/loot/loadoutFit';
import type { SkillDef, SkillKey } from '../../../src/types';
import type { Fixture, Lab, Pictured, Report } from './lab';
import { toLobby } from './hallMoves';
import { aimOnScreen } from './onScreen';
import { drawAt, letGo } from './shots';
import { clearUp, ground } from './yardCast';

/** What `lab bowaim` takes. */
export interface BowAimOptions {
  fixture: Fixture;
  views: ViewMode[];
  /** the drawn shots, by impl or name (all of them when empty) */
  skills: string[];
  /** the places aimed at, by a part of their name (all of them when empty) */
  only: string[];
  /** in this battleground, not the yard */
  arena?: BiomeId;
  pictures: boolean;
  /** a picture every `FILM_EVERY` frames from the shot held to its arrow landed, for a film */
  film: boolean;
  canary: boolean;
}

/** The furthest the crosshair, the line's end and the arrow may lie apart on the screen (px, of a 1080 high one). */
const APART = 14;
/** And from above: the pointer lies on a thing's top or its back, and the arrow goes into its front (a straw target is
 *  0.2 m through, some 16 px). */
const APART_ABOVE = 20;
/** How far off the way to the pointer a shot from above may leave (degrees). */
const TURNED = 1.5;
/** The frames an arrow is followed for at most. */
const FLIGHT = 150;
/** The frames a landed arrow's trail takes to fade. */
const TRAIL_FADES = 60;
/** A film's picture every so many of the lab's frames, and how long a shot is held in it (frames). */
const FILM_EVERY = 2;
const FILM_HOLD = 40;
/** The canary turns the line this far about the bow (rad). */
const ASIDE = 0.12;

/** Something aimed at from somewhere. */
interface Case {
  name: string;
  from: Vec3;
  at: Vec3;
  /** the views it is aimed at in (all by default) */
  views?: ViewMode[];
  /** how far from its middle the thing aimed at stands out (m), for a prop */
  round?: number;
}

/** A point of the yard `up` m over its ground. */
function over(across: number, along: number, up: number): Vec3 {
  const at = ground(across, along);
  at.y += up;
  return at;
}

/** A point `x` along the quintain's arm, `up` over the ground, and the spot `off` m before it on the yard's side. */
function onQuintain(x: number, up: number, off: number): { at: Vec3; from: Vec3 } {
  const { at: [ax, az], facing } = YARD_DRESSING.quintain;
  const px = ax + Math.cos(facing) * x;
  const pz = az - Math.sin(facing) * x;
  return { at: over(px, pz, up), from: ground(px + Math.sin(facing) * off, pz + Math.cos(facing) * off) };
}

/** What is aimed at in the training yard. */
function yardCases(): Case[] {
  const [[bx, bz], [, cz]] = YARD_DRESSING.butts.map((butt) => butt.at);
  const [px, pz] = YARD_DRESSING.pell.at;
  const between = (bz + cz) / 2;
  const face = bx - 0.16;
  const close: ViewMode[] = ['third', 'first'];
  const top: ViewMode[] = ['top'];
  return [
    { name: 'hanging sack, 3 m', ...onQuintain(1, 1.1, 3) },
    { name: 'hanging sack, 8 m', ...onQuintain(1, 1.1, 8) },
    { name: 'quintain shield, 4 m', ...onQuintain(-0.98, 1.48, 4) },
    { name: 'straw target, 3 m', from: ground(face - 3, bz), at: over(face, bz, 1.15) },
    { name: 'straw target, 8 m', from: ground(face - 8, bz + 1), at: over(face, bz, 1.15) },
    { name: 'straw target from the side', from: ground(face - 5, bz - 3), at: over(face, bz, 1.15) },
    { name: 'gap between the targets', from: ground(face - 6, between), at: over(YARD.halfX, between, 1.45),
      views: close },
    { name: 'fence rail, 4 m', from: ground(4, YARD.halfZ - 4), at: over(4, YARD.halfZ - 0.04, 1), views: close },
    { name: 'hung shield, 4 m', from: ground(2.4, YARD.halfZ - 4), at: over(2.55, YARD.halfZ - 0.11, 0.85),
      views: close },
    { name: 'pell, 4 m', from: ground(px + 0.6, pz - 4), at: over(px, pz - 0.16, 1.2) },
    { name: 'straw bale, 5 m', from: ground(4, 5.4), at: over(8.45, 6.5, 0.7) },
    { name: 'grass, 3 m', from: ground(0, -4), at: ground(1.5, -1.4) },
    { name: 'grass, 9 m', from: ground(-7, -3), at: ground(1.6, -5.4) },
    { name: 'grass past the fence', from: ground(3, -1.5), at: ground(YARD.halfX + 5, -5), views: top },
    { name: 'grass past a straw target', from: ground(3, bz - 0.4), at: ground(YARD.halfX + 5, bz + 0.3), views: top },
    { name: 'grass past the back fence', from: ground(2.2, 0), at: ground(3, YARD.halfZ + 5), views: top },
  ];
}

/** A stretch of level floor `off` m long with nothing standing on it or by it, from near the arena's rim inwards. */
function clearLine(off: number): { from: Vec3; at: Vec3 } | null {
  for (let k = 0; k < 72; k++) {
    const angle = k * Math.PI / 36;
    const from = new Vec3(Math.cos(angle) * 17, 0, Math.sin(angle) * 17);
    for (const turn of [0.5, -0.5, 0.8, -0.8]) {
      const way = new Vec3(-Math.cos(angle + turn), 0, -Math.sin(angle + turn));
      const at = from.clone().addScaledVector(way, off);
      const level = [0, 0.25, 0.5, 0.75, 1].every(
        share => groundHeight(from.x + way.x * off * share, from.z + way.z * off * share) === 0
      );
      if (level && G.arena.obstacles.every(o => offLine(o, from, at) > o.r + 1)) return { from, at };
    }
  }
  return null;
}

/** What is aimed at in a battleground: its floor near and far, and the
 * nearest props that stand clear, from 4 m and 9 m. */
function arenaCases(): Case[] {
  const cases: Case[] = [];
  for (const off of [3, 10, 18]) {
    const line = clearLine(off);
    if (line) cases.push({ name: `floor, ${off} m`, ...line });
  }
  const props = G.arena.obstacles.filter((o) => o.prop && o.h > 0.7 && Math.hypot(o.x, o.z) < 20);
  for (const o of props) {
    if (cases.length >= 8) break;
    const inward = new Vec3(-o.x, 0, -o.z).normalize();
    const off = cases.length % 2 ? 4 : 9;
    const stand = new Vec3(o.x, 0, o.z).addScaledVector(inward, off + o.r);
    const clear = G.arena.obstacles.every((other) => other === o || offLine(other, stand, o) > other.r + 0.8);
    if (!clear) continue;
    const up = groundHeight(o.x, o.z) + Math.min(o.h * 0.5, 1.2);
    cases.push({
      name: `prop at ${o.x.toFixed(0)}, ${o.z.toFixed(0)}, ${off} m`,
      from: stand,
      at: new Vec3(o.x, up, o.z),
      round: o.r,
    });
  }
  return cases;
}

interface Flat { x: number; z: number }

/** How far `at` lies off the stretch from `a` to `b` across the floor (m). */
function offLine(at: Flat, a: Flat, b: Flat): number {
  const wx = b.x - a.x;
  const wz = b.z - a.z;
  const t = Math.max(0, Math.min(1, ((at.x - a.x) * wx + (at.z - a.z) * wz) / (wx * wx + wz * wz)));
  return Math.hypot(a.x + wx * t - at.x, a.z + wz * t - at.z);
}

/** Where a point is on the screen `camera` drew (px, scaled to one 1080 high). */
function pixel(at: Vec3 | Vec2, camera?: Camera): Vec2 {
  const ndc = camera ? (at as Vec3).clone().project(camera) : at;
  return new Vec2(ndc.x * 540 * innerWidth / innerHeight, ndc.y * 540);
}

/** The way from `a` to `b` across the floor (rad). */
const heading = (a: Vec3, b: Vec3): number => Math.atan2(b.x - a.x, b.z - a.z);
/** The angle between two ways (degrees). */
const between = (a: number, b: number): number =>
  (Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b))) * 180) / Math.PI;

/** One shot, as it was read. */
interface Reading {
  /** px from the crosshair or pointer to the line's end, and to the arrow */
  line: number;
  arrow: number;
  /** px between the line's end and the arrow */
  apart: number;
  /** how far the shot left off the way to the pointer (degrees) */
  turned: number;
  /** how far across the floor the line's end lies from the middle of what is aimed at (m) */
  short: number;
}

/** The line turned aside about where it starts: the fault the canary plants. */
function turnedAside(paths: readonly { pts: Vec3[]; end: Vec3 | null }[]): { pts: Vec3[]; end: Vec3 | null }[] {
  return paths.map(({ pts, end }) => {
    const from = pts[0];
    const turn = (at: Vec3) => at.clone().sub(from).applyAxisAngle(new Vec3(0, 1, 0), ASIDE).add(from);
    return { pts: pts.map(turn), end: end && turn(end) };
  });
}

/** Where a stuck arrow met what it's stuck in: its point, less how far that went in. */
function contactOf(arrow: { p: Vec3; tip: Vec3; mode: string }): Vec3 {
  const way = arrow.tip.clone().sub(arrow.p).normalize();
  return arrow.tip
    .clone()
    .addScaledVector(way, -(arrow.mode === 'body' ? SINK.body : arrow.mode === 'ground' ? SINK.ground : SINK.prop));
}

/** The arrow of `shots` followed until it's gone: where its point stopped
 * (an arrow that sticks is read as it's stuck). */
async function landingOf(
  lab: Lab,
  aim: Vec3,
  middle: number,
  before: Set<unknown>,
  film: () => Promise<void>
): Promise<Vec3 | null> {
  const flying = new Set(G.projectiles);
  const spent = new Set(spentPoints().map((arrow) => arrow.p));
  await lab.step(1, () => letGo(aim));
  const loosed = G.projectiles.filter((shot) => !flying.has(shot) && !shot.hostile && !before.has(shot));
  const shot = loosed[middle];
  if (!shot) return spentPoints().find((arrow) => !spent.has(arrow.p))?.tip.clone() ?? null;
  let tip = shot.pos.clone();
  for (let f = 0; shot.alive && f < FLIGHT; f++) {
    tip = shot.pos.clone().add(shot.vel.clone().setLength(ARROW / 2));
    await lab.step(1, () => letGo(aim));
    await film();
  }
  const last = shot.pos.clone();
  // (its own, on its line: a neighbour of the fan's may stick where this one is stopped by the fence)
  const way = shot.vel.clone().normalize();
  const offItsLine = (at: Vec3) => at.clone().sub(tip).cross(way).length();
  const stuck = spentPoints().find(
    arrow => !spent.has(arrow.p) && arrow.tip.distanceTo(tip) < 2.5 && offItsLine(arrow.tip) < 0.12
  );
  if (stuck) return contactOf(stuck);
  // (stopped by the fence: its middle was put where its point met it)
  return last.add(shot.vel.clone().setLength(ARROW / 2));
}

/** One of the hero's drawn shots on its key. */
interface Bow { key: SkillKey; def: SkillDef }

function drawnShots(wanted: string[]): Bow[] {
  const names = wanted.map((name) => name.toLowerCase());
  const bows: Bow[] = [];
  for (const key of SKILL_KEYS) {
    const def = G.player.skillAt(key)?.def;
    if (!def?.draw || bows.some(bow => bow.def.impl === def.impl)) continue;
    if (!names.length || names.includes(def.impl.toLowerCase()) || names.includes(def.name.toLowerCase()))
      bows.push({ key, def });
  }
  return bows;
}

/** One shot drawn over `test`, read and loosed. */
async function shoot(
  lab: Lab,
  bow: Bow,
  test: Case,
  view: ViewMode,
  options: BowAimOptions,
  moments: Pictured[]
): Promise<Reading | null> {
  const hero = G.player;
  let filmed = 0;
  const film = async (): Promise<void> => {
    if (options.film && filmed++ % FILM_EVERY === 0) moments.push(await lab.screenNow(`${view}-${moments.length}`));
  };
  // (the last shot over and its next arrow on the string: drawn sooner, the old cast was read for the new one)
  await lab.until(() => !hero.casting && !G.projectiles.length, 240, 'the last shot never ended', () => letGo(test.at));
  clearUp(hero);
  clearSpent();
  hero.place(test.from, heading(test.from, test.at));
  settleCamera(test.from);
  await lab.step(6, () => letGo(test.at));
  clearUp(hero);
  const before = new Set<unknown>(G.projectiles);
  await drawAt(lab, test.at, bow.key);
  // (a few frames more, held: the body has turned to its aim)
  const held = () => ({
    ...letGo(test.at),
    m0: bow.key === 'mouse0',
    m2: bow.key === 'mouse2',
    keys: bow.key.startsWith('mouse') ? [] : [bow.key],
  });
  await lab.step(12, held);
  for (let f = 0; options.film && f < FILM_HOLD; f++) {
    await lab.step(1, held);
    await film();
  }
  if (options.canary) showLaser(turnedAside(laserPaths()));
  const paths = laserPaths();
  if (hero.casting?.skill.def.impl !== bow.def.impl || hero.casting.fired) return null;
  const middle = Math.floor(paths.length / 2);
  const path = paths[middle];
  if (!path) return null;
  const camera = G.camera.clone();
  const mark = pixel(aimOnScreen(test.at));
  const start = path.pts[0].clone();
  const end = (path.end ?? path.pts[path.pts.length - 1]).clone();
  if (options.pictures) moments.push(await lab.screenNow(`${view}: ${test.name}, ${bow.def.name}`));
  const landed = await landingOf(lab, test.at, middle, before, film);
  if (!landed) return null;
  for (let f = 0; options.film && f < TRAIL_FADES; f++) {
    await lab.step(1, () => letGo(test.at));
    await film();
  }
  if (options.pictures) {
    // (its trail and the line faded: they hid where it stands)
    await lab.step(TRAIL_FADES, () => letGo(test.at));
    moments.push(await lab.screenNow(`${view}: ${test.name}, ${bow.def.name}, landed`));
  }
  return {
    line: pixel(end, camera).distanceTo(mark),
    arrow: pixel(landed, camera).distanceTo(mark),
    apart: pixel(end, camera).distanceTo(pixel(landed, camera)),
    turned: between(heading(start, end), heading(start, test.at)),
    short: Math.hypot(end.x - test.at.x, end.z - test.at.z),
  };
}

/** Whether a shot from above was stopped before what it was aimed at: only its way is held to the pointer then. */
const stops = (view: ViewMode, test: Case): boolean => view === 'top' && test.name.includes('past');

/** Whether a shot from above ended in the near face of the thick prop the
 * pointer is on, going straight at it: the pointer
 *  lies on the prop's top or back, 20 to 33 px from the face its arrow can reach (the same on main). */
const inItsFace = (view: ViewMode, test: Case, reading: Reading): boolean => view === 'top' && test.round !== undefined
  && reading.short <= test.round && reading.turned <= TURNED;

/** What is wrong with a reading. */
function faults(reading: Reading, view: ViewMode, stopped: boolean): string[] {
  const most = view === 'top' ? APART_ABOVE : APART;
  const wrong: string[] = [];
  if (!stopped && reading.line > most) wrong.push(`the line ends ${reading.line.toFixed(0)} px off the aim`);
  if (!stopped && reading.arrow > most) wrong.push(`the arrow stops ${reading.arrow.toFixed(0)} px off the aim`);
  if (reading.apart > APART) wrong.push(`the arrow stops ${reading.apart.toFixed(0)} px off the line's end`);
  if (stopped && reading.turned > TURNED)
    wrong.push(`the shot leaves ${reading.turned.toFixed(1)} degrees off the pointer`);
  return wrong;
}

/** Every drawn shot over every case in every view. */
export async function measureBowAim(lab: Lab, options: BowAimOptions): Promise<Report> {
  if (options.arena && G.arena.biome !== options.arena) G.arena.setBiome(options.arena);
  await lab.setup(options.fixture);
  if (!options.arena) {
    await toLobby(lab);
    toggleMenuStowed(true);
    await lab.until(() => YARD_DUMMIES.every(([x, z]) => G.enemies.some((foe) => foe.meter && !foe.invulnerable
      && Math.hypot(foe.pos.x - x, foe.pos.z - z) < 0.3)), 200, 'the yard\'s dummies never rose');
  }
  const bows = drawnShots(options.skills);
  if (!bows.length)
    throw new Error(`lab: bowaim: no drawn shot of the ${G.player.cls.id}'s named ${options.skills.join(', ')}`);
  const cases = (options.arena ? arenaCases() : yardCases()).filter(
    test => !options.only.length || options.only.some(part => test.name.includes(part))
  );
  const lines: string[] = [];
  const problems: string[] = [];
  const moments: Pictured[] = [];
  let caught = 0;
  let read = 0;
  for (const view of options.views) {
    await lab.useView(view);
    for (const bow of bows) {
      lines.push(
        `${view}, ${
          bow.def.name
        }: px from the aim to the line's end, to the arrow; between the two; degrees off the aim`
      );
      for (const test of cases) {
        if (test.views && !test.views.includes(view)) continue;
        const name = `${view}, ${bow.def.name} at the ${test.name}`;
        const reading = await shoot(lab, bow, test, view, options, moments);
        if (!reading) {
          problems.push(`${name}: no line or no arrow`);
          continue;
        }
        const wrong = faults(reading, view, stops(view, test) || inItsFace(view, test, reading));
        read++;
        if (wrong.length) caught++;
        lines.push(
          `  ${test.name.padEnd(28)} ` +
          `${[reading.line, reading.arrow, reading.apart].map(px => px.toFixed(1).padStart(7)).join(' ')}` +
            ` ${reading.turned.toFixed(2).padStart(6)}` +
            `${test.round ? `  ${reading.short.toFixed(2)} m from its middle, ${test.round.toFixed(2)} round` : ''}` +
            `${wrong.length ? '  <' : ''}`
        );
        if (!options.canary) problems.push(...wrong.map(what => `${name}: ${what}`));
      }
    }
  }
  lines.push(`${read - caught} of ${read} agree`);
  if (options.canary && caught < read)
    problems.push(`canary: the line turned aside passed ${read - caught} of ${read} readings`);
  if (!options.arena) toggleMenuStowed(false);
  return { text: lines.join('\n'), problems, moments };
}
