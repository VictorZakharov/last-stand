// Reaver's Return's flight (tools/lab `reaversreturn`; src/combat/skills/reaversReturn.ts): the warrior's weapon thrown
// at foes stood along the way it will fly, and followed frame by frame until he catches it. A husk where it passes
// going out, a husk where it passes coming back and a boss (the Hollow Colossus) at its far end are held where they
// stand, and a husk behind him off its way: each is counted as struck by its life dropping. The husks must be struck
// once, the boss twice (out and back: big enough to be in its way both ways, and its two cuts a moment apart), the one
// behind never. The weapon must fly out most of its reach and come home to his hand, his blade's skills (Rending
// Cleave on the left button) refused while it flies, and Continue must leave its minute's cooldown running.
// `--canary` lets Rending Cleave through while the weapon flies (its `blade` flag off), which must be caught.
import { Vec3 } from './sceneApi.ts';
import type { Lab, Pictured, Report } from './lab';
import type { Enemy } from '../../../src/entities/enemy';
import type { EnemyId } from '../../../src/data/enemies';
import type { HeldStyle, SkillKey } from '../../../src/types';
import { G } from '../../../src/state';
import { bossAt } from './boss';
import { bindKnown, pressing, skillNamed } from './cast';
import { fitReach, handOf, pathAt } from '../../../src/combat/skills/reaversReturn';

export interface ReaversReturnOptions {
  /** plant the fault the checks must catch: Rending Cleave let through while the weapon flies */
  canary: boolean;
  /** how he holds his weapons as he throws one */
  gear: HeldStyle;
  /** the game's tunable values set before the set-up (`--tune`) */
  tune?: Record<string, number[]>;
}

/** where he stands (x, z) and the way he faces (rad), and how far ahead the throw is aimed (m) */
const SPOT: [number, number] = [0, 12];
const FACING = Math.PI;
const AIM_AHEAD = 8;
/** each foe stood: its label, kind, the share of the flight's time it's stood at (none: behind him), how often it must
 *  be struck */
const STANDS: { label: string; kind: EnemyId; at: number | null; struck: number }[] = [
  { label: 'husk on the way out', kind: 'husk', at: 0.2, struck: 1 },
  { label: 'husk on the way back', kind: 'husk', at: 0.8, struck: 1 },
  { label: 'the Colossus at its far end', kind: 'colossus', at: 0.5, struck: 2 },
  { label: 'husk behind him', kind: 'husk', at: null, struck: 0 },
];
/** how far behind him the foe off its way stands (m) */
const BEHIND = 4;
/** a foe's life: past every cut, so a drop is read each time */
const LIVING = 1e6;
/** frames for the foes to rise, and the most the throw, the flight and the catch may take */
const RISE_FRAMES = 180;
const FLIGHT_FRAMES = 240;
/** the shortest share of the skill's range it must fly out to, and how near his hand it must be caught (m) */
const FLIES_OUT = 0.8;
const CAUGHT_NEAR = 0.6;
/** the frame after the cast's end Rending Cleave's key is pressed, while the weapon flies */
const CLEAVE_AFTER = 6;
/** the shares of the flight it's pictured at from above */
const PICTURED_AT = [0.25, 0.5, 0.75];

/** A foe stood along the flight, and the frames it was struck in. */
interface Stood {
  label: string;
  foe: Enemy;
  spot: Vec3;
  struck: number;
  hits: number[];
}

/** What the flight did, frame by frame. */
interface Flight {
  frames: number;
  /** the furthest the weapon flew from where he stands, on the ground (m) */
  furthest: number;
  /** how far from his hand it was in its last frame before he caught it (m), -1 never caught */
  caughtFrom: number;
  /** the frame it left his hand, and the frame he caught it */
  thrownAt: number;
  caughtAt: number;
  /** what he was casting as Rending Cleave's key was pressed mid-flight (none: nothing) */
  pressedCast: string;
  pressedWhileOut: boolean;
  moments: Pictured[];
}

/** The point `ahead` m before him. */
function before(ahead: number): Vec3 {
  return G.player.pos.clone().setY(0).add(new Vec3(Math.sin(FACING) * ahead, 0, Math.cos(FACING) * ahead));
}

/** Where each foe stands: along the flight the skill will fly from where he stands, or behind him. */
function spotOf(at: number | null, from: Vec3, dir: Vec3, reach: number): Vec3 {
  if (at === null) return from.clone().addScaledVector(dir, -BEHIND).setY(0);
  return pathAt(at, from, dir, reach, new Vec3()).setY(0);
}

