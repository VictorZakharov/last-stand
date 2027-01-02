import type { Lab, Pictured, Report } from './lab';
import { boxOf } from './lab';
import { touchMode } from './uiTouch';
import { toVillage } from './village';
import { villageMapOpen } from '../../../src/ui/villageMap';
import { leavesShown } from '../../../src/ui/villageMapLeaves';
import { elementAt } from '../../../src/ui/kit/forward';
import { localMap, mapMark, type MapPage } from '../../../src/ui/roadMap';
import { BANK, EAST_SILL, roadX, WAGON_END } from '../../../src/data/wagon';
import { GATE } from '../../../src/data/castlePlan';
import { VILLAGE_ARCH } from '../../../src/data/villageGrown';

/** Track a road marker all the way through the paper's two gates. */
function trace() {
  if (localMap(null) !== 'village' || localMap('wagon') !== 'region') throw Error('Wrong local map');
  for (const room of ['castle', 'castleHigh', 'castleKeep']) {
    if (localMap(room) !== 'castle') throw Error('Wrong map for ' + room);
  }
  const west = mapMark('region', null, VILLAGE_ARCH.x, VILLAGE_ARCH.z)!;
  const east = mapMark('region', 'castle', GATE.x, BANK)!;
  let last = west;
  for (let z = EAST_SILL; z >= WAGON_END; z--) {
    const p = mapMark('region', 'wagon', roadX(z), z)!;
    if (!(p.u > 0 && p.u < 1 && p.v > 0 && p.v < 1)) throw Error('Off map at ' + z);
    if ((z === EAST_SILL || z === WAGON_END) && Math.abs(p.turn) > 0.001) throw Error('Wrong turn at gate');
    if (Math.hypot(last.u - p.u, last.v - p.v) > 0.009) throw Error('Marker jump at ' + z);
    last = p;
  }
  if (Math.hypot(last.u - east.u, last.v - east.v) > 0.001) throw Error('Missing castle bridge');
  const foot = mapMark('castle', 'castle', GATE.x, BANK)!;
  if (foot.v > 0.95) throw Error('Bridge outside the detail map');
  if (mapMark('castle', null, 0, 0) || mapMark('village', 'wagon', 0, 0)) throw Error('Wrong location on zoom');
}

/** Use the same controls a player uses, on the original eight moving leaves. */
export async function wagonMap(lab: Lab): Promise<Report> {
  trace();
  await toVillage(lab);
  await lab.reduceMotion(false);
  const root = document.getElementById('vmap')!;
  const phone = innerHeight <= 500;
  const use = async (button: HTMLElement) => {
    if (!phone) return lab.clickOn(button);
    const b = boxOf(button);
    await lab.tap({ x: b.left + b.width / 2, y: b.top + b.height / 2 });
  };
  const moments: Pictured[] = [], problems: string[] = [];
  const picture = async (name: string) => {
    await lab.step(7);
    moments.push(await lab.screenNow(name));
  };
  // A page switch takes effect before the worker finishes painting. Hold the shot for the new sheet.
  const painted = async (page: MapPage) => {
    const paper = root.querySelector<HTMLElement>('.vm-paper')!;
    const prefix = page === 'region' ? 'wagon ' : page + ' ';
    const { realNow, realFrame } = window.__labClock;
    const start = realNow();
    while (root.dataset.map !== page || !paper.dataset.sheet?.startsWith(prefix)) {
      if (realNow() - start > 20_000) {
        throw Error('Expected ' + page + ' map, got ' + root.dataset.map + ' on ' + paper.dataset.sheet);
      }
      await lab.step(1);
      await realFrame();
    }
  };
  const zoom = async (name: MapPage, shot: string = name) => {
    const link = root.querySelector<HTMLButtonElement>('[data-zoom="' + name + '"]');
    if (!link || link.hidden) throw Error('Missing map zoom for ' + name);
    await use(link);
    await painted(name);
    await picture(shot);
    if (root.dataset.map !== name) throw Error('Zoom failed ' + name);
    const visible = [...root.querySelectorAll<HTMLElement>('.vm-name, .vm-zoom, .vm-close')]
      .map(el => ({ box: boxOf(el), label: el.innerText })).filter(p => p.box.width);
    for (const [i, { box: a, label }] of visible.entries()) {
      if (a.left < 0 || a.right > innerWidth || a.top < 0 || a.bottom > innerHeight) {
        problems.push(label + ' off screen');
      }
      for (const { box: b, label: other } of visible.slice(i + 1)) {
        if (a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top) {
          problems.push(name + ' overlapping ' + label + ', ' + other);
        }
      }
    }
  };
  try {
    if (phone) {
      await touchMode(lab);
      await use(document.querySelector<HTMLElement>('#touch-village .tv-map')!);
    } else await lab.step(1, () => ({ keys: ['m'] }));
    await lab.step(25);
    if (!villageMapOpen() || root.classList.contains('flat')) throw Error('Did not unfold');
    await picture('Unfolding');
    // The moving leaves are 3D panels. The flat sheet replaces them once the fold settles.
    let panels = 0;
    for (let step = 0; step < 37; step++) {
      await lab.step(2);
      panels = Math.max(panels, leavesShown().length);
    }
    if (panels !== 8) throw Error('Expected eight moving panels, saw ' + panels);
    if (root.dataset.map !== 'village' || !root.classList.contains('flat')) throw Error('No local map');
    await painted('village');
    await picture('Wardenhollow');
    await zoom('region', 'Full route');
    await zoom('castle');
    await zoom('region');
    await zoom('village');
    const close = root.querySelector<HTMLElement>('.vm-close')!;
    const b = boxOf(close);
    const x = b.left + b.width / 2, y = b.top + b.height / 2;
    const hit = elementAt(x, y);
    const front = document.elementFromPoint(x, y);
    if (phone) await use(close);
    else await lab.step(1, () => ({ keys: ['escape'] }));
    await lab.step(104);
    if (villageMapOpen() || !root.classList.contains('hidden')) {
      problems.push('Did not fold away ' + JSON.stringify({ wanted: villageMapOpen(), state: root.className,
        box: b, hit: hit?.className, front: front?.id || front?.tagName }));
      await picture('After close');
    }
    const input = phone ? 'phone taps' : 'M and Escape';
    return { text: 'Both gates, eight leaves, two settlements, full map via ' + input, moments, problems };
  } finally {
    await lab.reduceMotion(true);
  }
}
