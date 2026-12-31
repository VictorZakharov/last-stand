// The ranger's Moonleap (tools/lab `moonleap`; src/combat/skills/moonleap.ts): the leap cast as the player casts it
// (key 3 held over a landing point, let go), Nockshots loosed through the float at a pack of husks under her way, as
// a player taps them, the aim on the nearest husk's head. It measures how long she is aloft and how high her body
// goes, where she lands against where she aimed (inside the arena, on no prop), the headshot mark over a husk while
// she floats, every shot loosed aloft becoming a moon arrow (no plain arrow in flight) and each arrow that struck a
// head, and two blows tried halfway through the float: a husk's strike must miss her, a bolt must land; and the
// owner's recorded sounds as WebAudio is asked to play them, each at its moment (`moonleapSounds.ts`). `--canary`
// leaps twice: once taking her aloft state away each frame she floats, as a leap that forgot it would (the strike
// lands, no mark shows, her shots fly as plain arrows), and once with the sounds' faults planted (the headshot late,
// the float never stopped, the mark heard every frame), each of which the checks must catch.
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
import {
  ClipTap, clipsIn, plantSoundFaults, soundProblems, soundsLine, SOUND_FAULTS, type LeapMoments,
} from './moonleapSounds';

/** Cast and landing setup for the ranger’s Moonleap. */
export interface MoonleapOptions {
  fixture: Fixture;
  /** the leap pictured as the player sees it: a strip of its moments and the mark close up */
  pictures: boolean;
  /** leap with her aloft state taken away, then with the sounds' faults: the checks must catch each */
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
  bowLit: boolean;
  wake: boolean;
  lightLeft: boolean;
  loosed: number;
  plain: number;
  heads: number;
  hits: number;
  strike: number;
  bolt: number;
  moments: Pictured[];
  /** the clips that never came, what WebAudio was asked to play, and the moments it's held to */
  missing: string[];
  tap: ClipTap;
  times: LeapMoments;
}

/** A fault a leap is played with: her aloft state taken away, or the sounds' faults planted. */
type Fault = 'aloft' | 'sounds' | null;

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

/** The mark as drawn, frame by frame: the times it settled on a head (came, came back as it faded, or moved to
 *  another foe). */
class MarkWatch {
  settled = 0;
  private foe: unknown = null;
  private opacity = 0;
  private fading = true;

