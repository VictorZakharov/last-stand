// The foes a skill held on its key would strike, outlined in red in front of everything (from play, of Hailfletch:
// "lets add red silouette for enemies that are targeted by this skill", then "lets add this targeting for all
// ranger's skills"). A skill's preview names them each frame it shows (`outlineTargets`), on the player's own game
// alone; the outline goes as soon as a frame names none, watched by an effect of its own, so no skill has to say it
// let go. One outline shows at a time (ui/overlay/outline.ts): this takes it while it has foes to show and gives it
// back as it has none, as a ping's and the downed heroes' do.
import { addEffect } from '../../fx/effects';
import { outline, outlinedLook, type OutlineTarget } from '../../ui/overlay/outline';
import { queryFoeRadius } from '../../world/foeGrid';
import type { Node } from '../../engine/api/index.ts';
import type { Enemy } from '../../entities/enemy';

/** the outline's colour: Quarry Mark's red, the game's for a foe aimed at */
const RED = 0xff3030;

/** whether targets are outlined at all (`lab targets --canary` turns it off, which its measure must catch) */
export const TARGET_OUTLINE = { on: true };

/** the targets outlined now: a list kept the same while its foes are, so nothing is made again each frame */
let shown: OutlineTarget[] = [];
/** whether a preview named its foes since the watch last looked, and whether the watch is on */
let named = false;
let watching = false;

/** each foe's outline target as its crowd draws it, kept so the same is given frame after frame */
const crowdTargets = new WeakMap<Enemy, OutlineTarget>();

/** What outlines `foe` as it's drawn now: its rig's meshes (the body it's shown by: a rival's is his hero's), or,
 *  drawn by its kind's crowd, its instance there (named by its id: no rig is borrowed to outline it). */
export function foeOutline(foe: Enemy): Node | OutlineTarget {
  if (foe.hasRig) return foe.shownBody;
  let target = crowdTargets.get(foe);
  if (!target) crowdTargets.set(foe, target = { root: foe.obj, crowd: foe.id });
  return target;
}

const ours = (): boolean => shown.length > 0 && outlinedLook()?.root === shown[0].root;

/** The outline let go, if it's ours. */
function letGo(): void {
  if (ours()) outline(null);
  shown = [];
}

/** Each frame: the outline let go once a frame passes with no preview naming its foes. */
function watch(): void {
  if (watching) return;
  watching = true;
  addEffect({
    update() {
      if (named) {
        named = false;
        return true;
      }
      letGo();
      watching = false;
      return false;
    },
    dispose() {
      letGo();
      watching = false;
    },
  });
}

const _roots: Node[] = [];
const _ids: number[] = [];

/** This frame's targets of the local hero's held skill, outlined at `strength` (0 to 1); none: no outline. */
export function outlineTargets(foes: Iterable<Enemy>, strength = 1): void {
  if (!TARGET_OUTLINE.on) return;
  named = true;
  watch();
  _roots.length = 0;
  _ids.length = 0;
  for (const foe of foes) {
    if (!foe.alive) continue;
    // (a foe drawn by its kind's pose-banked crowd is named to the crowd by its id: no rig is borrowed for it)
    const inCrowd = !foe.hasRig;
    _roots.push(inCrowd ? foe.obj : foe.shownBody);
    _ids.push(inCrowd ? foe.id : -1);
  }
  if (!_roots.length || strength <= 0) {
    letGo();
    return;
  }
  const same = _roots.length === shown.length
    && shown.every((target, i) => target.root === _roots[i] && (target.crowd ?? -1) === _ids[i]);
  if (!same) shown = _roots.map((root, i) => (_ids[i] >= 0 ? { root, crowd: _ids[i] } : { root }));
  outline(shown, RED, strength);
}

/** The foes outlined as targets now (tools/lab reads them). */
export const targetsOutlined = (): readonly Node[] => (ours() ? shown.map((target) => target.root) : []);

const _near: Enemy[] = [];

/** The foes with any of them inside the circle round (x, z) of radius `r` that `takes` says it would strike, into
 *  `out` (emptied first). */
export function foesWithin(x: number, z: number, r: number, takes: (foe: Enemy) => boolean, out: Enemy[]): Enemy[] {
  out.length = 0;
  _near.length = 0;
  queryFoeRadius(x, z, r + 2, _near);
  for (const foe of _near) {
    const reach = r + foe.radius;
    if ((foe.pos.x - x) ** 2 + (foe.pos.z - z) ** 2 < reach * reach && takes(foe)) out.push(foe);
  }
  _near.length = 0;
  return out;
}
