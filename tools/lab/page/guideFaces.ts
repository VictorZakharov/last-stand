// A first visit to Heroes with no clicks. Clicking weapons changes the portrait queue and its budget.
import { CLASSES, CLASS_IDS } from '../../../src/data/classes/index';
import { headFor } from '../../../src/entities/models/head';
import { heroFaceNow } from '../../../src/entities/models/person/growing';
import { drawnOpacity } from '../../../src/ui/kit/press';
import { pageMade } from '../../../src/ui/guide/guideSheet';
import { portraitMade, portraitPieces, portraitPlant, type Who } from '../../../src/ui/guide/portraits';
import { boxOf, type Lab, type Pictured, type Report } from './lab';
import { inGuide } from './guideShown';
import { FACES_MS } from './guideHeroTimes';

/** Times on the browser clock, relative to G. The build's own work can be spread across many frames. */
interface Visit {
  id: Who;
  prepared: boolean;
  start?: number;
  head?: number;
  ready?: number;
  work: number;
  staged?: number;
  draw?: number;
  shown?: number;
}

const now = (): number => window.__labClock.realNow();
const ms = (at?: number): string => at === undefined ? 'missing' : `${Math.round(at)} ms`;

/** A tab has to show its own painting. An empty ring after a failed draw also loses its spinner. */
function visible(id: Who): boolean {
  const place = inGuide(`.gd-entry .gd-mini[data-foe="${id}"]`);
  return !!place && !place.matches('.waiting, .none') && !!portraitMade(id) && drawnOpacity(place) > 0
    && boxOf(place).width > 0 && pageMade(place);
}

/** Follow the two drawn layers, including their handoff. Record the transition at 30 fps on the lab clock. */
async function handoff(lab: Lab, film: boolean, moments: Pictured[], problems: string[]): Promise<string> {
  const place = inGuide('.gh-hero');
  const standing = inGuide('.gh-standing');
  const pose = inGuide('.gh-pose');
  if (!place || !standing || !pose) {
    problems.push('no standing hero in the opening frame');
    return 'missing Hall hero';
  }
  const id = place.dataset.foe as Who;
  const start = now();
  let mixed = 0;
  let ready = false;
  const clock = window.__labClock;
  const frame = clock.frame;
  try {
    if (film) {
      clock.flow(false);
      clock.frame = 1000 / 60;
    }
    for (let i = 0; i < 240 && now() - start < 8000; i++) {
      const was = drawnOpacity(standing);
      const art = drawnOpacity(pose);
      if (Math.abs(was + art - 1) > .02) {
        problems.push(`${id} opacity gap: Hall ${was}, pose ${art}`);
        break;
      }
      if (art > 0 && art < 1) mixed++;
      if (film && i % 2 === 0) {
        moments.push(await lab.screenNow('fade' + String(i / 2).padStart(3, '0'), [], '.gh-hero'));
      }
      if ((!film || i % 2 === 0) && art === 1 && portraitMade(id) && pageMade(pose)
        && !place.matches('.waiting, .none')) {
        ready = true;
        break;
      }
      await lab.step(1);
      await clock.realFrame();
    }
  } finally {
    clock.frame = frame;
    if (film) clock.flow(true);
  }
  if (!ready) problems.push(`${id} never replaced the standing hero`);
  if (!mixed && !lab.motionReduced) problems.push(`${id} did not fade in`);
  if (mixed && lab.motionReduced) problems.push(`${id} animated with reduced motion`);
  return `${id} after Hall hero, ${mixed} blended frames`;
}