  read(): void {
    const mark = G.scene.getObjectByName('moonleap-mark');
    const drawn = mark as unknown as { material?: { opacity?: number } } | undefined;
    const opacity = markShown() ? (drawn?.material?.opacity ?? 0) : 0;
    const foe = opacity > 0 ? mark?.userData.foe : null;
    const fading = opacity < this.opacity || opacity === 0;
    if (foe && (foe !== this.foe || (this.fading && !fading))) this.settled++;
    this.foe = foe ?? this.foe;
    this.opacity = opacity;
    this.fading = fading;
  }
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
async function leap(lab: Lab, options: MoonleapOptions, fault: Fault): Promise<Leap> {
  G.arena.restoreProps();
  await lab.setup({ ...options.fixture, at: SPOT, facing: FACING, nocked: true });
  // (the set-up builds the hero afresh: the one before it is gone)
  const hero = G.player;
  // Keep the retired leap playable only in its own lab, like Hedgeward.
  const { MOONLEAP } = await import('../../../src/data/retired');
  const { SKILL_IMPLS } = await import('../../../src/combat/skills/index');
  hero.known.set('moonleap', { def: MOONLEAP, impl: SKILL_IMPLS.moonleap });
  bindKnown('moonleap');
  // (the bar built again, as the loadout book's binding does: bound under it, key 3 still showed Snarebloom's face)
  buildHotbar(G.player);
  const skill = skillNamed('moonleap');
  // (bound, the hero has the skill: its clips fetched, as the game fetches them, before she leaps)
  const missing = await clipsIn();
  const pack = await standPack(lab);
  plantSoundFaults(fault === 'sounds');
  const tap = new ClipTap();
  const times: LeapMoments = { cast: -1, landed: -1, loosed: 0, marks: 0, heads: [] };
  const marks = new MarkWatch();
  try {
    return await followLeap(lab, options, fault, { hero, skill, pack, missing, tap, times, marks });
  } finally {
    tap.remove();
    plantSoundFaults(false);
  }
}

/** What a leap is followed with. */
interface Following {
  hero: typeof G.player;
  skill: ReturnType<typeof skillNamed>;
  pack: { foe: Enemy; spot: Vec3 }[];
  missing: string[];
  tap: ClipTap;
  times: LeapMoments;
  marks: MarkWatch;
}

/** The leap cast and followed to her landing. */
async function followLeap(lab: Lab, options: MoonleapOptions, fault: Fault, following: Following): Promise<Leap> {
  const { hero, skill, pack, missing, tap, times, marks } = following;
  // (the moments by the game's clock: she's aloft from the cast's frame and down on the frame her aloft state goes)
  const noteMoments = (): void => {
    if (times.cast < 0 && aloftOf(hero)) times.cast = G.time;
    else if (times.cast >= 0 && times.landed < 0 && !aloftOf(hero)) times.landed = G.time;
  };
  hero.energy = hero.stats.maxEnergy;
  const aimed = before(LAND_AHEAD);
  await lab.step(AIM_FRAMES, () => pressing(skill.key, aimed, true), () => holdPack(pack));
  await lab.step(1, () => pressing(skill.key, aimed, false), () => holdPack(pack));
  // (an aimed skill is cast as the release is read, a frame or two on)
  for (let wait = 0; wait < 4 && !aloftOf(hero) && !hero.dash; wait++) {
    await lab.step(1, () => ({ aim: aimed }), () => holdPack(pack));
  }
  noteMoments();
  if (!aloftOf(hero) && fault !== 'aloft') {
    const bound = hero.skillAt(skill.key)?.def.impl ?? 'nothing';
    throw new Error(`lab: moonleap: let go, she never left the ground (key ${skill.key}: ${bound}, energy `
      + `${hero.energy.toFixed(0)}, cooldown ${hero.cooldownLeft(skill.def.impl).toFixed(2)}, dash ${!!hero.dash}, `
      + `casting ${hero.casting?.skill.def.impl ?? 'nothing'})`);
  }
  const heads: LoggedHit[] = [];
  setLogSink((hit) => {
    if (!hit.dealt || !hit.head) return;
    heads.push(hit);
    times.heads.push(G.time);
  });
  const result: Leap = {
    bowLit: false, wake: false, lightLeft: false,
    airtime: 0, top: 0, landing: hero.pos.clone(), aimed, marked: 0, loosed: 0, plain: 0, heads: 0, hits: 0,
    strike: -1, bolt: -1, moments: [], missing, tap, times,
  };
  const duration = skill.def.duration ?? 4;
  const seen = new Set<Projectile>(G.projectiles);
  const strip = [...STRIP];
  const close = (options.fixture.view ?? 'top') !== 'top';
  const missiles = skill.def.missiles ?? 0;
  let owed = missiles;
  try {
    for (let frame = 0; frame < FOLLOW_FRAMES; frame++) {
      if (fault === 'aloft') setAloft(hero, null);
      const foe = nearestFoe(pack);
      // Aim back at the landing after the last moon arrow. A queued ordinary shot can
      // also hit a head, but has no Moonleap impact clip to match its timestamp.
      await lab.step(1, () => owed ? shooting(frame, foe, close) : { aim: aimed }, () => holdPack(pack));
      noteMoments();
      marks.read();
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
        result.bowLit = !!G.scene.getObjectByName('moonleap-bow')?.visible;
        result.wake = !!G.scene.getObjectByName('moonleap-trail')?.visible;
        result.strike = blowTaken(foe, 'strike');
        result.bolt = blowTaken(foe, 'bolt');
      }
      if (options.pictures && !fault && strip.length && share >= strip[0]) {
        const at = strip.shift()!;
        result.moments.push(lab.picture(`leap at ${Math.round(at * 100)}%`, hero.eyes ? ['eyes'] : ['top', 'third']));
        // (the float's middle as the player sees it, in the run's view and the page's UI over it: the mark)
        if (at === BLOWS_AT) {
          if (!hero.eyes)
            result.moments.push(
              lab.picture('moonlit bow', ['leftHigh', 'rightHigh'], [], { focus: 'hips', distance: 6 })
            );
          result.moments.push(await lab.screen('the float on screen'));
          result.moments.push(await lab.screen('the skill bar in the float', [], barMiddle()));
        }
      }
    }
    // (the landing's hold out, so where she stands is where she landed)
    await lab.until(() => {
      noteMoments();
      return !hero.dash;
    }, 120, 'she never came out of the leap', () => ({ aim: aimed }));
  } finally {
    setLogSink(null);
  }
  result.landing = hero.pos.clone();
  result.lightLeft = !!(G.scene.getObjectByName('moonleap-bow') || G.scene.getObjectByName('moonleap-trail'));
  result.heads = heads.length;
  result.hits = heads.filter((hit) => hit.dealt && hit.skill.impl === 'nockShot').length;
  times.loosed = result.loosed;
  times.marks = marks.settled;
  if (options.pictures && !fault) result.moments.push(lab.picture('landed', hero.eyes ? ['eyes'] : ['top', 'third']));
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
  if (!found.bowLit) problems.push('the bow was dark at the top of the leap');
  if (found.wake !== (options.fixture.view !== 'first')) problems.push('wrong visibility of the trail for this view');
  if (found.lightLeft) problems.push('Moonleap light remained after landing');
  if (found.plain > 0) problems.push(`${found.plain} shots aloft flew as plain arrows, not moon arrows`);
  if (found.heads === 0) problems.push('no moon arrow struck a head');
  if (found.strike !== 0) problems.push(`a husk's strike landed on her aloft (${found.strike.toFixed(0)})`);
  if (!(found.bolt > 0)) problems.push('a bolt missed her aloft: bolts must still reach her');
  if (found.missing.length) problems.push(`the recorded sounds never came: ${found.missing.join(', ')}`);
  else problems.push(...soundProblems(found.tap, found.times));
  return options.canary ? [] : problems;
}

