// The same short sample for every UI state. Work counts do not depend on how
// much time the OS gave this tab. Opening, taking pictures and closing are outside.
import { uiRows } from '../../../src/engine/ui';
import { kitFrame, panelsRemoved } from '../../../src/ui/kit/kitCounts';
import { Panel, panelCount } from '../../../src/ui/kit/panel';
import { sameValue } from '../../../src/ui/kit/panelCompare';
import { followAll } from '../../../src/ui/kit/sheetDirty';
import { countsIn, countsSaid } from './bagOpen';
import type { Lab, Report } from './lab';

/** Observe the actual traversals, including early returns, without adding counters to play. */
export function watchPanels(other?: Panel | null, pause?: Panel | null, menu?: Panel | null) {
  const visits = { release: 0, refresh: 0, stash: 0, pause: 0, menu: 0 };
  const proto = Panel.prototype, release = proto.releaseTree, refresh = proto.refreshTree;
  proto.releaseTree = function (...args): boolean {
    visits.release++;
    if (this === other) visits.stash++;
    return release.apply(this, args);
  };
  proto.refreshTree = function (...args): boolean {
    const start = visits.refresh++;
    const result = refresh.apply(this, args);
    if (this === pause) visits.pause += visits.refresh - start;
    if (this === menu) visits.menu += visits.refresh - start;
    return result;
  };
  return { visits, stop() {
    proto.releaseTree = release;
    proto.refreshTree = refresh;
  } };
}

/** Count changes over the same interval in every open state. */
export async function redraw(lab: Lab, state: string, canary: boolean): Promise<Report> {
  await lab.step(4);
  const panels = panelCount(), rows = uiRows(), frame = kitFrame(), removed = panelsRemoved();
  // Group real layout writes by changed field. A moving glint on a fixed bar
  // and a new label can have the same visit count but very different causes.
  const writes = new Map<string, number>();
  const style = Panel.prototype.style;
  Panel.prototype.style = function (next) {
    const before = this.styled;
    const result = style.call(this, next);
    if (before !== this.styled) {
      const fields = (Object.keys(next) as (keyof typeof next)[]).filter(k => !sameValue(before[k], next[k]));
      const key = (this.styled.position ?? 'relative') + ' ' + fields.join('+');
      writes.set(key, (writes.get(key) ?? 0) + 1);
    }
    return result;
  };
  const { visits, stop } = watchPanels();
  try {
    const counts = await countsIn(async () => {
      if (canary) followAll();
      await lab.step(12);
    });
    const frames = kitFrame() - frame;
    const problems = [];
    if (!panels || !frames) problems.push(`${state}: no active kit sample`);
    if (canary && !counts.followed) problems.push(`${state}: missed a forced follow of every sheet`);
    // Catch a single moving sheen waking the whole chess sheet. The sheen
    // rests between passes. Avoid charging it for other changes or a canary.
    if (state === 'chessWisp' && !canary && writes.size === 1 && (writes.get('absolute inset') ?? 0) >= 4
        && panelsRemoved() === removed && visits.release + visits.refresh > panels) {
      problems.push('The slider reflection revisited more than a full screen of labels');
    }
    const text = `${state} in ${frames} kit frames, ${panels} panels, ${rows} draw rows, `
      + `${panelsRemoved() - removed} removed, `
      + `${visits.release} release visits, ${visits.refresh} refresh visits, ${countsSaid(counts)}`;
    const fields = [...writes].sort((a, b) => b[1] - a[1]).slice(0, 6).map(([key, n]) => `${key} ×${n}`);
    const detail = fields.length ? ' / layout writes ' + fields.join(', ') : '';
    return { text: text + detail, problems, moments: [] };
  } finally {
    Panel.prototype.style = style;
    stop();
  }
}
