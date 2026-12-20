// `lab ui`'s `coop` and room states: Play together rendered again with nothing new rewrites nothing and dims nothing
// (from play: "bug when creating the room, it flickers a few times", "also when restoring the tab, it flickers too").
// The friends' views render the dialog as a room opens, every 8 s and as the tab is looked at again, and each render
// wrote its body afresh, a new tree the engine's kit drew from scratch; out of a room, each check of the server drew
// every pane dimmed while it asked. Here the dialog is opened again (out of a room that asks the server again) and
// rendered twice, its body watched: any of its children replaced, or a pane dimmed, is a flicker.
// `--canary` turns `COOP_STILL` off, the dialog written and the server asked as before, which must be caught.
import * as coop from '../../../src/ui/coop';
import type { Lab } from './lab';
import type { Planted } from './uiKit';

/** what the check found: its lines and its problems */
export interface StillFound { lines: string[]; problems: string[] }

/** the canary's plant, as `lab ui`'s state looks for it (`caught` in ../uiKit.ts) */
export const STILL_CANARY: Planted = { name: 'rewrote the dialog', what: 'the dialog written afresh at every render' };

/** frames for the server's answer and the kit to settle after the dialog is opened again */
const SETTLE = 2;

/** The dialog's hold where this commit has it (read off the namespace: main hasn't it, and a named import of it
 *  stops the page loading on an A/B's other side). */
function holdStill(on: boolean): void {
  const hold = (coop as { COOP_STILL?: { on: boolean } }).COOP_STILL;
  if (hold) hold.on = on;
}

/** What happened to the body while it was watched: its children replaced, and panes dimmed. */
interface Changes { rewrites: number; dimmed: number }

/** Watches `body` for its children replaced and a pane dimmed, till the returned call stops it and says what came. */
function watchBody(body: HTMLElement): () => Changes {
  const seen: Changes = { rewrites: 0, dimmed: 0 };
  const watch = new MutationObserver((records) => {
    for (const record of records) {
      if (record.type === 'childList' && record.target === body) seen.rewrites++;
      const target = record.target as Element;
      if (record.type === 'attributes' && target.classList.contains('coop-pane') && target.classList.contains('off')) {
        seen.dimmed++;
      }
    }
  });
  watch.observe(body, { childList: true, subtree: true, attributes: true, attributeFilter: ['class'] });
  return () => {
    watch.takeRecords();
    watch.disconnect();
    return seen;
  };
}

/** The dialog opened again and rendered twice as `state` shows it, with `canary` written and asked as before. */
export async function rendersStill(state: string, canary: boolean, lab: Lab): Promise<StillFound> {
  const body = document.querySelector<HTMLElement>('#coop .coop-body');
  if (!body) return { lines: [], problems: [`${state}: no dialog body to watch`] };
  // (settled first: the state's own steps may still be answered by the server's check)
  await lab.step(SETTLE);
  holdStill(!canary);
  const stop = watchBody(body);
  coop.openCoop(true);
  await lab.step(SETTLE);
  coop.renderCoop();
  coop.renderCoop();
  await lab.step(1);
  const { rewrites, dimmed } = stop();
  holdStill(true);
  const lines = [`  rendered again with nothing new: ${rewrites} rewrites, ${dimmed} panes dimmed`];
  const problems: string[] = [];
  if (rewrites) problems.push(`${state}: rendering with nothing new rewrote the dialog ${rewrites} times`);
  if (dimmed) problems.push(`${state}: asking the server again dimmed ${dimmed} panes`);
  return { lines, problems };
}
