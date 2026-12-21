// `lab trialtunnel`'s walks into the tunnel over his shoulder and through the eyes: the room's dark round the tunnel
// (`cutAway` in src/world/trials/islandLive.ts) is the top view's alone, so on no frame of a walk from the chamber in
// at the mouth may it hide the room's parts or dim the chamber's lights (from play: "drag shroud briefly covers some
// field of view, then disappears.... but in 3rd person it should not be active at all", and through the eyes "this
// place gets reshaded and a few other places"). Stepping in, the eye stood a moment outside the passage beside the
// arch, before the camera wall brought it in, and the dark fell for those frames. Each frame reads what the game hands
// the engine: which of the room's parts shown as the walk began are hidden (the cut's own slices left out, as the
// cut may take one over his shoulder), and the chamber's lights' strength against theirs then; and the cut's parts
// cut since it began: through the eyes the front's rock was cut as he stepped into the passage and faded to its
// twin ("this place gets reshaded and a few other places"), so none may be on these walks.

import type { Lab } from './lab';
import { stand, viewAs } from './houses';
import { G } from '../../../src/state';
import { faceCamera, settleCamera, type ViewMode } from '../../../src/core/renderer';
import { TUNNEL_DARK } from '../../../src/world/trials/islandLive';
import type { Room } from '../../../src/world/rooms';
import type { Node, PointLight } from '../../../src/engine/api/index.ts';

/** A walk in at the mouth: its name, where he starts (x, z) and where he walks to. */
interface Walk { name: string; from: readonly [number, number]; to: readonly [number, number] }

/** The walks: straight in up the middle, and in from either side of the arch, as he stood beside its west jamb in
 *  the picture he sent and stepped left into the passage. */
const WALKS: readonly Walk[] = [
  { name: 'up the middle', from: [0, 12.5], to: [0, 19] },
  { name: 'in from beside the west jamb', from: [-2.6, 15.2], to: [0, 18.5] },
  { name: 'in from beside the east jamb', from: [2.6, 15.2], to: [0, 18.5] },
];
/** the views walked */
const VIEWS: readonly ViewMode[] = ['third', 'first'];
/** how many frames a walk holds W for: into the passage and up it some way */
const WALK_FRAMES = 110;
/** the share of the chamber's lights' strength a frame may lose against the walk's start (their flicker is less) */
const LIGHTS_KEPT = 0.98;

/** One walk's read: the most of the room's parts hidden on a frame, the least of its lights kept, and when. */
export interface ShroudRead {
  view: ViewMode;
  walk: string;
  hidden: number;
  frame: number;
  lights: number;
  /** the cut's parts cut on some frame that weren't as the walk began, each with the first frame it was */
  cuts: Map<string, number>;
}

const isLight = (part: Node): boolean => Boolean((part as { isLight?: boolean }).isLight);

/** The room's lights but the tunnel's lantern, summed. */
function chamberLights(room: Room): number {
  let sum = 0;
  for (const part of room.group.children) {
    if (isLight(part) && part.name !== 'tunnel lantern light') sum += (part as PointLight).intensity;
  }
  return sum;
}

/** The room's parts (not its lights) shown now. */
const shownParts = (room: Room): Node[] => room.group.children.filter((part) => !isLight(part) && part.visible);

/** One walk in one view, read frame by frame. */
async function walked(lab: Lab, room: Room, view: ViewMode, walk: Walk): Promise<ShroudRead> {
  const [x, z] = walk.from;
  const facing = Math.atan2(walk.to[0] - x, walk.to[1] - z);
  await stand(lab, walk.from, facing);
  faceCamera(facing);
  settleCamera(G.player.pos);
  await lab.step(40);
  const shown = shownParts(room);
  const lightsThen = Math.max(chamberLights(room), 1e-6);
  const read: ShroudRead = { view, walk: walk.name, hidden: 0, frame: -1, lights: 1, cuts: new Map() };
  const cutThen = new Set(room.cutNow());
  for (let frame = 0; frame < WALK_FRAMES; frame++) {
    await lab.step(1, () => ({ keys: ['w'] }));
    const cut = new Set(room.cutNow());
    const hidden = shown.filter((part) => !part.visible && !cut.has(part.name)).length;
    const lights = chamberLights(room) / lightsThen;
    if (hidden > read.hidden) Object.assign(read, { hidden, frame });
    read.lights = Math.min(read.lights, lights);
    for (const name of cut) if (!cutThen.has(name) && !read.cuts.has(name)) read.cuts.set(name, frame);
  }
  return read;
}

/** A walk's line. */
function shroudLine(read: ShroudRead): string {
  const when = read.hidden ? ` (the most on frame ${read.frame})` : '';
  const lights = `the chamber's lights at ${(read.lights * 100).toFixed(1)}% at the least`;
  const cuts = [...read.cuts].map(([name, frame]) => `${name} from frame ${frame}`).join(', ');
  return `${read.view === 'first' ? 'through the eyes' : 'over the shoulder'}, ${read.walk}: `
    + `${read.hidden} of the room's parts hidden${when}, ${lights}; cut: ${cuts || 'none'}`;
}

/** What's wrong in a walk's read, or null. */
function shroudWrong(read: ShroudRead): string | null {
  if (read.hidden || read.lights < LIGHTS_KEPT) {
    return `${shroudLine(read)}: the dark round the tunnel fell outside the top view`;
  }
  if (read.cuts.size) return `${shroudLine(read)}: the cavern's rock cut away as he stepped in, outside the top view`;
  return null;
}

/**
 * Every walk in every close view, its lines added; its problems, or with `canary` (the dark let fall in any view,
 * `TUNNEL_DARK.anyView`) a problem only where no walk caught it.
 */
export async function shroudWalks(lab: Lab, room: Room, canary: boolean, lines: string[]): Promise<string[]> {
  const wrongs: string[] = [];
  TUNNEL_DARK.anyView = canary;
  try {
    for (const view of VIEWS) {
      await viewAs(lab, view);
      for (const walk of WALKS) {
        const read = await walked(lab, room, view, walk);
        lines.push(`  ${shroudLine(read)}`);
        const wrong = shroudWrong(read);
        if (wrong) wrongs.push(wrong);
      }
    }
  } finally {
    TUNNEL_DARK.anyView = false;
  }
  if (!canary) return wrongs;
  if (wrongs.length) {
    lines.push(`canary shroud caught: ${wrongs[0]}`);
    return [];
  }
  return ['canary shroud: no walk read the dark round the tunnel fall with it let fall in every view'];
}