/** The foes risen along the flight and behind him, held where they stand. */
async function standFoes(lab: Lab, aim: Vec3, range: number): Promise<Stood[]> {
  const from = G.player.pos.clone();
  const dir = aim.clone().sub(from).setY(0).normalize();
  const reach = fitReach(from, dir, range);
  const stood: Stood[] = [];
  for (const stand of STANDS) {
    const spot = spotOf(stand.at, from, dir, reach);
    const foe = stand.kind === 'colossus' ? await bossAt(lab, 'colossus', 1, false) : lab.spawnFoe(stand.kind, spot);
    foe.pos.set(spot.x, foe.pos.y, spot.z);
    stood.push({ label: stand.label, foe, spot, struck: stand.struck, hits: [] });
  }
  await lab.until(() => stood.every((one) => one.foe.spawning <= 0), RISE_FRAMES, 'the foes never rose');
  hold(stood, -1);
  return stood;
}

/** Each foe held on its spot, kept from striking and dying; a drop in its life since the last frame noted. */
function hold(stood: Stood[], frame: number): void {
  for (const one of stood) {
    if (frame >= 0 && one.foe.life < LIVING) one.hits.push(frame);
    one.foe.pos.set(one.spot.x, one.foe.pos.y, one.spot.z);
    one.foe.cd = 99;
    one.foe.dazed = Math.max(one.foe.dazed, 1e4);
    one.foe.life = LIVING;
  }
}

/** The weapon in flight, if it's in the scene. */
function flying(): Vec3 | null {
  const node = G.scene.children.find((child) => child.name === 'reaversReturn');
  return node ? node.position.clone() : null;
}

/** The throw cast at the foes, and the flight followed frame by frame until he catches it. */
async function throwAndFollow(lab: Lab, options: ReaversReturnOptions, stood: Stood[], aim: Vec3): Promise<Flight> {
  const skill = skillNamed('reaversReturn');
  const cleave = skillNamed('mouse0');
  const flight: Flight = { frames: 0, furthest: 0, caughtFrom: -1, thrownAt: -1, caughtAt: -1, pressedCast: '',
    pressedWhileOut: false, moments: [] };
  const hero = G.player;
  await lab.step(1, () => pressing(skill.key, aim, true), () => hold(stood, 0));
  if (hero.casting?.skill.def.impl !== 'reaversReturn') throw new Error('lab: reaversreturn: the throw was never cast');
  // (the canary's fault: Rending Cleave let through while the weapon flies)
  const wasBlade = cleave.def.blade;
  if (options.canary) cleave.def.blade = false;
  try {
    flight.frames = await followFlight(lab, flight, stood, aim, skill.def.duration ?? 1, cleave.key);
  } finally {
    cleave.def.blade = wasBlade;
  }
  return flight;
}

/** The flight followed frame by frame from the cast until he catches it, Rending Cleave's key pressed meanwhile:
 *  the frames it took. */
async function followFlight(lab: Lab, flight: Flight, stood: Stood[], aim: Vec3, duration: number,
  cleaveKey: SkillKey): Promise<number> {
  const hero = G.player;
  const hand = new Vec3();
  let lastFrom = -1;
  let pressAt = -1;
  let pictured = 0;
  return lab.until(() => {
    const frame = ++flight.frames;
    hold(stood, frame);
    const at = flying();
    if (at && flight.thrownAt < 0) flight.thrownAt = frame;
    if (at) {
      flight.furthest = Math.max(flight.furthest, Math.hypot(at.x - SPOT[0], at.z - SPOT[1]));
      lastFrom = at.distanceTo(handOf(hero, hand));
      const share = (frame - flight.thrownAt) / (60 * duration);
      if (pictured < PICTURED_AT.length && share >= PICTURED_AT[pictured]) {
        flight.moments.push(lab.picture(`${(PICTURED_AT[pictured] * 100).toFixed(0)}% of its flight`, ['above'], [],
          { at: before(AIM_AHEAD), distance: 26 }));
        pictured++;
      }
      if (pressAt < 0 && !hero.casting) pressAt = frame + CLEAVE_AFTER;
      if (frame === pressAt) {
        flight.pressedCast = hero.casting?.skill.def.impl ?? '';
        flight.pressedWhileOut = !!flying();
      }
    } else if (flight.thrownAt >= 0 && flight.caughtAt < 0) {
      flight.caughtAt = frame;
      flight.caughtFrom = lastFrom;
    }
    return flight.caughtAt >= 0 && !hero.casting;
  }, FLIGHT_FRAMES, 'the weapon thrown and caught', (frame) => frame === pressAt - 1 ? pressing(cleaveKey, aim, true)
    : { aim });
}

