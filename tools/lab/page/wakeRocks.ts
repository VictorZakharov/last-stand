// `lab trialrocks`' read of the ruins' waking (round 23, Kenneth: "some rocks seem floaty"): the gate's lost stones
// (src/world/trials/stairWake.ts) as the cutscene lays them, lying fallen in the court and laid home on the east
// pillar, each read by rays down from its foot onto what's drawn under it (src/world/trials/settle.ts, the game's own
// set-down, is what this checks). A stone is still before its flight and after it (its place is its fallen one till
// it lifts and its home one from the moment it's laid), so those two looks are every frame it rests. Lying, each must
// rest within `REST` of the ground and sink no deeper than `SUNK`; home, each that rests (`rests`: the drums, the
// cap, the arch's last stone on it) must rest on what's under it the same. The arch's other stones are held by
// their neighbours in the ring, not resting on what's
// under them, and are left to `lab ruinswake`'s pictures. Its canary lifts one fallen stone `CANARY_LIFT` m.
import { G } from '../../../src/state';
import { lookWake, RUINS_WAKE, wakeAll, type StairWake } from '../../../src/world/trials/stairWake';
import { gapUnder, solidsIn } from '../../../src/world/trials/settle';
import { boundsOf, type Node } from '../../../src/engine/api/index.ts';

/** the most a resting stone's foot may stand over what's under it (m: "within 1 cm of a surface") */
const REST = 0.01;
/** the deepest a resting stone may sink into what's under it (m) */
const SUNK = 0.06;
/** how far the canary lifts the first fallen stone (m) */
const CANARY_LIFT = 0.08;

/** One stone's read: which, where it rests, and its least gap (m, under 0 sunk), or null over nothing. */
interface StoneRead { index: number; where: 'fallen' | 'home'; gap: number | null }

/** The village's group the stair stands in (its topmost parent). */
function placeOf(node: Node): Node {
  let top = node;
  while (top.parent) top = top.parent;
  return top;
}

/** Every stone of `wake` laid as `share` has them (0 fallen, 1 home), each read against what's under it. */
function readStones(wake: StairWake, share: 0 | 1): StoneRead[] {
  const look = { ...(share ? wakeAll(true) : wakeAll(false)), stones: share, key: null };
  lookWake(wake, look, 0, null);
  const stones = new Set<Node>(wake.lost.flatMap((stone) => [stone.mesh, stone.glow]));
  const place = placeOf(wake.lost[0].mesh);
  const reads: StoneRead[] = [];
  wake.lost.forEach((stone, index) => {
    if (share === 1 && !stone.rests) return;
    stone.mesh.updateWorldMatrix(true, false);
    const box = boundsOf(stone.mesh);
    box.min.y -= 1;
    // (home, a stone rests on the stones laid under it: only itself is left out)
    const leave = share ? new Set<Node>([stone.mesh, stone.glow]) : stones;
    const gap = gapUnder(stone.mesh, solidsIn(place, box, leave));
    reads.push({ index, where: share ? 'home' : 'fallen', gap });
  });
  return reads;
}

/** A read in words. */
const said = (read: StoneRead): string => `stone ${read.index} ${read.where} `
  + (read.gap === null ? 'over nothing' : `${(read.gap * 100).toFixed(1)} cm`);

/** Whether a read rests as stone rests. */
const rests = (read: StoneRead): boolean => read.gap !== null && read.gap <= REST && read.gap >= -SUNK;

/** The ruins' lost stones read fallen and home, into `lines` and `problems`; with `canary` one lifted, which must
 *  be found. The ruins are put back as the game had them after. */
export function readWakeRocks(canary: boolean, lines: string[], problems: string[]): void {
  const wake = RUINS_WAKE.stair?.wake;
  if (!wake?.lost.length) {
    problems.push('ruins: no lost stones (the village builds the ruins and their waking at boot)');
    return;
  }
  const first = wake.lost[0];
  if (canary) first.fallen.at.y += CANARY_LIFT;
  try {
    const reads = [...readStones(wake, 0), ...readStones(wake, 1)];
    const worst = reads.reduce((most, read) => Math.max(most, read.gap ?? Infinity), -Infinity);
    lines.push(`ruins: ${reads.length} lost stones read fallen and home; the worst gap under a foot `
      + `${(worst * 100).toFixed(1)} cm (${reads.map(said).join(', ')})`);
    const floaty = reads.filter((read) => !rests(read));
    if (canary) {
      const caught = floaty.some((read) => read.index === 0 && read.where === 'fallen');
      lines.push(`ruins canary: a fallen stone lifted ${CANARY_LIFT} m ${caught ? 'caught' : 'missed'}`);
      if (!caught) problems.push('ruins: canary missed');
    } else if (floaty.length) {
      problems.push(`ruins: ${floaty.length} stones not resting: ${floaty.map(said).join(', ')}`);
    }
  } finally {
    if (canary) first.fallen.at.y -= CANARY_LIFT;
    const look = RUINS_WAKE.look ?? (RUINS_WAKE.isOpen() ? wakeAll(true) : wakeAll(false));
    lookWake(wake, look, G.time ?? 0, null);
  }
}
