// One order per occupied stool. The host assigns a free spot on the rim,
// then sends it with the mug ledger so all hands reach for the same place.
import { TABLES, type BrewId } from '../data/tavern';
import type { MugLedger } from '../game/mugs';
import { TOP_THINGS } from './tavernTables';
import { occupiedSeat } from './wordwatchSeats';

export type CupAction = 'grab' | 'down' | 'drink';
export type CupState = 'Pouring' | 'Coming' | 'Served' | 'Holding' | 'Drinking' | 'Returning' | 'Empty';
export interface TableOrder {
  who: string;
  brew: BrewId;
  spot: { x: number; y: number; z: number };
  id?: number;
  returning?: boolean;
}

export class TableService {
  private orders = new Map<string, TableOrder>();
  constructor(private ledger: MugLedger) {}

  snapshot() { return [...this.orders.values()]; }
  restore(list: TableOrder[]) { this.orders = new Map(list.map(o => [o.who, o])); }
  forHero(who: string) { return this.orders.get(who); }
  forMug(id: number) {
    for (const o of this.orders.values()) if (o.id === id) return o;
  }

  reserve(who: string, brew: BrewId, right: boolean) {
    const f = occupiedSeat(who)?.faces;
    if (!f || this.orders.has(who)) return;
    const t = TABLES.partyTable;
    // Follow the round rim towards the drinking hand. Keep the space in
    // front of the guest free for their resting arms, even on a busy table.
    const rim = t.r - .07;
    // Bertram serves with his left. The two neighbours sharing a gap get
    // distinct places, with more room on the side his elbow swings through.
    for (const shift of right ? [.475, .37] : [.37, .475]) {
      const side = right ? -shift : shift, along = Math.sqrt(rim * rim - side * side);
      const x = t.x - f.x * along + f.z * side, z = t.z - f.z * along - f.x * side;
      const near = (p: { x: number; z: number }, gap = .125) => Math.hypot(p.x - x, p.z - z) < gap;
      if (TOP_THINGS.some(p => near(p, p.room)) || this.snapshot().some(o => near(o.spot))
          || this.ledger.mugs.some(m => m.place.at === 'table' && near(m.place))) continue;
      const order = { who, brew, spot: { x, y: t.top, z } };
      this.orders.set(who, order);
      this.ledger.rev++;
      return order;
    }
  }

  state(who: string): CupState | undefined {
    const order = this.forHero(who);
    if (!order) return;
    if (order.id === undefined) return 'Pouring';
    const m = this.ledger.get(order.id);
    if (m.place.at === 'hero') return order.returning ? 'Returning' : m.held ? 'Holding' : 'Drinking';
    if (m.place.at === 'table') return m.dirty ? 'Empty' : 'Served';
    return m.full < .99 ? 'Pouring' : 'Coming';
  }

  release(who: string) {
    const order = this.orders.get(who);
    if (!order) return;
    this.orders.delete(who);
    const m = order.id === undefined ? undefined : this.ledger.get(order.id);
    if (m && (m.place.at === 'table' || m.place.at === 'hero')) {
      this.ledger.move(m.id, { at: 'table', ...order.spot }, { dirty: true, held: false, full: .03 });
    } else this.ledger.rev++;
  }
}
