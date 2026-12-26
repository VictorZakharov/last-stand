// The old ruins behind the hall of heroes (data/trials.ts `RUINS`, `CRACK`, `STAIR`; its object data/places/ruins.ts):
// what's left of a building older than the village, over the whole ground between the hall's back wall and the
// palisade, reached round either side of the hall. Pure geometry, settling, shadow baking and merging live in
// `ruinsCore.ts` and run off-thread in `ruinsBuild.worker.ts` during boot; this module attaches the runtime wake
// updater, lights and obstacles on the page (falling back to synchronous `buildRuinsCoreSteps` when no worker ran).
import { Mesh, Vec3, type Geometry } from '../../engine/api/index.ts';
import { CHAMBER, stairHole } from '../../data/sunkenTrials';
import { G } from '../../state';
import { driftMist, STAIR_BACK, STAIR_FOOT } from '../trials/stair';
import { lookWake, RUINS_WAKE, wakeAll } from '../trials/stairWake';
import { moveAside } from '../trials/stairRubble';
import { flashFree, type LightSlot } from '../../fx/lights';
import { AHEAD } from '../../engine/pipelinesAside';
import type { PlaceKit } from '../placeKit';
import { onTheMove, standsElsewhere } from '../behindWalls';
import type { MergeDeep } from '../stillMerge';
import { lieUnder, STAIR_DEPTHS } from '../underGround';
import { buildRuinsCoreSteps, fromStair, type BuiltRuins } from '../ruinsCore';
import { consumePrebuiltRuinsSteps, ruinsPending } from '../ruinsWorker';

/** the cold light coming up the stair from the depths (a pooled light) */
const DEPTHS = { up: 2.4, out: 2.6, night: 13, open: 8, reach: 15, near: 30, outlasts: 0.2 };

/** Every solid piece of the ruins as built, its geometry placed in the world and the mesh it was (dev builds, for
 *  `lab trialrocks`: the village merges what stands still as its build ends, so no piece is left to read after). The
 *  lantern's iron, hung off its post or wall, is marked `hangs`. */
export const RUINS_LAID: { pieces: { mesh: Mesh; geometry: Geometry; hangs: boolean }[] } = { pieces: [] };

/** The ruins and the stair, unpacked from the boot worker when available else built in slices on the page. */
export function* buildSteps(kit: PlaceKit): Generator<void | PromiseLike<unknown>, void, undefined> {
  const pending = ruinsPending();
  if (pending) yield pending;
  const { scene, M, obstacles } = kit;
  const mats = { ruinStone: M.ruinStone, fireStones: M.fireStones, ruinHorn: M.ruinHorn, ruinIron: M.ruinIron };
  let built: BuiltRuins | null = yield* consumePrebuiltRuinsSteps(mats);
  if (built) {
    scene.add(built.ruins);
  } else {
    built = yield* buildRuinsCoreSteps(mats, scene, import.meta.env.DEV);
    built.ruins.userData.mergeDeep = { under: STAIR_DEPTHS, made: lieUnder(stairHole()) } satisfies MergeDeep;
  }

  const { stair, lamps, sealed, fallen } = built;
  obstacles.push(...built.obstacles);
  if (import.meta.env.DEV) RUINS_LAID.pieces = built.laid;

  let blocked = true;
  let told: 'asleep' | 'waking' | 'awake' = 'asleep';
  const asleep = wakeAll(false), awake = wakeAll(true);
  let lampOrder: Mesh[] | null = null;
  const [headX, headZ] = fromStair(0, 0);
  const _lamp = new Vec3();
  let handed = false;
  const handOver = (): void => {
    if (handed || stair.node.userData.aheadHanded || !AHEAD.prepare) return;
    handed = true;
    AHEAD.prepare([stair.node]);
  };
  RUINS_WAKE.stair = stair;
  RUINS_WAKE.fallen = fallen;
  const [dx, dz] = fromStair(0, STAIR_BACK + DEPTHS.out);
  const depthsAt = { x: dx, y: STAIR_FOOT + DEPTHS.up, z: dz };
  let depths: LightSlot | null = null, depthsBorn = -1;

  kit.updaters.push((dt, t) => {
    handOver();
    RUINS_WAKE.tick?.(dt);
    const lies = RUINS_WAKE.look ? 'waking' : RUINS_WAKE.isOpen() ? 'awake' : 'asleep';
    const look = RUINS_WAKE.look ?? (lies === 'awake' ? awake : asleep), life = look.life;
    const closed = look.rubble < 1;
    if (closed !== blocked) {
      if (closed) obstacles.push(...sealed);
      else for (const o of sealed) {
        const at = obstacles.indexOf(o);
        if (at >= 0) obstacles.splice(at, 1);
      }
      blocked = closed;
    }
    const night = G.arena?.village?.night ?? 0;
    const breathe = 0.85 + 0.15 * Math.sin(t * Math.PI * 2 * 0.22);
    stair.glyphs.opacity = (0.6 + 0.4 * night) * breathe * Math.min(1, look.runes * 4);
    stair.runes.mesh.geometry.setDrawRange(0, Math.round(look.runes * stair.runes.count) * stair.runes.per);
    stair.runes.mesh.visible = look.runes > 0;
    stair.breath.opacity = (0.57 + 0.28 * night) * breathe * life;
    if (!lampOrder) {
      const far = (glass: Mesh): number => {
        glass.getWorldPosition(_lamp);
        return Math.hypot(_lamp.x - headX, _lamp.z - headZ);
      };
      lampOrder = [...stair.glass, ...lamps].sort((a, b) => far(a) - far(b));
      for (const glass of lampOrder) glass.userData.lit = M.lantern;
      RUINS_WAKE.lamps = lampOrder;
    }
    const litCount = Math.round(look.lanterns * lampOrder.length);
    lampOrder.forEach((glass, i) => {
      const lit = i < litCount ? M.lantern : M.ruinHorn;
      if (glass.material !== lit) glass.material = lit;
    });
    moveAside(stair.rubbleAside, look.rubble);
    if (lies !== told) {
      told = lies;
      if (lies === 'waking') onTheMove(stair.node);
      else standsElsewhere(stair.node);
    }
    lookWake(stair.wake, look, t, RUINS_WAKE.eye);
    driftMist(stair.mist, t);
    const p = G.player?.pos;
    const near = p ? Math.hypot(p.x - depthsAt.x, p.z - depthsAt.z) < DEPTHS.near : false;
    const strength = (DEPTHS.night * night + DEPTHS.open) * breathe * life;
    if (!near || strength < 0.3) return;
    if (!depths || depths.born !== depthsBorn || depths.life <= 0) {
      depths = flashFree({ color: CHAMBER.vein, intensity: strength, distance: DEPTHS.reach, life: DEPTHS.outlasts,
        hold: DEPTHS.outlasts, pos: depthsAt });
      depthsBorn = depths?.born ?? -1;
      return;
    }
    depths.peak = strength;
    depths.hold = DEPTHS.outlasts;
  });
}

/** The ruins and the stair. */
export function build(kit: PlaceKit): void {
  for (const _ of buildSteps(kit)) { /* run synchronously */ }
}
