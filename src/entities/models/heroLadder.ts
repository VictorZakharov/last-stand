// A hero drawn from as few triangles as the screen can show of him: a ladder of rungs, each his pieces under an
// index of fewer triangles over the same vertices (nothing moved, so his colours, normals and skin are as they were),
// and each hero on the rung whose error off his surface covers under `HERO_LADDER.px` of the screen's pixels where he
// stands. With 63 partners within 12 m each hero on the screen was some 200 px tall and drawn from 136k triangles,
// 5 to 8 a pixel of him (`lab perf --partners`' census, #1560): his distance alone (`FAR`, 11 m) left every near one
// whole. By what the screen shows of him, never by how many there are. `--tune heroLadder.on=0` goes back to `FAR`.
import { tunable } from '../../core/tuning';
import { G } from '../../state';
import type { Geometry } from '../../engine/api/index.ts';
import { FAR } from './farDetail';
import { ribbonLevel } from '../../engine/pkg/runtime/meshLoad';
import { detailSettled, rungIndex, shadowRungIndex, shadowsWhole } from './shadowDetail';

/** `on`: the ladder (off: whole within `FAR`, the far rung past it); `px`: the most of the screen's pixels a rung's
 *  error may cover; `down`: the share of `px` a coarser rung's must be under before he steps down to it, so he never
 *  flips between two at one distance; `force`: every hero on that rung (a harness's, `lab ladder`), -1 none;
 *  `forced`: which of his pieces `force` puts there, 0 all, 1 the merged alone, 2 those drawn on their own alone;
 *  `hands`: the share of `px` his hands' rungs are held to */
// (`px` 2: at 1 a hero 200 px tall stood on the first rung, 21k triangles for the 17k pixels he covers, 1.3 a pixel;
// at 2 on the second, 0.7: a rung's error is the most any point lies off his surface, most lie far nearer)
// (`hands` 0.5: a hand's fingers lie a millimetre or two apart round a grip, and a rung that welds points within its
// error joined them into one lump on the nearest hero, 4 to 6 px off his whole hand, a review of #1588's pictures;
// at the whole ladder's 1 px he was right, and the scene's triangles twice as many)
export const HERO_LADDER = tunable('heroLadder', { on: 1, px: 2, down: 0.8, force: -1, forced: 0, hands: 0.5 });

/** Which of a hero's pieces a rung is asked for: those merged as one (`heroAsOne.ts`), those drawn on their own, or
 *  his hands among those (held to `HERO_LADDER.hands` of the pixels). */
export type RungOf = 'merged' | 'own' | 'hand';

/** each rung's error off his surface (m): 0 whole, 1 to 4 `rungIndex`'s (`DETAIL` in
 *  `shadowDetail.ts`) */
export const RUNG_ERRORS = [0, 0.004, 0.01, 0.025, 0.06] as const;

/** the coarsest rung */
export const TOP_RUNG = RUNG_ERRORS.length - 1;

/** how many steps of a hair card's ribbon each rung draws as one (`ribbonLevel`) */
export const RIBBON_STEPS = [3, 6, 12, 24] as const;

/** The screen's pixels a metre covers at `distance` from the camera (the canvas's pixels, top to bottom). */
export function pixelsPerMetre(distance: number): number {
  const camera = G.camera;
  const tall = G.renderer.domElement.height;
  const halfView = Math.tan((Math.PI / 360) * camera.fov) / camera.zoom;
  return tall / (2 * Math.max(distance, camera.near) * halfView);
}

/** `texels`: the most of a texel of the sun's map a hero's shadow may be off his surface by (`sunRung`), 0 his
 *  shadow cast at its own 6 mm (`coarseIndex`) whatever the map */
// (2: the map's own filter blurs a shadow over its texels round each, so an edge off by two of them is lost in it)
export const HERO_SHADOW = tunable('heroShadow', { texels: 2 });

/** The coarsest rung whose error is within `HERO_SHADOW.texels` of a texel of the sun's map as the level sizes it
 *  (68 m over 3072 at High: 2.2 cm, 13 cm at Very low), no finer than the rung `drawn` he's drawn from: his shadow
 *  is cast from no more triangles than the map can hold. With 63 partners round him the heroes cast 3.5M of the
 *  frame's 3.8M shadow triangles at 6 mm (`lab perf --partners`' triangles by owner). 0: the shadow's own. */
export function sunRung(drawn: number): number {
  const shadow = G.arena?.moon?.shadow;
  if (!HERO_SHADOW.texels || !shadow || shadowsWhole()) return 0;
  const texel = (shadow.camera.right - shadow.camera.left) / shadow.mapSize.x;
  let fits = 0;
  for (let next = 2; next <= TOP_RUNG; next++) if (RUNG_ERRORS[next] <= HERO_SHADOW.texels * texel) fits = next;
  const rung = Math.max(fits, drawn);
  return rung >= 2 ? rung : 0;
}

/** The rung `force` puts `of` on: whole where `forced` leaves it out. */
function forcedRung(of: RungOf): number {
  const left = (HERO_LADDER.forced === 1 && of !== 'merged') || (HERO_LADDER.forced === 2 && of === 'merged');
  return left ? 0 : Math.min(HERO_LADDER.force, TOP_RUNG);
}

/** The rung a hero stood on at `rung` is drawn from at `distance` from the camera. */
export function rungAt(rung: number, distance: number, of: RungOf): number {
  if (HERO_LADDER.force >= 0) return forcedRung(of);
  if (!HERO_LADDER.on) return distance > (rung > 0 ? FAR.back : FAR.out) ? 1 : 0;
  const perMetre = pixelsPerMetre(distance);
  const px = of === 'hand' ? HERO_LADDER.px * HERO_LADDER.hands : HERO_LADDER.px;
  let fits = 0;
  for (let next = 1; next <= TOP_RUNG; next++) {
    const most = next > rung ? px * HERO_LADDER.down : px;
    if (RUNG_ERRORS[next] * perMetre > most) break;
    fits = next;
  }
  return fits;
}

/** `geometry`'s index at rung `rung` (1 and up), or null for its own (none fewer, or not made yet); `cards`: a
 *  geometry of cards cut by their picture (the hair), whose ribbons are drawn in longer steps instead. */
export function pieceRung(geometry: Geometry, rung: number, cards: boolean): Uint32Array | null {
  if (cards) return geometry.index ? ribbonLevel(geometry.index, RIBBON_STEPS, RIBBON_STEPS[rung - 1]) : null;
  return rungIndex(geometry, (rung - 1) as 0 | 1 | 2 | 3);
}

/** `geometry`'s shadow's index at rung `rung` (2 and up: `sunRung`), or null for the shadow's own. */
export const shadowPieceRung = (geometry: Geometry, rung: number): Uint32Array | null =>
  shadowRungIndex(geometry, (rung - 1) as 1 | 2 | 3);

/** Whether `geometry`'s shadow's index at rung `rung` is settled. */
export const shadowRungSettled = (geometry: Geometry, rung: number): boolean =>
  detailSettled(geometry, `shadow${rung - 1}` as 'shadow1' | 'shadow2' | 'shadow3');

/** Whether `geometry`'s index at rung `rung` is settled (made, or none worth making). */
export function rungSettled(geometry: Geometry, rung: number): boolean {
  return detailSettled(geometry, `rung${rung - 1}` as 'rung0' | 'rung1' | 'rung2' | 'rung3');
}
