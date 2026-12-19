// The chair field's countdown said over the hero (game/chairFieldEdge.ts): past the tape round the field, how many
// seconds are left before he's taken back to the village and how to stay. Drawn over the frame as the sealed door's
// say is (ui/sealedDoorMark.ts): the run's banner isn't shown in the village or its rooms (`#hud.lobby`). It stands
// at one place on the screen whatever the camera: put over his head, a camera close behind him or low took it to the
// screen's top edge (from play).
import { G } from '../state';
import { Vec3 } from '../engine/api/index.ts';
import { anchorLabel, textArt } from './floaters';
import { OUTLINE } from './overlay/paint';
import { ORDER, type Label } from './overlay/layer';

/** its words (the title ends in the seconds left) */
export const TELEPORT_TITLE = 'Teleporting to the village in';
const TELEPORT_LINE = 'Step back inside the tape to stay';
/** where on the screen its foot stands: across its middle, and up from the middle as a share of half its height
 *  (0.45: 27.5% down from its top, over the hero in the third person's view) */
const AT_SCREEN = { x: 0, y: 0.45 };
/** the lab's canary switch: off, it stands over his head as it first did (2.6 m over his feet) */
export const CHAIR_SAY = { onScreen: true };
const OVER_HEAD = 2.6;
/** the title, in the tape's yellow, and the smaller pale line under it */
const TITLE = { face: 'display', size: 32, weight: 700, spacing: 0.5, color: '#f2c814', shadows: OUTLINE } as const;
const UNDER = { face: 'display', size: 19, weight: 700, spacing: 0.3, color: '#f3e6c8', shadows: OUTLINE } as const;

let label: Label | null = null;
/** the seconds left as last said, 0 none */
let saying = 0;

const onScreen = new Vec3();

/** Where it stands while it's said: the world's point under its place on the screen, this frame. */
function sayAt(): { x: number; y: number; z: number } | null {
  if (!saying || G.arena.room !== 'chairs') return null;
  if (!CHAIR_SAY.onScreen) return { x: G.player.pos.x, y: G.player.pos.y + OVER_HEAD, z: G.player.pos.z };
  return onScreen.set(AT_SCREEN.x, AT_SCREEN.y, 0.5).unproject(G.camera);
}

/** The title and the line under it, centred, one art. */
function twoLines(title: string, line: string): ReturnType<typeof textArt> {
  const top = textArt(title, TITLE);
  const under = textArt(line, UNDER);
  const w = Math.max(top.w, under.w), gap = -4;
  const paint = (c: CanvasRenderingContext2D, scale: number): void => {
    c.save();
    c.translate((w - top.w) / 2, 0);
    top.paint(c, scale);
    c.restore();
    c.save();
    c.translate((w - under.w) / 2, top.h + gap);
    under.paint(c, scale);
    c.restore();
  };
  return { w, h: top.h + gap + under.h, paint };
}

/** The countdown said with `left` whole seconds to go, or taken down (0). Painted only as the seconds change. */
export function sayTeleport(left: number): void {
  if (left === saying) return;
  saying = left;
  if (!left) {
    if (label) label.alpha = 0;
    return;
  }
  label ??= anchorLabel(ORDER.marker, sayAt, true);
  label.show(twoLines(`${TELEPORT_TITLE} ${left}`, TELEPORT_LINE));
  label.alpha = 1;
}

/** How far down the screen its foot stood last frame, as a share of the screen's height (-1 not shown): the lab's. */
export const teleportSaidDown = (): number => label?.shown && saying ? label.y / innerHeight : -1;

/** What's said now ('' nothing): the lab's read. */
export const teleportSaid = (): string => saying ? `${TELEPORT_TITLE} ${saying}` : '';
