// An absolute child of a non-scrolling screen is a separate layout boundary.
// Remember that boundary once when a panel is attached. A layout invalidates
// only the changed boundaries, even if thousands of boxes have been read.
interface Layer {
  id: number;
  absolute: boolean;
  screen: Panel;
  revision: number;
}

interface Panel {
  parent: number | null;
  scrolls: boolean;
  layer?: Layer;
}

export interface Rect { x: number; y: number; w: number; h: number }

export class PanelRects {
  private panels = new Map<number, Panel>();
  private cache = new Map<number, { box: Rect | null; layer?: Layer; revision: number }>();
  private changed = new Set<Layer>();
  private global = true;
  private revision = 0;
  private shared = 0;

  get dirty(): boolean { return this.global || this.changed.size > 0; }

  parent(id: number): number | null | undefined { return this.panels.get(id)?.parent; }

  // The host attaches parents first. Moves only reorder siblings. Reusing an
  // id after removing a subtree always gives it its new parent's boundary.
  make(id: number, parent: number | null, absolute: boolean, scrolls: boolean): void {
    const above = parent === null ? undefined : this.panels.get(parent);
    const layer = above?.parent === null ? { id, screen: above, absolute, revision: 0 } : above?.layer;
    this.panels.set(id, { parent, scrolls, layer });
    this.cache.delete(id);
    this.change(id);
  }

  remove(id: number): void {
    this.change(id);
    this.panels.delete(id);
    this.cache.delete(id);
  }

  restyle(id: number, absolute: boolean, scrolls: boolean): void {
    const panel = this.panels.get(id);
    if (panel) {
      panel.scrolls = scrolls;
      if (panel.layer?.id === id) {
        if (panel.layer.absolute !== absolute) this.global = true;
        panel.layer.absolute = absolute;
      }
    }
    this.change(id);
  }

  private independent(id: number): Layer | undefined {
    const layer = this.panels.get(id)?.layer;
    return layer?.absolute && !layer.screen.scrolls ? layer : undefined;
  }

  change(id?: number): void {
    if (this.global) return;
    const layer = id === undefined ? undefined : this.independent(id);
    if (layer) this.changed.add(layer);
    else this.global = true;
  }

  needsLayout(id: number): boolean {
    if (this.global) return true;
    if (!this.changed.size) return false;
    const layer = this.independent(id);
    return !layer || this.changed.has(layer);
  }

  /** Held reads keep the last committed layout until the renderer actually updates. */
  commit(): void {
    if (!this.dirty) return;
    if (this.global) this.cache.clear();
    else {
      this.shared = ++this.revision;
      for (const layer of this.changed) layer.revision = this.shared;
    }
    this.global = false;
    this.changed.clear();
  }

  get(id: number): Rect | null | undefined {
    const entry = this.cache.get(id);
    if (!entry) return undefined;
    return entry.revision === (entry.layer?.revision ?? this.shared) ? entry.box : undefined;
  }

  set(id: number, box: Rect | null): void {
    const layer = this.independent(id);
    this.cache.set(id, { box, layer, revision: layer?.revision ?? this.shared });
  }

  clear(): void {
    this.cache.clear();
    this.global = true;
    this.changed.clear();
  }
}
