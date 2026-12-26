// Which panels the kit took away in a moment, by the page's elements they were drawn for: a count alone
// (`panelsRemoved`) says a swap in the bag made 303 panels again, never whose. Every element drawn is read with its
// panel before the moment (`panelsDrawn`), and after it those whose panel is gone are named (`takenSaid`): the
// outermost ones, by what holds them, each as gone off the page with its element or made again for an element still
// there, the fault.
import { drawnFor, drawsItself } from '../../../src/ui/kit/press';

/** A panel as the kit has it, as much of it as is read here. */
type Drawn = NonNullable<ReturnType<typeof drawnFor>>;

/** An element drawn at a moment: its panel, how many panels that is with those inside it, and what held it then (one
 *  written afresh is off the page by the time it's named). */
interface DrawnThen { panel: Drawn; size: number; parent: Element | null; holder: string }

/** The elements drawn at a moment. */
export type PanelsDrawn = ReadonlyMap<Element, DrawnThen>;

/** the holders named in a line at most, the ones that lost the most panels first */
const NAMED_MOST = 6;

/** `panel` and every panel inside it, counted. */
function sizeOf(panel: Drawn): number {
  let size = 1;
  for (const inside of panel.childSet) size += sizeOf(inside);
  return size;
}

/** Every element inside the kit's screens drawn by a panel of its own now. */
export function panelsDrawn(): PanelsDrawn {
  const drawn = new Map<Element, DrawnThen>();
  for (const element of document.querySelectorAll('.kit-mirror, .kit-mirror *')) {
    const panel = drawsItself(element) ? drawnFor(element) : null;
    if (!panel || panel.gone) continue;
    const parent = element.parentElement;
    drawn.set(element, { panel, size: sizeOf(panel), parent, holder: holderOf(parent) });
  }
  return drawn;
}

/** An element said shortly: its tag, its id and its classes. */
function named(element: Element): string {
  const id = element.id ? `#${element.id}` : '';
  const classes = [...element.classList].slice(0, 2).map((name) => `.${name}`).join('');
  return `${element.tagName.toLowerCase()}${id}${classes}`;
}

/** What holds an element whose parent is `parent`: the parent, and the nearest element round it with an id. */
function holderOf(parent: Element | null): string {
  if (!parent) return 'nothing';
  const around = parent.id ? null : parent.closest('[id]');
  return around ? `${named(parent)} in #${around.id}` : named(parent);
}

/** The panels taken away under one holder. */
interface Taken { holder: string; again: number; gone: number; panels: number; first: string }

/**
 * What was taken away since `before` was read, said in a line: under each holder, how many elements still on the page
 * had their panel made again and how many went with their element, and the panels that came to.
 */
export function takenSaid(before: PanelsDrawn): string {
  const byHolder = new Map<string, Taken>();
  for (const [element, { panel, size, parent, holder }] of before) {
    if (!panel.gone) continue;
    // (the outermost alone: what's inside one went with it)
    if (parent && before.get(parent)?.panel.gone) continue;
    const taken = byHolder.get(holder) ?? { holder, again: 0, gone: 0, panels: 0, first: named(element) };
    if (element.isConnected) taken.again += 1;
    else taken.gone += 1;
    taken.panels += size;
    byHolder.set(holder, taken);
  }
  const most = [...byHolder.values()].sort((a, b) => b.panels - a.panels);
  const said = most.slice(0, NAMED_MOST).map(({ holder, again, gone, panels, first }) =>
    `${holder}: ${panels} (${again} elements made again, ${gone} gone with theirs, as ${first})`);
  if (most.length > NAMED_MOST) said.push(`${most.length - NAMED_MOST} more places`);
  return said.join('; ') || 'none of an element drawn before';
}
