// `lab village --only setDownKeptInYard` (#1707): what a skill sets down in the training yard stays in it. The yard's
// dressing (world/places/yard.ts) stands along its fence, and a body set down in a piece was pushed off it on the
// fence's side, out through the fence: a mage's Veilstep aimed at an archers' target or the mending table came out of
// the yard, and so did a scarecrow at the table or the water barrel. Each skill that sets a body down is cast here at
// every piece, at its middle and at the side of it by the fence, and what it set down must stand inside the fence.
// `canary` holds the fence off skills (`holdYardOff`), as it was for these: one set down outside must be found.
import { Vec3 } from './sceneApi.ts';
import type { Lab } from './lab';
import { G } from '../../../src/state';
import { YARD, worldToYard, yardClamp, yardToWorld, type Spot } from '../../../src/data/village';
import { YARD_DRESSING } from '../../../src/data/yardDressing';
import { CLASSES } from '../../../src/data/classes';
import { lures } from '../../../src/combat/lures';
import { SKILL_IMPLS } from '../../../src/combat/skills/index';
import { holdYardOff } from '../../../src/game/yardBounds';
import { groundHeight } from '../../../src/world/ground';
import type { InstantSkill } from '../../../src/combat/skills/types';
import type { SkillDef } from '../../../src/types';

/** What the check found, as the village's checks report it. */
interface Checked { lines: string[]; problems: string[]; caught: boolean | null }

/** the middle of the open ground, and how far from a piece towards it he casts (m: within every skill's reach) */
const MIDDLE: Spot = [0, -1.5];
const STAND_OFF = 3.5;
/** how far past a piece's middle its fence's side is aimed at, and how near the fence an aim comes at most (m) */
const PAST_MIDDLE = 0.3;
const AIM_MARGIN = 0.05;
/** the frames after a body is set down before where it is is read */
const AFTER = 10;
/** the most frames a blink takes, with slack */
const BLINK_FRAMES = 90;

/** Every piece of the dressing a body is kept off: its name, and its middle in the yard's frame. */
function pieces(): { name: string; at: Spot }[] {
  const { butts, quintain, pell, bales, table, water, wasters, tally } = YARD_DRESSING;
  return [
    ...butts.map(({ at }, k) => ({ name: `target ${k + 1}`, at })),
    ...bales.map(({ at }, k) => ({ name: `bale ${k + 1}`, at })),
    { name: 'quintain', at: quintain.at }, { name: 'pell', at: pell.at }, { name: 'table', at: table.at },
    { name: 'water barrel', at: water }, { name: 'weapons barrel', at: wasters }, { name: 'tally board', at: tally.at },
  ];
}

/** The spots aimed at on a piece: its middle, and the side of it by the
 * fence it stands along (or each, in a corner). */
function aimsAt([x, z]: Spot): Spot[] {
  const byX = YARD.halfX - Math.abs(x), byZ = YARD.halfZ - Math.abs(z);
  const aims: Spot[] = [[x, z]];
  if (byX < 2) aims.push([x + Math.sign(x) * PAST_MIDDLE, z]);
  if (byZ < 2) aims.push([x, z + Math.sign(z) * PAST_MIDDLE]);
  return aims.map((aim) => {
    const [wx, wz] = yardClamp(...yardToWorld(...aim), AIM_MARGIN);
    return worldToYard(wx, wz);
  });
}

/** The skill `impl` names, as the class that has it has it. */
function skillOf(impl: string): { def: SkillDef; behaviour: InstantSkill } {
  const def = Object.values(CLASSES).flatMap((cls) => cls.skills).find((skill) => skill.impl === impl);
  if (!def) throw new Error(`lab: village: no class has the skill ${impl}`);
  return { def, behaviour: SKILL_IMPLS[impl] as InstantSkill };
}

/** The hero stood `STAND_OFF` m from `aim` towards the yard's middle, facing it. */
function standBefore(aim: Spot): void {
  const dx = MIDDLE[0] - aim[0], dz = MIDDLE[1] - aim[1], far = Math.hypot(dx, dz);
  const [x, z] = yardToWorld(aim[0] + dx / far * STAND_OFF, aim[1] + dz / far * STAND_OFF);
  const [ax, az] = yardToWorld(...aim);
  G.player.walkTo = null;
  G.player.place(new Vec3(x, groundHeight(x, z), z), Math.atan2(ax - x, az - z));
}

/** Where each skill's cast at a spot set its body down (the yard's frame). */
const SET_DOWN: Readonly<Record<string, (lab: Lab, target: Vec3) => Promise<Spot>>> = {
  async blink(lab, target) {
    const { def, behaviour } = skillOf('blink');
    behaviour.cast(G.player, def, target, 1);
    await lab.until(() => !G.player.dash, BLINK_FRAMES, 'the blink never ended');
    await lab.step(AFTER);
    return worldToYard(G.player.pos.x, G.player.pos.z);
  },
  async strawman(lab, target) {
    const { def, behaviour } = skillOf('strawman');
    const stood = lures.length;
    behaviour.cast(G.player, def, target, 1);
    if (lures.length !== stood + 1) throw new Error('lab: village: no scarecrow was raised in the yard');
    const { pos } = lures[stood];
    await lab.step(1);
    return worldToYard(pos.x, pos.z);
  },
};

const place = ([x, z]: Spot): string => `${x.toFixed(2)}, ${z.toFixed(2)}`;
const insideFence = ([x, z]: Spot): boolean => Math.abs(x) < YARD.halfX && Math.abs(z) < YARD.halfZ;

/** Every piece cast at with each skill that sets a body down: each must be set down inside the fence. */
export async function setDownKeptInYard(lab: Lab, canary: boolean): Promise<Checked> {
  holdYardOff(canary);
  const lines: string[] = [];
  const problems: string[] = [];
  try {
    for (const [impl, setDown] of Object.entries(SET_DOWN)) {
      const out: string[] = [];
      let casts = 0;
      for (const { name, at } of pieces()) {
        for (const aim of aimsAt(at)) {
          standBefore(aim);
          await lab.step(2);
          const [x, z] = yardToWorld(...aim);
          const end = await setDown(lab, new Vec3(x, groundHeight(x, z), z));
          casts++;
          if (!insideFence(end)) out.push(`the ${name} (aimed ${place(aim)}, ended ${place(end)})`);
        }
      }
      lines.push(`${impl} cast at the yard's pieces: ${casts - out.length} of ${casts} set down inside the fence`
        + (out.length ? `; outside it at ${out.join('; ')}` : ''));
      problems.push(...out.map((where) => `yard set down: ${impl} ended outside the fence, cast at ${where}`));
    }
  } finally {
    holdYardOff(false);
  }
  return { lines, problems: canary ? [] : problems, caught: canary ? problems.length > 0 : null };
}
