// The ranger's Moonleap (tools/lab `moonleap`; src/combat/skills/moonleap.ts): the leap cast as the player casts it
// (key 3 held over a landing point, let go), Nockshots loosed through the float at a pack of husks under her way, as
// a player taps them, the aim on the nearest husk's head. It measures how long she is aloft and how high her body
// goes, where she lands against where she aimed (inside the arena, on no prop), the headshot mark over a husk while
// she floats, every shot loosed aloft becoming a moon arrow (no plain arrow in flight) and each arrow that struck a
// head, and two blows tried halfway through the float: a husk's strike must miss her, a bolt must land. `--canary`
// takes her aloft state away each frame she floats, as a leap that forgot it would: the strike lands, no mark shows,
// and her shots fly as plain arrows, each of which the checks must catch.
import { Vec3 } from './sceneApi.ts';
import type { Clip, Fixture, Frame, Lab, Pictured, Report } from './lab';
import type { Enemy } from '../../../src/entities/enemy';
import type { Projectile } from '../../../src/combat/projectiles';
import { G } from '../../../src/state';
import { hurtPlayer, setLogSink, type LoggedHit } from '../../../src/combat/damage';
import { aloftOf, setAloft } from '../../../src/combat/aloft';
import { inObstacle } from '../../../src/world/collision';
import { buildHotbar } from '../../../src/ui/hud';
import { bindKnown, pressing, skillNamed } from './cast';

export interface MoonleapOptions {
  fixture: Fixture;
  /** the leap pictured as the player sees it: a strip of its moments and the mark close up */
  pictures: boolean;
  /** take her aloft state away each frame she floats: the checks must catch it */
  canary: boolean;
}

/** where she stands (x, z) and the way she faces (rad): off the dais, clear of props (as `snarebloom`'s) */
const SPOT: [number, number] = [-11, -12];
const FACING = Math.PI / 2;
/** how far ahead she aims to land (m) */
const LAND_AHEAD = 16;
/** the husks under her way: how far ahead and how far to her left each stands (m) */
const PACK: [number, number][] = [[7, 2.5], [10, -2.5], [13, 2]];
/** frames the key is held before it's let go (the preview shown), and the most a leap is followed (frames) */
const AIM_FRAMES = 12;
const FOLLOW_FRAMES = 420;
const RISE_FRAMES = 180;
/** a shot's tap through the float: held this long, then let go for `REST` frames (a tap well past its least draw) */
const DRAW_FRAMES = 18;
const REST_FRAMES = 3;
/** the float's share at which the blows are tried, and their size (well under her life) */
const BLOWS_AT = 0.5;
const BLOW = 40;
/** what the leap must come to: its time aloft within this of the skill's (s), its top over this (m) */
const AIR_SLACK = 0.25;
const LEAST_TOP = 4;
/** the float's shares pictured in the strip */
const STRIP = [0.04, 0.25, 0.5, 0.75, 0.97];
/** a foe's life: past every arrow */
const LIVING = 1e6;

const frameTime = (): number => window.__labClock.frame / 1000;

/** What one leap came to. */
interface Leap {
  airtime: number;
  top: number;
  landing: Vec3;
  aimed: Vec3;
  marked: number;
  loosed: number;
  plain: number;
  heads: number;
  hits: number;
  strike: number;
  bolt: number;
  moments: Pictured[];
}

/** The point `ahead` m before her and `across` m to her left. */
function before(ahead: number, across = 0): Vec3 {
  const way = new Vec3(Math.sin(FACING), 0, Math.cos(FACING));
  const left = new Vec3(way.z, 0, -way.x);
  return new Vec3(SPOT[0], 0, SPOT[1]).addScaledVector(way, ahead).addScaledVector(left, across);
}

/** The husks risen on their spots, kept from moving, striking and dying. */
async function standPack(lab: Lab): Promise<{ foe: Enemy; spot: Vec3 }[]> {
  const pack = PACK.map(([ahead, across]) => {
    const spot = before(ahead, across);
    return { foe: lab.spawnFoe('husk', spot), spot };
  });
  await lab.until(() => pack.every((one) => one.foe.spawning <= 0), RISE_FRAMES, 'the husks never rose');
  return pack;
}

function holdPack(pack: { foe: Enemy; spot: Vec3 }[]): void {
  for (const one of pack) {
    one.foe.pos.set(one.spot.x, one.foe.pos.y, one.spot.z);
    one.foe.cd = 99;
    one.foe.life = LIVING;
  }
}

/** The living husk nearest the point under her: the one she shoots at. */
function nearestFoe(pack: { foe: Enemy }[]): Enemy {
  const at = G.player.pos;
  const byNear = (a: Enemy, b: Enemy) => a.pos.distanceTo(at) - b.pos.distanceTo(at);
  return pack.map((one) => one.foe).filter((foe) => foe.alive).sort(byNear)[0];
}

