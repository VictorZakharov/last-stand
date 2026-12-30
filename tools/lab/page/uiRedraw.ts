// The same short sample for every UI state. Work counts do not depend on how
// much time the OS gave this tab. Opening, taking pictures and closing are outside.
import { uiRows } from '../../../src/engine/ui';
import { kitFrame, panelsRemoved } from '../../../src/ui/kit/kitCounts';
import { Panel, panelCount } from '../../../src/ui/kit/panel';
import { followAll } from '../../../src/ui/kit/sheetDirty';
import { countsIn, countsSaid } from './bagOpen';
import type { Lab, Report } from './lab';

/** Observe the actual traversals, including early returns, without adding counters to play. */
export function watchPanels(other?: Panel | null) {
  const visits = { release: 0, refresh: 0, stash: 0 };
  const proto = Panel.prototype, release = proto.releaseTree, refresh = proto.refreshTree;
  proto.releaseTree = function (...args): void {
    visits.release++;
    if (this === other) visits.stash++;
    release.apply(this, args);
  };
  proto.refreshTree = function (...args): boolean {
    visits.refresh++;
    return refresh.apply(this, args);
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
    const text = `${state} in ${frames} kit frames, ${panels} panels, ${rows} draw rows, `
      + `${panelsRemoved() - removed} removed, `
      + `${visits.release} release visits, ${visits.refresh} refresh visits, ${countsSaid(counts)}`;
    return { text, problems, moments: [] };
  } finally {
    stop();
  }
}
