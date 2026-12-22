// The Homestead's loft as it runs, on the page (#1506): its builder (world/homeLoft.ts, which a worker may run) lays
// it; here it's thinned for the hero as he walks under it, cut from above as the eye rises over him, and the floor he
// stands on followed as his feet go up the stair.
import { Vec3, Vec4, type Material, Mesh, type Node } from '../engine/api/index.ts';
import { AHEAD } from '../engine/pipelinesAside';
import { G } from '../state';
import { HOUSES } from '../data/houses';
import { LOFT } from '../data/houses/home';
import { seeThrough, seeValue, type SeeThrough } from '../core/seeThrough';
import { showUpper, standAt, standsAloft } from './ground';
import { LOFT_BALUSTERS, LOFT_FADE, LOFT_FLOOR_PASSES, LOFT_NAME } from './homeLoft';
import type { Build } from './rooms';

/** The eye over the loft while the hero stands under it, said to the floor's picking (`showUpper`: a click then goes to
 *  the floor under it). The loft stays drawn (it was cut away whole, a side of the room's own): what hides him of it
 *  thins (`thinnedForHim`). */
/** how far under the loft's floor its underside is (m: its boards and joists, its beams a little lower): an eye over
 *  it, the hero under the loft, picks the floor under it */
const UNDERSIDE = 0.3;
const _him = new Vec3();
/** whether the hero stands under the loft (on the room's floor within its footprint and a hand), set by cutFromAbove */
let heroUnder = (): boolean => false;
/** whether the eye stands over the loft's underside with the hero under it: the loft over him goes whole then */
let eyeOverHim = false;
function cutFromAbove(b: Build, loft: Node): void {
  const _eye = new Vec3();
  let was = false;
  heroUnder = () => {
    const p = G.player?.obj.position;
    if (!p || standsAloft()) return false;
    const [hx, hz] = HOUSES.home.half, { front } = LOFT, { x0 } = LOFT.stair, him = b.g.worldToLocal(_him.copy(p));
    return him.x > x0 - 0.4 && him.x < hx && him.z > -hz && him.z < front + 0.4;
  };
  const side = b.sides.find((s) => s.group === loft);
  if (!side) throw new Error('the loft has no side of the room to be cut from above by');
  side.outside = (eye) => {
      b.g.worldToLocal(_eye.copy(eye));
      const cut = heroUnder() && _eye.y > LOFT.top - UNDERSIDE;
      if (cut !== was) showUpper(!cut);
      was = cut;
      eyeOverHim = cut;
      // (never cut away at once: it fades out whole and back, `thinnedForHim`)
      return false;
  };
}

/** how much of the loft goes from above while he stands under it: all of it, everywhere, eased in and out, as the
 *  hall of heroes' roof goes while he's inside (from Victor's review of #1076: "2nd floor is not thinning properly, it
 *  should disappear like we have for hall of heroes' roof"). A ghost of 0.65 where it stood between the eye and him
 *  laid the loft's rug and bed over the floor's under it; a hole round him cut its deck in a ring ("top being made
 *  100% transparent partially, we should not be doing that") */
export const LOFT_GHOST = 1;
// Bulwark's see_kept cubes each layer's opacity and composites three of them
// for oneLayer. Invert both steps to keep the requested opacity over the ground floor.
const thinning = (opacity: number) => 1 - Math.cbrt(1 - Math.cbrt(1 - opacity));
const GROUND_DECK_OPACITY = .4;
let loftProgress = 0;
// The target floor changes before the first glide frame. Keep all upper
// models drawn until the camera actually reaches the ground, in both directions.
export const loftInView = () => loftProgress > 0;
let moving: { kind: SeeThrough; restore: () => void } | undefined;

// Use the camera's eased progress, including on a reversal. Only the deck
// leaves a faint outline. Borrow the upper pieces for the flight and return
// their exact materials afterwards, without affecting matching wood below.
export function blendLoft(share: number, pieces?: () => Node[]): void {
  loftProgress = share;
  if (!loftKind || !pieces || share <= 0 || share >= 1) {
    moving?.restore();
    moving = undefined;
    return;
  }
  if (!moving) {
    const kind: SeeThrough = { ...loftKind, oneLayer: true, whole: { value: 1 },
      k: { value: new Vec4(0, 0, 0, EVERYWHERE) } };
    const originals = new Map<Mesh, Mesh['material']>(), copies = new Map<Material, Material>();
    const fade = (m: Material) => {
      let copy = copies.get(m);
      if (!copy) {
        copy = seeThrough(m.clone(), 'built');
        Object.defineProperty(copy, 'seeThrough', { value: kind, configurable: true });
        copies.set(m, copy);
      }
      return copy;
    };
    const roots = pieces();
    for (const root of roots) {
      root.traverse(node => {
        if (!(node instanceof Mesh) || originals.has(node)) return;
        const material = node.material;
        originals.set(node, material);
        node.material = Array.isArray(material) ? material.map(fade) : fade(material);
      });
    }
    moving = { kind, restore() {
      for (const [mesh, original] of originals) mesh.material = original;
      for (const copy of copies.values()) copy.dispose();
    } };
  }
  moving.kind.whole.value = thinning(share);
}
/** a kind's `k.w` thinning all of it wherever it stands (`GONE_REACH` in engine/seeKinds.ts: under -100) */
const EVERYWHERE = -1000;
const LOFT_GHOST_RAMP = 0.5;
/** the loft's own kind of see-through: blended, all alike, no hole and no house's rule (`cover`), its share eased by
 *  `loftThinned` */
