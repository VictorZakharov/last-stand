// `lab village --only arrowsStayInYard`: an arrow loosed at each thing of the training yard stands in it (from
// Kenneth's
// play: "arrows don't stay on something, shields in training yard on some things, fence for example, arrow should
// stay"). The fence held every flight 8 cm short of its own wood, so an arrow at a rail, a post or a hung shield was
// gone there. One between the rails or over them flies on and stands in what's beyond (from Victor's: "no arrows
// disappear"), and strikes nothing out there. `canary` takes the fence's wood away from the arrows, which every shot at
// the fence must then miss.
import { Vec3 } from './sceneApi.ts';
import type { Lab, Pictured } from './lab';
import { G } from '../../../src/state';
import { YARD, worldToYard, yardClearance, yardToWorld } from '../../../src/data/village';
import { YARD_DRESSING as PLAN } from '../../../src/data/yardDressing';
import { CLASSES } from '../../../src/data/classes';
import { clearSpent, spentPoints } from '../../../src/fx/stuckArrows';
import { launchPitch, looseArrow, type BowDef } from '../../../src/combat/skills/ranger';
import { clearFenceWood } from '../../../src/world/yardFence';
import { groundHeight } from '../../../src/world/ground';
import { holdHour } from '../../../src/game/clock';
import { countedFrame } from './villageHallCull';
import { tileOf } from './hallGlow';
import type { LightsChecked } from './villageLights';

/** a point of the yard's own frame: across, up, along (m) */
type Point = [number, number, number];

/** Something shot at, and from where. */
interface Shot {
  name: string;
  at: Point;
  from: Point;
  /** how far its face stands from its middle (m), for a thick thing */
  thick?: number;
  /** the fence's own (what the canary takes away) */
  fence?: boolean;
  /** it goes by the fence's wood: it stands in the ground or in what else it meets past the fence */
  gap?: boolean;
  /** it's aimed at the open air under something: it flies on, and stands past there */
  open?: boolean;
}

/** how high an arrow leaves (m), how far off the thing it's loosed, and how fast (m/s) */
const HAND = 1.35;
const OFF = 4;
const SPEED = 45;
/** the frames an arrow is given to land, past which it's looked at again, and the most: one over the fence flies on */
const FLIGHT = 40;
const FLIGHT_MOST = 280;
/** how high under a thing's open middle is shot at (m) */
const UNDER = 0.25;
/** how far from where it was aimed an arrow may stand (m), and how far past the fence's line its point may be, but
 *  one that went by its wood */
const NEAR = 0.35;
const PAST_FENCE = 0.2;
/** the tally board's posts, off its middle and shot at under its board, and its roof's height (m) */
const TALLY = { post: 0.66, low: 0.45, roof: 2.05 };
/** the yard's ground is read this far apart (m), and may rise this much (m) */
const GROUND_STEP = 0.25;
const LEVEL = 0.03;
/** the light and the arrows are given these frames before a picture */
const SETTLE = 40;
/** the cameras the arrows are pictured from: their eyes, and what they look at */
const CAMERAS: { name: string; eye: Point; at: Point }[] = [
  { name: 'the back fence', eye: [3.9, 1.7, YARD.halfZ - 3.6], at: [3.7, 0.8, YARD.halfZ] },
  { name: 'the warriors\' corner', eye: [-5.2, 1.9, 2.6], at: [-7.6, 1.1, 6.6] },
];

/** A shot straight at the back fence's `at`. */
function backFence(name: string, across: number, up: number, more: Partial<Shot> = {}): Shot {
  const at: Point = [across, up, YARD.halfZ];
  return { name, at, from: [across, HAND, YARD.halfZ - OFF], fence: true, ...more };
}

/** A shot straight at the tally board, `side` posts off its middle, `up` high. */
function tallyShot(name: string, side: number, up: number): Shot {
  const [x, z] = PLAN.tally.at;
  const across = x + side * TALLY.post;
  // (from the board's right: the weapons' barrel stands straight before its left post)
  return { name, at: [across, up, z], from: [x + (side < 0 ? 0.5 : side * TALLY.post), HAND, z + OFF] };
}