/** Each foe judged by how often it was struck: a line, and its problems. */
function judgeFoes(stood: Stood[]): { lines: string[]; problems: string[] } {
  const lines = stood.map((one) => `  ${one.label}: struck ${one.hits.length} times`
    + (one.hits.length ? ` (frames ${one.hits.join(', ')})` : ''));
  const problems = stood.filter((one) => one.hits.length !== one.struck)
    .map((one) => `the ${one.label} was struck ${one.hits.length} times, not ${one.struck}`);
  return { lines, problems };
}

/** The flight judged: how far, where it was caught, what the press mid-flight cast. */
function judgeFlight(flight: Flight, range: number): { lines: string[]; problems: string[] } {
  const problems: string[] = [];
  if (flight.furthest < range * FLIES_OUT) {
    problems.push(`it flew out ${flight.furthest.toFixed(1)} m, under ${FLIES_OUT} of its ${range} m reach`);
  }
  if (flight.caughtAt < 0) problems.push('it was never caught');
  else if (flight.caughtFrom > CAUGHT_NEAR) problems.push(`it was caught ${flight.caughtFrom.toFixed(2)} m from his hand`);
  if (!flight.pressedWhileOut) problems.push('Rending Cleave\'s key was never pressed while it flew');
  if (flight.pressedCast === 'cleave') problems.push('Rending Cleave was cast while his weapon flew');
  const lines = [
    `  flew out ${flight.furthest.toFixed(1)} m of ${range}, from frame ${flight.thrownAt} to ${flight.caughtAt}; `
      + `caught ${flight.caughtFrom.toFixed(2)} m from his hand`,
    `  Rending Cleave pressed while it flew: ${flight.pressedCast ? `cast ${flight.pressedCast}` : 'nothing cast'}`,
  ];
  return { lines, problems };
}

/** Continue's rule for cooldowns (game/run.ts `startNextWave`) played on his: the throw's must still be running. */
function judgeCooldown(): { lines: string[]; problems: string[] } {
  const hero = G.player;
  const before = hero.cooldowns.get('reaversReturn') ?? 0;
  for (const id of [...hero.cooldowns.keys()]) {
    if (!hero.cls.skills.some((skill) => skill.impl === id && skill.keepsCooldown)) hero.cooldowns.delete(id);
  }
  const after = hero.cooldowns.get('reaversReturn') ?? 0;
  const problems = before > 0 && after === before ? [] : [`its cooldown ${before.toFixed(1)} s went to ${after} by Continue`];
  return { lines: [`  its cooldown ${before.toFixed(1)} s, after Continue ${after.toFixed(1)} s`], problems };
}

/** `lab reaversreturn`: the warrior's weapon thrown at foes along its flight, each counted as struck, and caught. */
export async function reaversReturn(lab: Lab, options: ReaversReturnOptions): Promise<Report> {
  if (G.player.cls.id !== 'warrior') throw new Error('lab: reaversreturn needs --class warrior');
  G.arena.restoreProps();
  await lab.setup({ at: SPOT, facing: FACING, view: 'top', gear: options.gear, tune: options.tune });
  bindKnown('reaversReturn');
  const range = skillNamed('reaversReturn').def.range ?? 0;
  const aim = before(AIM_AHEAD);
  const stood = await standFoes(lab, aim, range);
  G.player.energy = G.player.stats.maxEnergy;
  G.player.cooldowns.clear();
  const flight = await throwAndFollow(lab, options, stood, aim);
  const parts = [judgeFoes(stood), judgeFlight(flight, range), judgeCooldown()];
  const text = [`Reaver's Return thrown with ${options.gear} over ${flight.frames} frames:`,
    ...parts.flatMap((part) => part.lines)].join('\n');
  const problems = parts.flatMap((part) => part.problems);
  if (!options.canary) return { text, problems, moments: flight.moments };
  const caught = problems.some((problem) => problem.includes('Rending Cleave was cast'));
  return {
    text: `${text}\ncanary: Rending Cleave let through while it flies ${caught ? 'caught' : 'missed'}`,
    problems: caught ? [] : ['the canary\'s Rending Cleave let through while it flies went unseen'],
    moments: flight.moments,
  };
}
