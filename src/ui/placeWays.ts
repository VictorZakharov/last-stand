// The ways out of a place on its minimap (`MapWay`, world/placeMap.ts): round badges upright on the screen, a stair's
// chevrons the way it goes, a door, a portal, each a panel of its own over the map (minimapGpu.ts) where `waysLaid.ts` has
// it stand. Painted into the map they were cut by its rim and hidden by his arrow, and one out of the round wasn't there.
import type { MapSpot, MapWay } from '../world/placeMap';
import { Panel } from './kit/panel';
import { layWays, type RoundView, type WayLaid } from './waysLaid';
import { paintBadge, paintTip, PICTURE, ROOM, TIP_BASE, TIP_PICTURE, TIP_POINT, TIP_TURNS } from './wayBadge';

/** a badge's reach zoomed out and closest in (px of the round's 200): a little larger with the props under it */
const BADGE = { least: 8, most: 12.4, each: 1.45 } as const;
/** How far a badge reaches with the map `zoom` times closer (px of the round's 200). */
export const badgeReach = (zoom: number): number => Math.min(BADGE.most, BADGE.least + (zoom - 1) * BADGE.each);

/** What a harness reads: each way marked now, and where (shares of the round's half, from its middle). */
export const WAYS_DRAWN: { at: MapSpot; x: number; y: number; held: boolean }[] = [];

interface Slot { panel: Panel; kind: MapWay['kind'] | null; x: number; y: number; d: number; shown: number; tip: Tip | null }
interface Tip { panel: Panel; turn: number; x: number; y: number; d: number; shown: boolean }

/** The badges' panels, `into` the minimap's. */
export class WayMarks {
  private readonly layer: Panel;
  /** the tips, over the badges' shadows */
  private readonly tips: Panel;
  private readonly slots: Slot[] = [];

  constructor(into: Panel) {
    this.layer = new Panel(into, { position: 'absolute', inset: 0 });
    this.tips = new Panel(into, { position: 'absolute', inset: 0 });
  }

  /** `ways` marked on the round as `view` has it: where each stands. */
  follow(ways: readonly MapWay[], kept: ReadonlySet<MapWay>, view: RoundView): WayLaid[] {
    const laid = layWays(ways, kept, view), { half } = view;
    WAYS_DRAWN.length = 0;
    laid.forEach(({ way, x, y, r, shown, held, tip, toward }, nth) => {
      this.place(nth, way.kind, half + x, half + y, r * ROOM * 2, shown);
      this.point(this.slots[nth], half + x, half + y, r, tip, toward);
      WAYS_DRAWN.push({ at: way.at, x: x / half, y: y / half, held });
    });
    this.hide(laid.length);
    return laid;
  }

  /** Those from the `from`th on put away. */
  hide(from = 0): void {
    for (let nth = from; nth < this.slots.length; nth++) {
      if (this.slots[nth].shown) this.slots[nth].panel.show(false);
      this.slots[nth].shown = 0;
      this.unpoint(this.slots[nth]);
    }
    if (!from) WAYS_DRAWN.length = 0;
  }

  /** The tip of the badge at (midX, midY), `out` px out of it; none of one at its own spot. */
  private point(slot: Slot, midX: number, midY: number, r: number, out: number, toward: number): void {
    if (out < 1) return this.unpoint(slot);
    const tip = (slot.tip ??= { panel: new Panel(this.tips, { position: 'absolute' }), turn: -1, x: Number.NaN, y: 0, d: 0, shown: true });
    const half = (v: number): number => Math.round(v * 2) / 2;
    const turn = ((Math.round((toward / (Math.PI * 2)) * TIP_TURNS) % TIP_TURNS) + TIP_TURNS) % TIP_TURNS;
    const d = half(out / (TIP_POINT + TIP_BASE)), from = r + out - d * TIP_POINT;
    const x = half(midX + Math.cos(toward) * from - d / 2), y = half(midY + Math.sin(toward) * from - d / 2);
    if (tip.turn !== turn) {
      tip.panel.picture(`mm-tip|${turn}`, TIP_PICTURE, TIP_PICTURE, (c) => paintTip(c, turn), true);
      tip.d = 0;
    }
    if (tip.x !== x || tip.y !== y || tip.d !== d) tip.panel.style({ width: d, height: d, inset: [y, 'auto', 'auto', x] });
    if (!tip.shown) tip.panel.show(true);
    Object.assign(tip, { turn, x, y, d, shown: true });
  }

  private unpoint({ tip }: Slot): void {
    if (tip?.shown) tip.panel.show(false);
    if (tip) tip.shown = false;
  }

  private place(nth: number, kind: MapWay['kind'], midX: number, midY: number, wide: number, share: number): void {
    const slot = (this.slots[nth] ??= { panel: new Panel(this.layer, { position: 'absolute' }), kind: null, x: Number.NaN, y: 0, d: 0, shown: 0, tip: null });
    const half = (v: number): number => Math.round(v * 2) / 2;
    const d = half(wide), x = half(midX - d / 2), y = half(midY - d / 2), shown = Math.max(0.05, Math.round(share * 20) / 20);
    if (slot.kind !== kind) {
      slot.panel.picture(`mm-way|${kind}`, PICTURE, PICTURE, (c) => paintBadge(c, kind), true);
      slot.d = 0;
    }
    if (slot.x !== x || slot.y !== y || slot.d !== d) slot.panel.style({ width: d, height: d, inset: [y, 'auto', 'auto', x] });
    if (slot.shown !== shown) {
      if (!slot.shown) slot.panel.show(true);
      slot.panel.look({ opacity: shown });
    }
    Object.assign(slot, { kind, x, y, d, shown });
  }
}