/** Everything of the yard shot at. */
function shots(): Shot[] {
  const { butts, quintain, pell, bales, table, water, tally, wasters, shields, banners } = PLAN;
  const arm = (off: number, up: number): Point => {
    const { at: [x, z], facing } = quintain;
    return [x + Math.cos(facing) * off, up, z - Math.sin(facing) * off];
  };
  const inward = ([x, y, z]: Point): Point => [x - Math.sign(x) * OFF * 0.7, y, z - Math.sign(z) * OFF * 0.7];
  const sack = arm(1, 1.1);
  const shield = arm(-0.98, 1.48);
  const post = arm(0, 1.2);
  const banner = banners[2].at;
  return [
    ...shields.map(({ id, x }) => backFence(`the ${id}'s hung shield`, x + 0.15, 0.85)),
    backFence('the top rail', 4, 1),
    backFence('the low rail', 1.2, 0.5),
    backFence('a corner post', -YARD.halfX + 0.02, 0.75, { from: [-YARD.halfX + 2, HAND, YARD.halfZ - OFF] }),
    backFence('the top rail at a slant', -0.6, 1, { from: [2.4, HAND, YARD.halfZ - OFF] }),
    { name: 'the side fence\'s rail', at: [YARD.halfX, 1, 1.3], from: [YARD.halfX - OFF, HAND, 1.3], fence: true },
    {
      name: 'a gate post', fence: true, at: [YARD.gateAt - YARD.gate, 1.1, -YARD.halfZ],
      from: [YARD.gateAt - YARD.gate, HAND, -YARD.halfZ + OFF],
    },
    { name: 'a flag\'s pole', at: [banner[0], 1.4, banner[1]], from: [banner[0] + OFF, HAND, banner[1]], fence: true },
    backFence('between the rails', 1.3, 0.75, { gap: true }),
    backFence('over the rails', 1.3, 1.2, { gap: true }),
    {
      name: 'between the side fence\'s rails', at: [YARD.halfX, 0.72, 1.3], from: [YARD.halfX - OFF, HAND, 1.3],
      fence: true, gap: true,
    },
    ...butts.map(({ at: [x, z] }, k) => ({
      name: `straw target ${k + 1}`, at: [x, 1.1, z] as Point, from: [x - OFF, HAND, z] as Point,
    })),
    { name: 'the quintain\'s shield', at: shield, from: inward(shield) },
    { name: 'the hanging sack', at: sack, from: inward(sack), thick: 0.3 },
    { name: 'the quintain\'s post', at: post, from: inward(post), thick: 0.1 },
    { name: 'the pell', at: [pell.at[0], 1.1, pell.at[1]], from: [pell.at[0] + 1, HAND, pell.at[1] - OFF] },
    {
      name: 'a bale', at: [bales[2].at[0], 0.3, bales[2].at[1]], thick: 0.54,
      from: [bales[2].at[0] - OFF, HAND, bales[2].at[1]],
    },
    { name: 'the mending table', at: [table.at[0], 0.76, table.at[1]], from: [table.at[0], HAND, table.at[1] + OFF] },
    { name: 'the water barrel', at: [water[0], 0.5, water[1]], from: [water[0], HAND, water[1] + OFF] },
    { name: 'the tally board', at: [tally.at[0], 1.3, tally.at[1]], from: [tally.at[0], HAND, tally.at[1] + OFF] },
    ...[-1, 1].map((side) => tallyShot(`the tally board's ${side < 0 ? 'left' : 'right'} post`, side, TALLY.low)),
    tallyShot('the tally board\'s roof', 0, TALLY.roof),
    { ...tallyShot('under the tally board', 0, UNDER), open: true },
    {
      name: 'under the mending table', at: [table.at[0], UNDER, table.at[1]],
      from: [table.at[0], HAND, table.at[1] + OFF], open: true,
    },
    { name: 'the weapons\' barrel', at: [wasters[0], 0.45, wasters[1]], from: [wasters[0] + OFF, HAND, wasters[1]] },
  ];
}

function world([across, up, along]: Point): Vec3 {
  const [x, z] = yardToWorld(across, along);
  return new Vec3(x, up, z);
}

/** A point as the yard's frame has it, with how many arrows stand, ride a body or lie loose. */
function lastSeen(at: Vec3): string {
  const [across, along] = worldToYard(at.x, at.z);
  const modes = spentPoints().map(({ mode }) => mode);
  const loose = modes.filter((mode) => mode !== 'fixed').length;
  return `${across.toFixed(2)}, ${at.y.toFixed(2)}, ${along.toFixed(2)} (${loose} not standing)`;
}