/** The point of a foe's body the aim is put on: its head as drawn. */
function headAim(foe: Enemy): Vec3 {
  const head = foe.model.joints?.head ?? foe.model.head;
  if (!head) return foe.pos.clone().setY(foe.height * 0.9);
  const out = new Vec3();
  head.getWorldPosition(out);
  return out;
}

/** Whether the headshot mark shows over a foe this frame. */
function markShown(): boolean {
  const mark = G.scene.getObjectByName('moonleap-mark');
  return !!mark && mark.visible && !!mark.userData.foe;
}

/** The frame's input through the float: a Nockshot tapped at the nearest husk's head, as a player taps it (in the
 *  close views the crosshair turned onto it too, as a player turns it: the mouse alone aims from above). */
function shooting(frame: number, foe: Enemy, close: boolean): Frame {
  const aim = headAim(foe);
  const held = frame % (DRAW_FRAMES + REST_FRAMES) < DRAW_FRAMES;
  return close ? { m0: held, aim, sight: aim } : { m0: held, aim };
}

/** Her life after a blow of `attack` tried on her, and put back. */
function blowTaken(foe: Enemy, attack: 'strike' | 'bolt'): number {
  const hero = G.player;
  const before = hero.life;
  const taken = hurtPlayer(hero, BLOW, 'physical', foe.pos, { foe, attack });
  hero.life = before;
  return taken;
}

/** Her arrows in flight that the bow sent as plain arrows (none while every shot aloft is a moon arrow). */
const plainArrows = (seen: Set<Projectile>): Projectile[] =>
  G.projectiles.filter((shot) => shot.alive && shot.by === G.player && !seen.has(shot));

/** The bar's middle along the screen's foot, magnified: Moonleap's slot and its cooldown. */
function barMiddle(): Clip {
  const height = Math.round(innerHeight * 0.24);
  const x = Math.round(innerWidth * 0.3);
  return { x, y: innerHeight - height, width: Math.round(innerWidth * 0.7) - x, height, magnify: 2 };
}

/** One leap cast and followed, as the player casts it. */
async function leap(lab: Lab, options: MoonleapOptions): Promise<Leap> {
  G.arena.restoreProps();
  await lab.setup({ ...options.fixture, at: SPOT, facing: FACING, nocked: true });
  // (the set-up builds the hero afresh: the one before it is gone)
  const hero = G.player;
  bindKnown('moonleap');
  // (the bar built again, as the loadout book's binding does: bound under it, key 3 still showed Snarebloom's face)
  buildHotbar(G.player);
  const skill = skillNamed('moonleap');
  const pack = await standPack(lab);
  hero.energy = hero.stats.maxEnergy;
  const aimed = before(LAND_AHEAD);
  await lab.step(AIM_FRAMES, () => pressing(skill.key, aimed, true), () => holdPack(pack));
  await lab.step(1, () => pressing(skill.key, aimed, false), () => holdPack(pack));
  // (an aimed skill is cast as the release is read, a frame or two on)
  for (let wait = 0; wait < 4 && !aloftOf(hero) && !hero.dash; wait++) {
    await lab.step(1, () => ({ aim: aimed }), () => holdPack(pack));
  }
  if (!aloftOf(hero) && !options.canary) {
    const bound = hero.skillAt(skill.key)?.def.impl ?? 'nothing';
    throw new Error(`lab: moonleap: let go, she never left the ground (key ${skill.key}: ${bound}, energy `
      + `${hero.energy.toFixed(0)}, cooldown ${hero.cooldownLeft(skill.def.impl).toFixed(2)}, dash ${!!hero.dash}, `
      + `casting ${hero.casting?.skill.def.impl ?? 'nothing'})`);
  }
  const heads: LoggedHit[] = [];
  setLogSink((hit) => { if (hit.dealt && hit.head) heads.push(hit); });
  const result: Leap = {
    airtime: 0, top: 0, landing: hero.pos.clone(), aimed, marked: 0, loosed: 0, plain: 0, heads: 0, hits: 0,
    strike: -1, bolt: -1, moments: [],
  };
  const duration = skill.def.duration ?? 4;
  const seen = new Set<Projectile>(G.projectiles);
  const strip = [...STRIP];
  const close = (options.fixture.view ?? 'top') !== 'top';
  const missiles = skill.def.missiles ?? 0;
  let owed = missiles;
  try {
    for (let frame = 0; frame < FOLLOW_FRAMES; frame++) {
      if (options.canary) setAloft(hero, null);
      const foe = nearestFoe(pack);
      await lab.step(1, () => shooting(frame, foe, close), () => holdPack(pack));
      const airborne = !!hero.dash && result.airtime < duration;
      if (!airborne && frame > 2) break;
      result.airtime += frameTime();
      result.top = Math.max(result.top, hero.model.root.position.y);
      if (markShown()) result.marked++;
      // (her moon arrows are what her leap's count has spent; a plain arrow counts only while moon arrows were owed:
      // past her last, a shot aloft is a plain arrow as it should be)
      const left = aloftOf(hero)?.arrows ?? owed;
      result.loosed = missiles - Math.min(left, missiles);
      for (const shot of plainArrows(seen)) {
        seen.add(shot);
        if (owed > 0) result.plain++;
      }
      owed = left;
      const share = result.airtime / duration;
      if (result.strike < 0 && share >= BLOWS_AT) {
        result.strike = blowTaken(foe, 'strike');
        result.bolt = blowTaken(foe, 'bolt');
      }
      if (options.pictures && strip.length && share >= strip[0]) {
        const at = strip.shift()!;
        result.moments.push(lab.picture(`leap at ${Math.round(at * 100)}%`, ['top', 'third']));
        // (the float's middle as the player sees it, in the run's view and the page's UI over it: the mark)
        if (at === BLOWS_AT) {
          result.moments.push(await lab.screen('the float on screen'));
          result.moments.push(await lab.screen('the skill bar in the float', [], barMiddle()));
        }
      }
    }
    // (the landing's hold out, so where she stands is where she landed)
    await lab.until(() => !hero.dash, 120, 'she never came out of the leap', () => ({ aim: aimed }));
  } finally {
    setLogSink(null);
  }
  result.landing = hero.pos.clone();
  result.heads = heads.length;
  result.hits = heads.filter((hit) => hit.dealt && hit.skill.impl === 'nockShot').length;
  if (options.pictures) result.moments.push(lab.picture('landed', ['top', 'third']));
  return result;
}

