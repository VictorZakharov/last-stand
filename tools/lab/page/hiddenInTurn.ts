// `byPlace`'s turns (rustCensus.ts): each place hidden while the frame is drawn without it, and shown again as it
// was. A place is passed over where hiding it can't take its draws away (`drawnElsewhere`: a set drawn as one, its
// records kept on its body's root, engine/draws.ts `keepOnNode`), and where it left the scene or was hidden since the
// places were listed (the frames between run the game's frame-time code: a hero's root hidden, his merged meshes are
// let go and merged anew, heroAsOne.ts `sync`).
import type { Node } from './sceneApi.ts';

/** One place's turn: the frame read with it hidden. */
export interface Turn<T> { place: Node; without: T }

/** A place passed over, and the node its meshes are drawn on where that's why (none: it left the scene or was
 *  hidden since it was listed). */
export interface PassedOver { place: Node; drawnOn: Node | null }

/** The node outside `place` that a mesh under it is drawn on (`userData.drawnOn`), if any: hiding `place` hides none
 *  of that mesh's draws, which are shown and hidden with the node they're drawn on. */
export function drawnElsewhere(place: Node): Node | null {
  const under = new Set<Node>();
  const drawnOn: Node[] = [];
  const visit = (node: Node): void => {
    under.add(node);
    const on = node.userData.drawnOn as Node | undefined;
    if (on) drawnOn.push(on);
    node.children.forEach(visit);
  };
  visit(place);
  return drawnOn.find((on) => !under.has(on)) ?? null;
}

/** Whether `node` is under `scene` now, shown or not. */
function underScene(node: Node, scene: Node): boolean {
  for (let at = node.parent; at; at = at.parent) if (at === scene) return true;
  return false;
}

/**
 * `places` hidden in turn under `scene`, `draw` read with each hidden, and each shown again as it was before its turn
 * whatever `draw` did; those whose share can't be read so passed over.
 */
export function hiddenInTurn<T>(places: readonly Node[], scene: Node, draw: () => T):
  { turns: Turn<T>[]; passed: PassedOver[] } {
  const turns: Turn<T>[] = [];
  const passed: PassedOver[] = [];
  for (const place of places) {
    if (!place.visible || !underScene(place, scene)) {
      passed.push({ place, drawnOn: null });
      continue;
    }
    const drawnOn = drawnElsewhere(place);
    if (drawnOn) {
      passed.push({ place, drawnOn });
      continue;
    }
    const shown = place.visible;
    place.visible = false;
    try {
      turns.push({ place, without: draw() });
    } finally {
      place.visible = shown;
    }
  }
  return { turns, passed };
}
