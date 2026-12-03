// Which foe the study corner's plate shows (#964, world/foePlate.ts): the one the local hero studies, from the moment
// his study begins (`studyChanged`), and after it the last one studied; the Voidling until any is. Its figure is
// engraved from the guide's picture of the foe (ui/guide/portraits.ts), asked for alone as the study begins (the
// guide's others are made once the guide is opened), and the plate is written again once it's come: until then the
// last foe's plate stays up. One canvas, written again for each foe, so one plate alone is on the GPU
// (`PLATE_SIZE`: 896 by 1040, 3.7 MB, some 5 MB with its mip levels; the plate drawn by hand before was 600 by
// 700, 1.7 MB, and blurred where it's read).
import { on } from '../events';
import { studying } from '../game/study';
import { portraitAlone, portraitMade } from '../ui/guide/portraits';
import type { EnemyId } from '../data/enemies';
import { engravingSource } from './foeEngraving';
import { drawFoePlate } from './foePlate';
import { parchment, type Writing } from './rooms';

/** the plate's canvas (px): its page's own size, so its lines are drawn a pixel to a pixel */
export const PLATE_SIZE = { w: 896, h: 1040 };
/** the foe shown before any is studied */
const FIRST: EnemyId = 'imp';
/** the parchment's seed */
const SEED = 91;

/** What the plate shows now: its foe, whether its figure is drawn, and the page written on. */
export const plateShown: { foe: EnemyId | null; figure: boolean; page: Writing | null } = {
  foe: null, figure: false, page: null,
};
/** the foe last asked for (a picture coming back for another is dropped) */
let wanted: EnemyId = FIRST;

/** `foe`'s plate written onto the page, with its figure where its picture is made. */
function written(foe: EnemyId, picture: HTMLCanvasElement | null): void {
  const page = plateShown.page;
  if (!page) return;
  const source = picture ? engravingSource(picture) : null;
  page.write((cx, w, h) => {
    parchment(cx, w, h, SEED);
    drawFoePlate(cx, w, h, foe, source);
  });
  plateShown.foe = foe;
  plateShown.figure = !!source;
}

/** The plate shows `foe`: at once where its picture is made, else once it is (the plate before it kept till then). */
export function showPlate(foe: EnemyId): void {
  wanted = foe;
  if (plateShown.foe === foe && plateShown.figure) return;
  const made = portraitMade(foe);
  if (made || !plateShown.foe) written(foe, made);
  if (made) return;
  void portraitAlone(foe).then((picture) => {
    if (wanted === foe && picture) written(foe, picture);
  });
}

/** The plate's page hung (the library's build, world/scrollShelf.ts): its first foe's frame and words written, its
 *  figure once a study asks for a picture. */
export function hangPlate(page: Writing): void {
  plateShown.page = page;
  plateShown.foe = null;
  plateShown.figure = false;
  written(wanted, portraitMade(wanted));
}

on('studyChanged', () => {
  const foe = studying()?.foe;
  if (foe) showPlate(foe);
});