/** What the leap must have done, each a line saying so when it didn't. */
function leapProblems(found: Leap, options: MoonleapOptions, range: number, duration: number): string[] {
  const problems: string[] = [];
  const arena = G.arena.radius;
  const flat = (point: Vec3) => Math.hypot(point.x, point.z);
  if (Math.abs(found.airtime - duration) > AIR_SLACK) {
    problems.push(`aloft ${found.airtime.toFixed(2)} s, not its ${duration} s`);
  }
  if (found.top < LEAST_TOP) problems.push(`her top ${found.top.toFixed(2)} m, under ${LEAST_TOP} m`);
  if (flat(found.landing) > arena) problems.push('she landed outside the arena');
  if (inObstacle(found.landing, G.player.radius)) problems.push('she landed in a prop');
  const reach = found.landing.distanceTo(new Vec3(SPOT[0], found.landing.y, SPOT[1]));
  if (reach > range + 0.5) problems.push(`she landed ${reach.toFixed(1)} m off, past her ${range} m`);
  if (found.marked === 0) problems.push('the headshot mark never showed over a husk while she floated');
  if (found.plain > 0) problems.push(`${found.plain} shots aloft flew as plain arrows, not moon arrows`);
  if (found.heads === 0) problems.push('no moon arrow struck a head');
  if (found.strike !== 0) problems.push(`a husk's strike landed on her aloft (${found.strike.toFixed(0)})`);
  if (!(found.bolt > 0)) problems.push('a bolt missed her aloft: bolts must still reach her');
  return options.canary ? [] : problems;
}

/** `lab moonleap`: the leap cast, followed and judged (and with `--canary`, its fault caught). */
export async function moonleap(lab: Lab, options: MoonleapOptions): Promise<Report> {
  const found = await leap(lab, options);
  const def = skillNamed('moonleap').def;
  const range = def.range ?? 0;
  const duration = def.duration ?? 0;
  const missed = leapProblems(found, { ...options, canary: false }, range, duration);
  const landedOff = found.landing.distanceTo(found.aimed.clone().setY(found.landing.y));
  const text = [
    `aloft ${found.airtime.toFixed(2)} s (its ${duration} s), her body's top ${found.top.toFixed(2)} m`,
    `landed ${landedOff.toFixed(2)} m from where she aimed, ${found.landing.distanceTo(
      new Vec3(SPOT[0], found.landing.y, SPOT[1])).toFixed(1)} m from where she sprang (her reach ${range} m)`,
    `the mark over a husk ${found.marked} frames of the float`,
    `moon arrows loosed ${found.loosed}, plain arrows while moon arrows were owed ${found.plain}, headshots ${found.heads}`,
    `halfway: a husk's strike took ${found.strike.toFixed(0)}, a bolt ${found.bolt.toFixed(0)}`,
  ];
  if (!options.canary) return { text: text.join('\n'), problems: missed, moments: found.moments };
  // (the canary: each fault it plants must be among what the checks name)
  const wanted = ['strike landed', 'mark never showed', 'plain arrows'];
  const caught = wanted.filter((fault) => missed.some((line) => line.includes(fault)));
  const problems = wanted.filter((fault) => !caught.includes(fault)).map((fault) => `canary missed: ${fault}`);
  text.push(`canary: caught ${caught.length} of ${wanted.length} (${missed.join('; ')})`);
  return { text: text.join('\n'), problems, moments: found.moments };
}
