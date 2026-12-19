// Which of the kit's sheets follow their page while a tally runs (#1568): a sheet's tree is followed only when
// something it reads may have changed (`src/ui/kit/sheetDirty.ts`), so a sheet followed frame after frame in a
// steady phase is one something keeps waking, and the DOM calls its follow makes (`Element.matches`, a class read a
// node) are what `lab domcalls` counts under `kit/sheet.ts`. Each tree's tick is wrapped and the nodes it followed
// (`nodesFollowed`) counted by its page element.
import { SheetTree } from '../../../src/ui/kit/sheet';
import { nodesFollowed } from '../../../src/ui/kit/kitCounts';

/** The sheets' follows counted, by tree, while it runs. */
export interface SheetsFollowed {
  /** the frames each tree followed any node in, and the nodes it followed, by its element's name */
  readonly byTree: Map<string, { frames: number; nodes: number }>;
  stop(): void;
}

/** A tree's page element named as a selector would name it. */
function nameOf(element: Element): string {
  if (element.id) return `#${element.id}`;
  const classes = [...element.classList].slice(0, 2).map((name) => `.${name}`).join('');
  return `${element.tagName.toLowerCase()}${classes}`;
}

/** the tree's tick and its root, as the class keeps them (private to TypeScript, there on the object) */
interface TreeInside {
  tick(): void;
  root: { element: Element };
}

/** Every sheet's follows counted, by tree, until `stop`. */
export function countSheetsFollowed(): SheetsFollowed {
  const prototype = SheetTree.prototype as unknown as TreeInside;
  const tick = prototype.tick;
  const byTree = new Map<string, { frames: number; nodes: number }>();
  prototype.tick = function countedTick(this: TreeInside): void {
    const before = nodesFollowed();
    try {
      tick.call(this);
    } finally {
      const nodes = nodesFollowed() - before;
      if (nodes > 0) {
        const name = nameOf(this.root.element);
        const kept = byTree.get(name) ?? { frames: 0, nodes: 0 };
        kept.frames++;
        kept.nodes += nodes;
        byTree.set(name, kept);
      }
    }
  };
  return {
    byTree,
    stop(): void {
      prototype.tick = tick;
    },
  };
}
