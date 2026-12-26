// Which foe the study corner's plate shows (#964, world/foePlate.ts): the one the local hero studies, from the moment
// his study begins (`studyChanged`), and after it the last one he studied, kept in his profile (`lastStudied`) and
// shown as he walks into the library; the Voidling until any is. Its figure is engraved from the guide's picture of
// the foe (ui/guide/portraits.ts), asked for alone as the plate is wanted (the guide's others are made once the guide
// is opened), and the plate is written again once it's come: until then the last foe's plate stays up. Hung before
// any picture was asked for, its first plate had no figure until a study began. One canvas, written again for each
// foe, so one plate alone is made (`PLATE_SIZE`: 896 by 1040, 3.7 MB, some 5 MB with its mip levels; the plate drawn
// by hand before was 600 by 700, 1.7 MB, and blurred where it's read), on the GPU only while the library is shown.
import { on } from '../events';
import { studying } from '../game/study';
import { lastStudied } from '../game/insights';
import type { LitMaterial, Texture } from '../engine/api/index.ts';
import { portraitAlone, portraitMade } from '../ui/guide/portraits';
import type { EnemyId } from '../data/enemies';
import { engraveInSlices, engravingSource } from './foeEngraving';
import { drawFoePlate, engravedAt } from './foePlate';
import { letMapGo, mapAgain } from './mapLetGo';
import { plateWritten } from './plateWorker';
import { parchment, type Writing } from './rooms';

import { PLATE_SIZE } from './scrollShelf';
export { PLATE_SIZE };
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

/** a task's pause between the engraving's slices: the page draws its frames meanwhile */
const nextTask = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 0));

/**
 * `foe`'s plate written onto the page, with its figure where its picture is made, if `foe` is still the one wanted
 * as it's done: written in the plate's worker (plateWorker.ts) and drawn onto the page as one picture. Written here
 * (`writtenHere`), the library's plate was a task of 87 to 94 ms on the page as its door was held, nearly all of it
 * its words' `measureText` (#1506): here only where the worker can't write it.
 */
async function written(foe: EnemyId, picture: HTMLCanvasElement | null): Promise<void> {
  const page = plateShown.page;
  if (!page) return;
  const made = await plateWritten(foe, picture, PLATE_SIZE.w, PLATE_SIZE.h, SEED);
  if (!made?.plate) {
    await writtenHere(foe, picture);
    return;
  }
  const plate = made.plate;
  if (wanted !== foe || plateShown.page !== page) {
    plate.close();
    return;
  }
  page.write((cx) => cx.drawImage(plate, 0, 0));
  plate.close();
  plateShown.foe = foe;
  plateShown.figure = made.figure;
}

/** `foe`'s plate written on the page: its figure engraved first a slice of rows a task (`engraveInSlices`), and
 *  the page written once it's done, if `foe` is still the one wanted. */
async function writtenHere(foe: EnemyId, picture: HTMLCanvasElement | null): Promise<void> {
  const page = plateShown.page;
  if (!page) return;
  const source = picture ? engravingSource(picture) : null;
  let engraved: HTMLCanvasElement | undefined;
  if (source) {
    const { scale, pad } = engravedAt(source, PLATE_SIZE.w);
    engraved = await engraveInSlices(source, scale, pad, nextTask);
    if (wanted !== foe || plateShown.page !== page) return;
  }
  page.write((cx, w, h) => {
    parchment(cx, w, h, SEED);
    drawFoePlate(cx, w, h, foe, source, engraved);
  });
  plateShown.foe = foe;
  plateShown.figure = !!source;
}

/** The plate shows `foe`: at once where its picture is made, else once it is (the plate before it kept till then). */
export function showPlate(foe: EnemyId): void {
  wanted = foe;
  if (plateShown.foe === foe && plateShown.figure) return;
  const made = portraitMade(foe);
  if (made || !plateShown.foe) void written(foe, made);
  if (made) return;
  void portraitAlone(foe).then((picture) => {
    if (wanted === foe && picture) void written(foe, picture);
  });
}

/** The plate's page hung (the library's build, world/scrollShelf.ts): its first foe's frame and words written, its
 *  figure once a study asks for a picture. */
export function hangPlate(page: Writing): void {
  plateShown.page = page;
  plateShown.foe = null;
  plateShown.figure = false;
  void written(wanted, portraitMade(wanted));
}

/** the plate's map, once it's hung */
export const plateMap = (): Texture | null | undefined => (plateShown.page?.mesh.material as LitMaterial | undefined)?.map;

on('studyChanged', () => {
  const foe = studying()?.foe;
  if (foe) showPlate(foe);
});
on('roomShown', (room) => {
  if (room !== 'library') { letMapGo(plateMap()); return; }
  mapAgain(plateMap());
  showPlate(studying()?.foe ?? lastStudied() ?? FIRST);
});