let loftKind: SeeThrough | null = null;
/** how far the loft is thinned for him (0..1, at an even pace over `LOFT_FADE`; drawn eased at its ends) */
let loftShare = 0;
/** For a harness (tools/lab): how far the loft is thinned for him now (0..1), and the kind it's thinned by. */
export const loftThinned = (): { share: number; kind: SeeThrough | null } => ({ share: loftShare, kind: loftKind });
/** For a harness (tools/lab): the loft thinned at once, as it was (its canary). */
export const LOFT_FADE_HELD = { atOnce: false };

let balusters: Node[] = [];
/** The loft's railings' balusters in the frame or not: left with the railings as a guide over the ground floor, their
 *  dark bars were lost and their brass rings hung in the air (#1666). The posts and handrails stay as the guide. */
function showBalusters(shown: boolean): void {
  for (const group of balusters) {
    if (group.visible === shown) continue;
    group.visible = shown;
    AHEAD.propsRev++;
  }
}

/** The loft's kind's numbers for this frame: its ghost's share by how far he's under it, eased. */
function easeLoft(dt: number): void {
  if (!loftKind) return;
  const arranging = G.arena?.rooms?.home?.arranging;
  const toward = !arranging && heroUnder() && eyeOverHim ? 1 : 0;
  const step = LOFT_FADE_HELD.atOnce ? 1 : dt / LOFT_FADE;
  loftShare += Math.max(-step, Math.min(step, toward - loftShare));
  const eased = loftShare * loftShare * (3 - 2 * loftShare);
  showBalusters(!arranging || loftProgress > 0);
  // Keep the deck and railings as a guide downstairs. Blend just the nearest
  // surface so boards, beams and joists don't stack their opacities.
  const deckOpacity = GROUND_DECK_OPACITY + (1 - GROUND_DECK_OPACITY) * loftProgress;
  loftKind.oneLayer = !!arranging && loftProgress < 1;
  loftKind.whole.value = arranging ? thinning(deckOpacity) : LOFT_GHOST * eased;
  loftKind.k.value.w = loftKind.whole.value > 0 ? EVERYWHERE : 0;
}

/** The loft's materials made its own, each thinned where it stands between the eye and the hero as the village's
 *  props are (core/seeThrough.ts, `prop`): cut away whole while he stood under it, the loft was gone with the camera
 *  pulled out a little, its posts and braces left floating ("Loft should not just disappear like that", from Kenneth's
 *  review of #1076). The room's own materials stay whole: a copy each, made once. They carry a kind of their own,
 *  what's built's with its strength eased in and out as he goes under the loft and out (`easeLoft`): inside a room
 *  what's built is always open round him, so the loft thinned the frame he stepped under it. */
function thinnedForHim(loft: Node, b: Build): void {
  const built = seeValue('built');
  loftKind = {
    focus: built.focus, k: { value: new Vec4() }, minY: built.minY, across: built.across,
    whole: { value: 0 }, ramp: { value: LOFT_GHOST_RAMP }, blended: true,
  };
  loftShare = 0;
  const kind = loftKind;
  const own = new Map<Material, Material>();
  const thinned = (m: Material): Material => {
    let copy = own.get(m);
    if (!copy) {
      own.set(m, copy = seeThrough(m.clone(), 'built'));
      Object.defineProperty(copy, 'seeThrough', { value: kind, configurable: true });
    }
    return copy;
  };
  b.updaters.push((dt) => easeLoft(dt));
  loft.traverse((o) => {
    const mesh = o as Mesh;
    if (!mesh.isMesh) return;
    mesh.material = Array.isArray(mesh.material) ? mesh.material.map(thinned) : thinned(mesh.material);
  });
}

/** The loft its builder laid in room `b` made live: thinned for the hero under it, cut from above, its floor cast
 *  through while he's under it, the floor he stands on followed. */
export function liveLoft(b: Build): void {
  const loft = b.g.getObjectByName(LOFT_NAME);
  if (!loft) throw new Error('the Homestead has no loft to make live');
  const rails = loft.getObjectByName('loft railings');
  if (!rails) throw new Error('the Homestead has no loft railings');
  let casting = true;
  b.updaters.push(() => {
    const cast = !G.arena?.rooms?.home?.arranging || loftProgress >= .5;
    if (cast === casting) return;
    casting = cast;
    // Include the other styles in case the player switches finishes downstairs.
    rails.traverse(part => { if (part instanceof Mesh) part.castShadow = cast; });
    AHEAD.propsRev++;
  });
  cutFromAbove(b, loft);
  balusters = [];
  loft.traverse((part) => { if (part.name === LOFT_BALUSTERS) balusters.push(part); });
  thinnedForHim(loft, b);
  b.wall.letPass(LOFT_FLOOR_PASSES, () => heroUnder());
  // (the floor he stands on, as his feet are: on the loft's at the stair's middle or over)
  b.updaters.push(() => { if (G.player) standAt(G.player.obj.position.y); });
}