/** Time each portrait until it reaches its tab, without forcing a readback or changing the guide's work. */
export async function guideFaces(lab: Lab, faceless: boolean, film = false): Promise<Report> {
  const tabs: Visit[] = CLASS_IDS.map((cls) => ({
    id: `hero:${cls}`, prepared: !!heroFaceNow(headFor(CLASSES[cls].model)), work: 0,
  }));
  if (!tabs.length || tabs.some(({ id }) => portraitMade(id))) throw new Error('lab: expected uncached hero faces');
  localStorage.setItem('last-stand.guide-page', JSON.stringify({ section: 'heroes' }));
  const failed = tabs[0].id;
  if (faceless) portraitPlant.failNext = failed;
  const began = now();
  let before = portraitPieces.at(-1);
  let opened: number | undefined;
  let art: number | undefined;
  let frames = 0;
  const sheet: string[] = [];
  try {
    await lab.press('KeyG');
    while (now() - began < FACES_MS * 2) {
      await lab.step(1);
      frames++;
      const at = now() - began;
      if (opened === undefined && inGuide('.gd-body.heroes')
        && !document.querySelector('#guide.hidden, #guide.coming')) {
        opened = at;
      }
      // The guide keeps only its latest pieces. Read the new ones before the next frame can displace them.
      const fresh = before ? portraitPieces.lastIndexOf(before) + 1 : 0;
      for (let i = fresh; i < portraitPieces.length; i++) {
        const piece = portraitPieces[i];
        if (piece.what.startsWith('Hall ')) {
          sheet.push(`${piece.what} at ${ms(piece.at - began)} in ${ms(piece.ms)}`);
        }
        const tab = tabs.find(({ id }) => piece.what.startsWith(`${id}:`));
        if (!tab) continue;
        tab.start ??= piece.at - began;
        tab.work += piece.ms;
        if (piece.what.includes(': fitting head')) tab.head ??= piece.at - began;
        if (piece.what.endsWith('staged and framed')) tab.ready = piece.at - began;
        if (piece.what.endsWith('handed over')) tab.staged = piece.at + piece.ms - began;
        if (piece.what.endsWith('drawn')) tab.draw ??= piece.at - began;
      }
      before = portraitPieces.at(-1);
      if (opened !== undefined) {
        const standing = inGuide('.gh-standing');
        if (art === undefined && standing && drawnOpacity(standing) === 1 && pageMade(standing)) art = at;
        if (faceless && standing && drawnOpacity(standing) > 0 && drawnOpacity(standing) < 1) {
          throw new Error('lab: the standing hero faded with reduced motion');
        }
        for (const tab of tabs) if (tab.shown === undefined && visible(tab.id)) tab.shown = at;
        if (tabs.every((tab) => tab.shown !== undefined || inGuide(`.gd-mini.none[data-foe="${tab.id}"]`))) break;
      }
      await window.__labClock.realFrame();
    }
  } finally {
    portraitPlant.failNext = null;
  }
  const large = art === undefined ? 'still loading' : ms(art);
  const lines = [`Heroes after G, untouched: page ${ms(opened)}, large hero ${large}, ${frames} frames`];
  lines.push(...sheet);
  for (const entry of performance.getEntriesByType('mark')) {
    if (entry.startTime > began && entry.name.startsWith('people come ')) {
      lines.push(`${entry.name.split(' {')[0]} from worker ${ms(entry.startTime - began)}`);
    }
  }
  for (const tab of tabs) {
    if (tab.start === undefined) continue;
    lines.push(`${tab.id}: started ${ms(tab.start)}, body built ${ms(tab.head)}, `
      + `head ready ${ms(tab.ready)}, meshes ready ${ms(tab.staged)}, `
      + `first draw ${ms(tab.draw)}, tab shown ${ms(tab.shown)} (work ${ms(tab.work)})`);
  }
  const caught = faceless && opened !== undefined && tabs[0].shown === undefined
    && !!inGuide(`.gd-mini.none[data-foe="${failed}"]`);
  const late = tabs.filter((tab) => !(caught && tab.id === failed)
    && (tab.shown === undefined || tab.shown > FACES_MS));
  const problems = late.map((tab) => `${tab.id} shown ${ms(tab.shown)}, limit ${FACES_MS} ms`);
  if (!tabs.some((tab) => tab.prepared)) problems.push('no Hall heads ready before G');
  for (const tab of tabs) {
    const face = portraitMade(tab.id);
    if (!face) continue;
    if (tab.prepared && (tab.shown !== opened || tab.head !== undefined)) {
      problems.push(`${tab.id} had a Hall head but missed the opening frame or rebuilt its body`);
    }
    const { data } = face.getContext('2d')!.getImageData(0, 0, face.width, face.height);
    let filled = 0;
    for (let at = 3; at < data.length; at += 4) if (data[at] > 128) filled++;
    const share = filled / (face.width * face.height);
    const source = tab.prepared ? 'Hall head ready' : 'no Hall head yet';
    lines.push(`${tab.id} ${source}, tab shown ${ms(tab.shown)}, filled ${Math.round(share * 100)}%`);
    if (share < .15) problems.push(`${tab.id} is empty`);
  }
  if (opened === undefined) problems.push('the guide never opened on Heroes');
  if (caught) lines.push(`canary: caught a missing ${failed} tab`);
  else if (faceless) problems.push('the failed portrait was missed');
  if (opened === undefined) return { text: lines.join('\n'), problems };
  if (art !== opened) problems.push('Hall hero missed the first visible frame');
  const moments = [await lab.screenNow('Hero tabs')];
  lines.push(await handoff(lab, film, moments, problems));
  moments.push(await lab.screenNow('Weapon pose'));
  return { text: lines.join('\n'), problems, moments };
}