/** One arrow loosed at `shot`, landed: where its point stands, or null if it's gone or lies on the ground. */
async function landed(lab: Lab, shot: Shot, def: BowDef, lines: string[]): Promise<Vec3 | null> {
  const before = new Set(spentPoints().map(({ tip }) => tip));
  const origin = world(shot.from);
  const at = world(shot.at);
  const yaw = Math.atan2(at.x - origin.x, at.z - origin.z);
  const pitch = launchPitch(origin, at, SPEED);
  const arrow = looseArrow(G.player, def, { origin, v: SPEED, yaw, pitch }, 0, 0, 1, new Set());
  for (let flown = 0; arrow.alive && flown < FLIGHT_MOST; flown += FLIGHT) await lab.step(FLIGHT);
  if (arrow.alive) throw new Error(`lab: village: the arrow at ${shot.name} never landed`);
  const stands = spentPoints().find(({ tip, mode }) => mode === 'fixed' && !before.has(tip));
  if (!stands) lines.push(`${shot.name}: last seen at ${lastSeen(arrow.pos)}`);
  return stands?.tip.clone() ?? null;
}

/** What's wrong with where `shot`'s arrow stands. */
function wrongWith(shot: Shot, tip: Vec3 | null): string | null {
  if (!tip) return `${shot.name}: the arrow didn't stay`;
  if (shot.open) {
    return tip.distanceTo(world(shot.at)) < NEAR ? `${shot.name}: the arrow stands in the air` : null;
  }
  const past = yardClearance(tip.x, tip.z) < -PAST_FENCE;
  if (shot.gap) return past ? null : `${shot.name}: the arrow didn't go by the fence`;
  if (past) return `${shot.name}: the arrow stands outside the fence`;
  const off = tip.distanceTo(world(shot.at));
  return off > NEAR + (shot.thick ?? 0) ? `${shot.name}: the arrow stands ${off.toFixed(2)} m from it` : null;
}

/** How high the ground stands at its highest along the fence and inside it (m): the library's hill once ran into it. */
function highestGround(): number {
  let highest = 0;
  for (let across = -YARD.halfX; across <= YARD.halfX; across += GROUND_STEP) {
    for (let along = -YARD.halfZ; along <= YARD.halfZ; along += GROUND_STEP) {
      const at = world([across, 0, along]);
      highest = Math.max(highest, groundHeight(at.x, at.z));
    }
  }
  return highest;
}

/** An arrow at each thing of the yard stays in it, and none stands past the fence. */
export async function arrowsStayInYard(lab: Lab, canary: boolean): Promise<LightsChecked> {
  const def = CLASSES.ranger.skills.find(({ impl }) => impl === 'nockShot') as BowDef | undefined;
  if (!def) throw new Error('lab: village: the ranger has no Nockshot');
  if (canary) clearFenceWood();
  clearSpent();
  const lines: string[] = [];
  const problems: string[] = [];
  const highest = highestGround();
  lines.push(`the yard's ground rises ${highest.toFixed(2)} m at most`);
  if (highest > LEVEL) problems.push(`the yard's ground rises ${highest.toFixed(2)} m, its fence sunk in it`);
  let missed = 0;
  const all = shots();
  for (const shot of all) {
    const tip = await landed(lab, shot, def, lines);
    const wrong = wrongWith(shot, tip);
    lines.push(`${shot.name}: ${tip ? 'stays' : 'gone'}${wrong ? `, WRONG (${wrong})` : ''}`);
    if (wrong) problems.push(wrong);
    if (wrong && shot.fence) missed++;
  }
  const moments: Pictured[] = [];
  holdHour(11);
  try {
    await lab.step(SETTLE);
    for (const { name, eye, at } of CAMERAS) {
      G.camera.position.copy(world(eye));
      G.camera.lookAt(world(at));
      G.camera.updateMatrixWorld(true);
      countedFrame(lab);
      moments.push({ label: `arrows in ${name}`, tiles: [tileOf(name, countedFrame(lab).canvas)], notes: [] });
    }
  } finally {
    holdHour(null);
    clearSpent();
  }
  const atFence = all.filter(({ fence, gap }) => fence && !gap).length;
  if (canary) return { lines, problems: [], caught: missed === atFence, moments };
  return { lines, problems, caught: null, moments };
}
