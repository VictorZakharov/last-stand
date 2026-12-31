// A house's upper floor as it runs on the page (the Ember & Oak's, tavernLoftLive.ts; the library's gallery,
// libraryGalleryLive.ts): it fades out whole while the hero is under it with the eye over it, and is left out of the
// frame once it's gone; its boards never open round him, as he stands on them, while what stands on it does where it
// hides him; and a partner on it is hidden with it. The floor he stands on follows his feet up its stair.
import { Material, Mesh, type Node, Vec3, Vec4 } from '../engine/api/index.ts';
import { G } from '../state';
import { holeNow, seeThrough, seeValue, type SeeThrough } from '../core/seeThrough';
import { showUpper, standAt, standsAloft } from './ground';
import { LOFT_FADE } from './homeLoft';
import { ghostOf } from './roomGhosts';
import type { Build } from './rooms';

/** how far under its floor its underside is (m), a kind's `k.w` thinning all of it wherever it stands, and how far
 *  short of him the hole round him ends (m) */
const UNDERSIDE = 0.3, EVERYWHERE = -1000, HOLE_SHORT = 0.25;
const _eye = new Vec3();

/** An upper floor: its group's name, its height, the key its floor's casts pass by, its boards' meshes' name. */
export interface UpperFloor { name: string; top: number; passes: string; deck: string }

/** A kind of see-through of the floor's own. */
function ownKind(): SeeThrough {
  const { focus, minY, across } = seeValue('built');
  return { focus, k: { value: new Vec4() }, minY, across, whole: { value: 0 }, ramp: { value: 0.5 }, blended: true };
}

/** `kind` gone by `share` (0..1), wherever it stands. */
export function goneBy(kind: SeeThrough, share: number): void {
  kind.k.value.set(0, 0, 0, EVERYWHERE);
  kind.whole.value = share;
}

/** The upper floor `floor` of room `b` made live, `also` groups fading with it. Returns its step each frame, which says
 *  how far it's gone (0..1). */
export function liveUpperFloor(b: Build, floor: UpperFloor, also: readonly Node[] = []): (dt: number) => number {
  const loft = b.g.getObjectByName(floor.name), side = b.sides.find((s) => s.group === loft);
  if (!loft || !side) throw new Error(`the room has no ${floor.name} to make live`);
  const under = (): boolean => !!G.player && !standsAloft();
  let over = false, share = 0;
  side.outside = (eye) => {
    const cut = under() && b.g.worldToLocal(_eye.copy(eye)).y > floor.top - UNDERSIDE;
    if (cut !== over) showUpper(!cut);
    over = cut;
    // (never cut away at once: it fades, and is left out of the frame once it's gone)
    return cut && share >= 1;
  };
  const boards = ownKind(), things = ownKind();
  const copies = new Map<SeeThrough, Map<Material, Material>>([[boards, new Map()], [things, new Map()]]);
  const thinned = (kind: SeeThrough) => (m: Material): Material => {
    // (a partition's, of its own kind already)
    if (ghostOf(m) !== m) return m;
    const own = copies.get(kind)!;
    let copy = own.get(m);
    if (!copy) {
      own.set(m, copy = seeThrough(m.clone(), 'built'));
      Object.defineProperty(copy, 'seeThrough', { value: kind, configurable: true });
    }
    return copy;
  };
  for (const group of [loft, ...also]) group.traverse((part) => {
    if (!(part instanceof Mesh) || part.userData.candleFlame) return;
    const to = thinned(part.name === floor.deck || part.userData.roomSurface ? boards : things);
    part.material = Array.isArray(part.material) ? part.material.map(to) : to(part.material);
  });
  b.wall.letPass(floor.passes, under);
  return (dt) => {
    share = Math.max(0, Math.min(1, share + (over ? dt : -dt) / LOFT_FADE));
    const gone = share * share * (3 - 2 * share), hole = holeNow().k;
    for (const kind of [boards, things]) goneBy(kind, gone);
    if (gone <= 0) {
      boards.k.value.set(0, 0, 0, 0);
      things.k.value.set(hole.x, hole.y, hole.z, HOLE_SHORT);
    }
    // (a partner up there hidden with its floor from above, or he'd stand on nothing over the room)
    for (const p of G.players) if (!p.local) p.model.root.visible = !p.remote.upper || share < 0.5;
    if (G.player) standAt(G.player.obj.position.y);
    return gone;
  };
}