/** The faults a canary leap plants, and whether the checks named each: its line and what it missed. */
function caughtBy(missed: string[], wanted: string[], what: string): { line: string; problems: string[] } {
  const caught = wanted.filter((fault) => missed.some((line) => line.includes(fault)));
  const problems = wanted.filter((fault) => !caught.includes(fault)).map((fault) => `canary missed: ${fault}`);
  return { line: `canary, ${what}: caught ${caught.length} of ${wanted.length} (${missed.join('; ')})`, problems };
}

/** `lab moonleap`: the leap cast, followed and judged (and with `--canary`, its fault caught). */
export async function moonleap(lab: Lab, options: MoonleapOptions): Promise<Report> {
  const found = await leap(lab, options, null);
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
    `bow lit ${found.bowLit}, trail visible ${found.wake}, light remaining after landing ${found.lightLeft}`,
    `moon arrows loosed ${found.loosed}, plain arrows while moon arrows were owed ${found.plain}, headshots ` +
    `${found.heads}`,
    `halfway: a husk's strike took ${found.strike.toFixed(0)}, a bolt ${found.bolt.toFixed(0)}`,
    soundsLine(found.tap, found.times),
  ];
  if (!options.canary) return { text: text.join('\n'), problems: missed, moments: found.moments };
  // (the canaries: each fault a leap plants must be among what the checks name)
  const judged = (leapt: Leap) => leapProblems(leapt, { ...options, canary: false }, range, duration);
  const aloft = caughtBy(
    judged(await leap(lab, options, 'aloft')),
    ['strike landed', 'mark never showed', 'plain arrows'],
    'her aloft state taken'
  );
  const sounds = caughtBy(judged(await leap(lab, options, 'sounds')), SOUND_FAULTS, "the sounds' faults");
  text.push(aloft.line, sounds.line);
  return {
    text: text.join('\n'),
    problems: [...missed, ...aloft.problems, ...sounds.problems],
    moments: found.moments,
  };
}
