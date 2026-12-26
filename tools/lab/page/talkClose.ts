// tools/lab `talk`'s × in the card's top right corner: clicked by the mouse and tapped by a finger as a player does
// (the browser's own events, through the DevTools protocol) with the box his lines stand in planted under it, each must
// close the talk. The kit tried a box's children in their order alone, so the ×, absolutely placed over his lines but
// before them in the markup, lost its press to them: the click only showed the rest of his lines and the talk stayed
// open (from play on #1063's preview). Its canary puts that order back (`HIT_ORDER` in src/ui/kit/sheetHits.ts,
// found where the commit has it) and the × before his lines in the markup (`beforeHisLines`), and the × must then be
// found leaving the talk open.
import { boxOf, elementUnder, type Lab, type PagePoint, type Pictured } from './lab';
import { plantLayout } from './kitPlant';
import { talkAnswerable, talkOpen } from '../../../src/ui/screens/talk/talk';

/** the most frames the replies may take to be offered after the talk opens */
const REVEAL_MOST = 600;
/** the frames the kit takes to follow the card's children in another order */
const FOLLOW_FRAMES = 6;

/** The kit's hit order, where the commit has it (an A/B's older side hasn't). */
interface HitOrder { positionedOver: boolean }
interface SheetHits { HIT_ORDER?: HitOrder }
const SHEET_HITS = import.meta.glob<SheetHits>('../../../src/ui/kit/sheetHits.ts', { eager: true });
const HIT_ORDER: HitOrder | undefined = Object.values(SHEET_HITS)[0]?.HIT_ORDER;

/** How a player presses the ×. */
export type CloseBy = 'click' | 'tap';

/** What pressing the × did. */
export interface Closed {
  /** the line the report says */
  line: string;
  /** what went wrong */
  problems: string[];
}

/** The ×'s middle where the kit draws it. */
function closeMiddle(close: Element): PagePoint {
  const box = boxOf(close);
  return { x: box.left + box.width / 2, y: box.top + box.height / 2 };
}

/** Whether `point` lies inside `box`. */
function inside(box: DOMRect, point: PagePoint): boolean {
  return point.x >= box.left && point.x < box.right && point.y >= box.top && point.y < box.bottom;
}

/**
 * The canary's `close` put first in his card, before the lines, as it stood when it lost its press; returns how to put
 * it back. On the talk as his whole room every box of the card is placed absolutely, so the last in the markup takes
 * the press whatever the kit's hit order: with the × last there, that order put back alone changed nothing.
 */
async function beforeHisLines(lab: Lab, close: Element): Promise<() => Promise<void>> {
  const card = close.parentElement!;
  const after = close.nextSibling;
  card.prepend(close);
  await lab.step(FOLLOW_FRAMES);
  return async () => {
    card.insertBefore(close, after);
    await lab.step(FOLLOW_FRAMES);
  };
}

/** A name for an element the report can give. */
function named(element: Element | null): string {
  if (!element) return 'nothing';
  const classes = [...element.classList].join('.');
  return classes ? `.${classes}` : element.tagName.toLowerCase();
}

/**
 * The talk's × pressed by `by` (the talk open), the kit's frames run after: whether it closed the talk, and what
 * was under the press, the screen pictured as the player sees it before the press and after into `moments`. With
 * `canary` the kit's old hit order and the ×'s old place are planted for the press, and put back after.
 */
export async function pressClose(lab: Lab, by: CloseBy, canary: boolean, moments: Pictured[]): Promise<Closed> {
  const close = document.querySelector('#talk .tk-close');
  if (!close || !talkOpen()) {
    return { line: `× by ${by}: no talk open`, problems: [`talk: no talk open to close by the × (${by})`] };
  }
  // (his words up, as a player sees them before reaching for the ×, and their box made as tall as the screen: under it)
  await lab.until(talkAnswerable, REVEAL_MOST, 'his lines never all showed');
  await lab.step(3);
  const placeBack = canary ? await beforeHisLines(lab, close) : null;
  const at = closeMiddle(close);
  const foot = document.querySelector<HTMLElement>('#talk .tk-foot')!;
  const layoutBack = await plantLayout(lab, foot, { height: innerHeight });
  const putBack = async (): Promise<void> => {
    await layoutBack();
    await placeBack?.();
  };
  const says = boxOf(foot);
  if (!inside(says, at)) {
    const problem = `talk: his lines don't reach under the × (${by})`;
    await putBack();
    return { line: `× by ${by}: his lines don't reach under it`, problems: [problem] };
  }
  const planted = canary && HIT_ORDER;
  if (planted) HIT_ORDER.positionedOver = false;
  try {
    const under = elementUnder(at.x, at.y);
    const pressed = by === 'click' ? 'clicked' : 'tapped';
    const before = `his lines shown, the × in the corner, to be ${pressed}`;
    moments.push(await lab.screen(`talk-close-${by}-before`, [before]));
    if (by === 'click') await lab.click(at);
    else await lab.tap(at);
    await lab.step(5);
    const open = talkOpen();
    const after = `the × ${pressed}: the talk ${open ? 'left open' : 'closed'}`;
    moments.push(await lab.screen(`talk-close-${by}-after`, [after]));
    const where = `at ${Math.round(at.x)},${Math.round(at.y)}, ${named(under)} under it`;
    const line = `× ${pressed} ${where}: the talk ${open ? 'left open' : 'closed'}`;
    const problems = open ? [`talk: the × ${pressed} left the talk open (${where})`] : [];
    return { line: canary ? `canary (the kit's old hit order): ${line}` : line, problems };
  } finally {
    if (planted) HIT_ORDER.positionedOver = true;
    await putBack();
  }
}
