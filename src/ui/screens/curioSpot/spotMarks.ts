// The display spots marked in the room while the spot dialog shows (curioSpot.ts), and picked there by a click or a
// tap (from Victor's review of #1076: "forgot to highlight the item being looked at", "also empty spot where ? mark
// it somehow"; and Kenneth's: "also allow clicking on item/place instead of using arrow buttons"). The curio on the
// spot shown is outlined in the game's pointed white, as a seat pointed at is (`entities/sitting.ts`), and so is one
// the pointer is over; every empty spot has a soft halo of light lying under it, brighter where it's the one shown
// or pointed at. A press on the room picks the spot nearest it on the screen, within `PICK_REACH`, as the arrows
// would step there; no press on the room goes through to it while the dialog shows (it would walk the hidden hero).
// The halo is the effects' own (an additive quad on the halo's map, `groundFlash`'s program), so nothing compiles.
import { Mesh, Vec3 } from '../../../engine/api/index.ts';
import * as shapes from '../../../engine/api/shapes/index.ts';
import { DISPLAY_SPOTS, SPOT_IDS, type SpotId } from '../../../data/decor';
import { additive } from '../../../core/materials';
import { haloMap } from '../../../fx/effects';
import { homeDecor, homeToWorld } from '../../../world/homeDecor';
import { outline } from '../../overlay/outline';
import { G } from '../../../state';

/** how near a press or the pointer must come to a spot on the screen to pick it (css px) */
const PICK_REACH = 44;
/** the halo's radius under an empty spot (m), its light, and its light on the spot shown or pointed at */
const HALO = { radius: 0.13, light: 0.55, lit: 1.4, lift: 0.006 } as const;
/** the outline's colour: the game's pointed white */
const POINTED = 0xffffff;

/** the halos, one for each spot, made at the first show */
let halos: Map<SpotId, { m: Mesh; mat: ReturnType<typeof additive> }> | null = null;
/** whether any mark is in the scene now (set as they're drawn, cleared as they're taken away) */
let up = false;
/** where the pointer is (css px), or null off the room */
let pointer: { x: number; y: number } | null = null;
/** what's outlined now, kept so the outline isn't made again every frame */
let lit: { key: string; what: Mesh[] | null } = { key: '', what: null };

/** Spot `s`'s point in the world. */
const worldAt = (s: SpotId): Vec3 => homeToWorld(new Vec3(...DISPLAY_SPOTS[s].at));

/** The spot nearest (x, y) on the screen within `PICK_REACH`, or null. */
function spotNear(x: number, y: number): SpotId | null {
  let best: SpotId | null = null, bestD = PICK_REACH;
  for (const s of SPOT_IDS) {
    const p = worldAt(s).project(G.camera);
    if (p.z > 1) continue;
    const d = Math.hypot((p.x + 1) / 2 * innerWidth - x, (1 - p.y) / 2 * innerHeight - y);
    if (d < bestD) { bestD = d; best = s; }
  }
  return best;
}

/** The meshes of the curio standing on `s` now (the room's piece, or the preview's), or none. */
function pieceOn(s: SpotId | null): Mesh[] {
  const piece = s ? homeDecor().find((p) => p.spot === s && p.shown)?.piece : undefined;
  return piece ? [piece as Mesh] : [];
}

/** Whether any mark is still in the scene (the spot dialog's frame hook puts them away however it closed). */
export const marksUp = (): boolean => up;

/** The marks set for this frame: `shown` the dialog's spot, or null as it closes (everything taken away). */
export function markSpots(shown: SpotId | null): void {
  if (!shown) {
    // (nothing to take away: the dialog's frame hook asks every frame it stays shut)
    if (!up) return;
    if (halos) for (const { m } of halos.values()) m.removeFromParent();
    if (lit.what) outline(null);
    lit = { key: '', what: null };
    pointer = null;
    up = false;
    return;
  }
  if (!halos) {
    halos = new Map();
    const plane = shapes.plane(2, 2).rotateX(-Math.PI / 2);
    for (const s of SPOT_IDS) {
      const mat = additive(0xffe2a0, HALO.light, 1);
      mat.map = haloMap();
      const m = new Mesh(plane, mat);
      m.name = `spot halo ${s}`;
      m.scale.setScalar(HALO.radius);
      halos.set(s, { m, mat });
    }
  }
  const over = pointer ? spotNear(pointer.x, pointer.y) : null;
  for (const [s, { m, mat }] of halos) {
    const empty = !pieceOn(s).length;
    if (!empty) { m.removeFromParent(); continue; }
    if (!m.parent) G.scene.add(m);
    m.position.copy(worldAt(s)).y += HALO.lift;
    mat.color.setHex(0xffe2a0).multiplyScalar(s === shown || s === over ? HALO.lit : HALO.light);
  }
  const what = [...pieceOn(shown), ...(over !== shown ? pieceOn(over) : [])];
  const key = what.map((m) => m.id).join(',');
  if (key !== lit.key) {
    lit = { key, what: what.length ? what : null };
    outline(lit.what, POINTED, 1);
  }
  up = true;
}

/** Presses on the room picked up while `open()` (`pick` the spot pressed, if any): every press on the canvas taken
 *  before the game's own listeners see it. */
export function pickSpots(open: () => boolean, pick: (s: SpotId) => void): void {
  const onRoom = (e: MouseEvent): boolean => open() && e.target instanceof HTMLCanvasElement;
  const press = (e: MouseEvent): void => {
    if (!onRoom(e)) return;
    e.stopPropagation();
    if (e.type !== 'pointerdown') return;
    const s = spotNear(e.clientX, e.clientY);
    if (s) pick(s);
  };
  addEventListener('pointerdown', press, true);
  addEventListener('mousedown', press, true);
  addEventListener('pointermove', (e) => {
    pointer = onRoom(e) && e.pointerType === 'mouse' ? { x: e.clientX, y: e.clientY } : null;
  }, true);
}
