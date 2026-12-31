// `lab coop`'s `ping` scenario (page/coop.ts plays it, node/coopPings.mjs judges it): the guest pings a foe, a spot and
// an area with Left Shift held and let go (the area dragged from where Left
// Shift went down), then a spot by a finger held on the
// minimap, and the host a spot; each game records every ping it shows, its own and its partner's, with whether its pin
// and its ring show in the world and where on the arena the minimap drew it (read back from the minimap's pixels by
// this module's own sums, not the game's).
import { Vec3 } from './sceneApi.ts';
import { G } from '../../../src/state';
import { cameraYaw, viewMode, viewSettled } from '../../../src/core/renderer';
import { minimapDrawn } from '../../../src/ui/minimapColumn';
import { ACROSS, MINIMAP_VIEW, setMinimapAcross } from '../../../src/ui/minimapZoom';
import type { Frame } from './lab';

/** A point on the ground, x and z. */
type XZ = [number, number];

/** the minimap's width `MINIMAP_VIEW.s` is in px of, and its pings' places */
const VIEW_ACROSS = 200;

/** the game's pings on screen, where the tree has them (an older one has no pings) */
type PingUi = typeof import('../../../src/ui/ping');
const pingUi = Object.values(import.meta.glob<PingUi>('../../../src/ui/ping.ts', { eager: true }))[0];

/** A ping the scenario means: who pings it, what, where, an area's radius, how, and when it's let go (frames after
 *  the scenario settled); `near`: how far from `at` the sender's own game may put it (m: a minimap's pixel is 0.32). */
export interface PlannedPing {
  by: 'host' | 'guest'; kind: 'spot' | 'foe'; at: XZ; how: string; frame: number; near: number;
  /** held first over this spot of the floor, then on `at`: its preview must move from the one to the other */
  from?: XZ;
}

/** the dazed foe the guest pings, and where the minimap is held (its arena point) */
export const PING_FOE: XZ = [12, 15];

/** the frames the key is held before it's let go (twice that for one held first elsewhere: `from`) */
const HELD = 20;
/** the frames a finger is held on the minimap (its long press is 0.5 s), and the tap before it that puts the page in
 *  touch mode, as a phone's first touch does */
const PRESSED = 40;
const TAP_BEFORE = 10;

/** Ping sequence shared by the co-op pages. */
export const PINGS: PlannedPing[] = [
  { by: 'guest', kind: 'foe', at: PING_FOE, how: 'Left Shift let go on a foe', frame: 30, near: 0.5 },
  { by: 'guest', kind: 'spot', at: [18, 21], how: 'Left Shift let go on the floor', frame: 90, near: 0.3 },
  {
    by: 'guest',
    kind: 'foe',
    at: PING_FOE,
    from: [11, 25],
    how: 'Left Shift held on the floor, then on a foe',
    frame: 170,
    near: 0.5,
  },
  { by: 'guest', kind: 'spot', at: [-8, 6], how: 'a finger held on the minimap', frame: 280, near: 0.7 },
  { by: 'host', kind: 'spot', at: [5, 23], how: 'Left Shift let go on the floor', frame: 340, near: 0.3 },
];

/** the frames the guest presses V on: twice into first person after the host's ping (which then lies off to its
 *  side, out of the view), and once back to the top-down view */
export const VIEW_PRESSES = [360, 366, 480];

/** what the page's finger was over as it went down on the minimap (`elementFromPoint`: its id or tag) */
let pressedOn = '';

/** The foe as this game shows it nearest `at`. */
function foeAt(at: XZ): Vec3 | null {
  let best: Vec3 | null = null, bestDistance = Infinity;
  for (const foe of G.enemies) {
    const distance = Math.hypot(foe.pos.x - at[0], foe.pos.z - at[1]);
    if (!foe.alive || distance >= bestDistance) continue;
    bestDistance = distance;
    best = foe.pos.clone().setY(foe.height * 0.6);
  }
  return best;
}

/** A G ping's input: held `HELD` frames up to its frame with the aim on it (an area's dragged out `r` along x from
 *  its middle), the aim kept a few frames either side. */
function ctrlInput(p: PlannedPing, frame: number): Frame | null {
  const start = p.frame - HELD * (p.from ? 2 : 1);
  if (frame < start - 5 || frame > p.frame + 5) return null;
  const held = frame >= start && frame < p.frame;
  // (held first over `from`, the aim moved onto `at` for the last `HELD` frames)
  const on = p.from && frame < p.frame - HELD ? p.from : p.at;
  const aim = p.kind === 'foe' && on === p.at ? foeAt(p.at) : new Vec3(on[0], 0, on[1]);
  return { aim: aim ?? undefined, keys: held ? ['shiftleft'] : [] };
}

/** The minimap as the engine draws it: its round's box inside the bezel (css px), the pixels across its canvas and
 *  its pixels a metre at the zoom it stands at (it opens zoomed in round the hero), and the arena's point at its
 *  middle. */
function minimapFrame(): { left: number; top: number; inner: number; across: number; scale: number; mid: XZ } | null {
  const drawn = minimapDrawn();
  const canvas = document.querySelector<HTMLCanvasElement>('#minimap');
  if (!canvas || !drawn || drawn.box.w < 1) return null;
  const { box, bezel } = drawn;
  const across = canvas.width;
  return {
    left: box.x + bezel, top: box.y + bezel, inner: box.w - 2 * bezel, across,
    scale: MINIMAP_VIEW.s * across / VIEW_ACROSS, mid: [MINIMAP_VIEW.x, MINIMAP_VIEW.z],
  };
}

