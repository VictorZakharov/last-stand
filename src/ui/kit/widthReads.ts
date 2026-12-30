// The widths and heights a sheet's rules read off panels laid out (`Panel.width`, `Panel.height`), each kept with the
// nodes that read it: a read makes the node reading it lively (followed again next frame) only when the size isn't the
// one read last, and a size that moves after it's read sends the nodes that read it to be followed again. Counted as a
// layout read each time, the guide's hero page's every legend, tray and cell (its rules ask the page's width) stayed
// lively for good, and each frame of its making followed again all it had made so far: 52 follows a frame to 433 by its
// end, 20 to 30 ms. Told to follow whole instead, its tree did so each frame a new legend was first laid out.
import { countLayoutRead, onFrame } from './kitCounts';
import { holdLayout, uiRect } from '../../engine/ui';

/** What's told a size it read moved: the node that read it (none: read outside a node, the whole tree). */
export type Again = (node: object | null) => void;

/** Which of a panel's sizes is read: its width or its height. */
export type Side = 'w' | 'h';

/** A size read: the panel's id, the size last read, who read it (each tree's nodes). */
interface Read {
  id: number;
  size: number | null;
  readers: Map<Again, Set<object | null>>;
}

const reads: Record<Side, Map<object, Read>> = { w: new Map(), h: new Map() };
const pending: Record<Side, Set<Read>> = { w: new Set(), h: new Set() };
const SIDES: readonly Side[] = ['w', 'h'];
/** the tree following now, and the node it's following */
let tree: Again | null = null;
let node: object | null = null;

/** `follow` run as the tree `again` (told which of its nodes read a width that moved). */
export function readingAs<T>(again: Again, follow: () => T): T {
  const was = tree;
  tree = again;
  try {
    return follow();
  } finally {
    tree = was;
  }
}

/** The node followed from now on (what reads a size reads it for this node); the one followed before returned. */
export function readingFor(next: object | null): object | null {
  const was = node;
  node = next;
  return was;
}

/** Panel `id`'s (`panel`) width or height read as `size`: a layout read where it isn't the size read last. */
export function readSize(panel: object, side: Side, id: number, size: number | null): void {
  let read = reads[side].get(panel);
  if (!read) {
    read = { id, size, readers: new Map() };
    reads[side].set(panel, read);
    countLayoutRead();
  } else if (read.size !== size || read.id !== id) {
    read.size = size;
    read.id = id;
    countLayoutRead();
  }
  if (!tree) return;
  let nodes = read.readers.get(tree);
  if (!nodes) read.readers.set(tree, (nodes = new Set()));
  nodes.add(node);
}

/** A panel taken away: its reads forgotten (its id may be another panel's next). */
export function forgetSizes(panel: object): void {
  for (const side of SIDES) {
    const read = reads[side].get(panel);
    if (read) pending[side].delete(read);
    reads[side].delete(panel);
  }
}

/** Coalesce a burst of engine placements. Only check a side anyone read. */
export function sizeChanged(panel: object, side: Side): void {
  const read = reads[side].get(panel);
  if (read) pending[side].add(read);
}

/** Each frame, ahead of the trees: a size read that moved (including a panel first laid out, from none to its
 *  size) tells each tree which of its nodes read it. Skipping a first layout left every sibling past the first that
 *  read an unlaid panel's width (e.g. `#stash`'s 59 cells on a sideways phone, where `.menu-right` starts `display:
 *  none`) settled at 0 px wide while only cell #0 followed again. */
function sizesMoved(): void {
  if (pending.w.size || pending.h.size) holdLayout(movedSince);
}

function movedSince(): void {
  for (const side of SIDES) {
    for (const read of pending[side]) {
      const size = uiRect(read.id)?.[side] ?? null;
      if (size === read.size) continue;
      read.size = size;
      for (const [again, nodes] of read.readers) for (const reader of nodes) again(reader);
      read.readers.clear();
    }
    pending[side].clear();
  }
}

onFrame(sizesMoved);