/** Where on the page the minimap shows the arena's point `at` (css px), turned by the camera's yaw. */
export function onMinimap(at: XZ): [number, number] | null {
  const m = minimapFrame();
  if (!m) return null;
  const yaw = cameraYaw(), x = (at[0] - m.mid[0]) * m.scale, z = (at[1] - m.mid[1]) * m.scale;
  const px = x * Math.cos(yaw) - z * Math.sin(yaw) + m.across / 2;
  const py = x * Math.sin(yaw) + z * Math.cos(yaw) + m.across / 2;
  return [m.left + px / m.across * m.inner, m.top + py / m.across * m.inner];
}

/** The arena's point a ping drawn at (x, y) of the minimap's `VIEW_ACROSS` stands on. */
function fromMinimap(x: number, y: number): XZ {
  const yaw = -cameraYaw(), scale = MINIMAP_VIEW.s;
  const px = (x - VIEW_ACROSS / 2) / scale, py = (y - VIEW_ACROSS / 2) / scale;
  return [
    MINIMAP_VIEW.x + px * Math.cos(yaw) - py * Math.sin(yaw),
    MINIMAP_VIEW.z + px * Math.sin(yaw) + py * Math.cos(yaw),
  ];
}

/** A finger on the page: down, up, or the mouse moved again (out of touch mode), on what's under `at` (css px). */
function finger(type: 'pointerdown' | 'pointerup', at: [number, number]): string {
  const under = document.elementFromPoint(at[0], at[1]);
  const init = {
    pointerId: 7,
    pointerType: 'touch',
    isPrimary: true,
    clientX: at[0],
    clientY: at[1],
    bubbles: true,
    cancelable: true,
  };
  (under ?? window).dispatchEvent(new PointerEvent(type, init));
  return under ? (under.id ? `#${under.id}` : under.tagName.toLowerCase()) : 'nothing';
}
function mouseAgain(): void {
  window.dispatchEvent(new PointerEvent('pointermove', { pointerType: 'mouse', movementX: 1, bubbles: true }));
}

/** A minimap ping's input: a tap on it first (the page into touch mode), then a finger held there `PRESSED` frames
 *  up to its frame, then the mouse back. */
function pressInput(p: PlannedPing, frame: number): Frame | null {
  const down = p.frame - PRESSED, tap = down - TAP_BEFORE;
  if (frame < tap || frame > p.frame + 1) return null;
  // (the whole arena shown for the press: the spot lies past the round as it opens, zoomed in on the hero)
  if (frame === tap) setMinimapAcross(Infinity);
  if (frame === p.frame + 1) setMinimapAcross(ACROSS);
  // (from the frame after, drawn whole)
  const at = frame > tap ? onMinimap(p.at) : null;
  if (at && frame === tap + 1) {
    finger('pointerdown', at);
    finger('pointerup', at);
  }
  if (at && frame === down) pressedOn = finger('pointerdown', at);
  if (at && frame === p.frame) finger('pointerup', at);
  if (frame === p.frame + 1) mouseAgain();
  return {};
}

/** The input of `role`'s hero in `ping` at `frame` after it settled. */
export function pingInput(role: 'host' | 'guest', frame: number): Frame {
  if (role === 'guest' && VIEW_PRESSES.includes(frame)) return { keys: ['v'] };
  for (const p of PINGS) {
    if (p.by !== role) continue;
    const input = p.how.includes('minimap') ? pressInput(p, frame) : ctrlInput(p, frame);
    if (input) return input;
  }
  return {};
}

/** A ping as one game shows it in one frame: who sent it (its slot), what and where, how long it has shown, whether
 *  its pin and ring show in the world, and the arena's point where the minimap drew it lately (none: not drawn). */
export interface PingSample {
  slot: number; kind: string; x: number; z: number; r: number; foe: number | null; age: number;
  pin: boolean; ring: boolean; map: XZ | null;
  /** a foe's ping in view: its pin's point across the screen from the foe's middle (css px) */
  offFoe?: number | null;
  /** its pin held at the screen's edge (off screen), and where its head is on the page (css px) */
  edge: boolean; head: [number, number];
}

/** Every ping this game shows this frame (none in an older tree), and what its finger was last over on the minimap. */
export function pingsNow(): {
  pings: PingSample[];
  pressedOn: string;
  preview: PreviewSample | null;
  view: ViewSample;
} {
  const pings = (pingUi?.pingsOnScreen() ?? []).map(p => ({
    ...p,
    map: p.map ? fromMinimap(p.map[0], p.map[1]) : null,
  }));
  return { pings, pressedOn, preview: pingUi?.pingPreview?.() ?? null, view: viewNow() };
}

/** The view a game shows in one frame: its kind and whether it has settled there, the page's size and the
 *  minimap's box on it (css px: left, top, right, bottom). */
export interface ViewSample {
  mode: string;
  settled: boolean;
  screen: [number, number];
  minimap: [number, number, number, number] | null;
}
function viewNow(): ViewSample {
  const box = minimapDrawn()?.box;
  return {
    mode: viewMode(), settled: viewSettled(), screen: [innerWidth, innerHeight],
    minimap: box && box.w > 0 ? [box.x, box.y, box.x + box.w, box.y + box.h] : null,
  };
}

/** The held key's preview as this game shows it in one frame: what letting go would ping, where, and whether its
 *  pin and ring show. */
export interface PreviewSample { kind: string; x: number; z: number; pin: boolean; ring: boolean }

/** Each scenario starts with no finger on the minimap. */
export function resetPings(): void { pressedOn = ''; }
