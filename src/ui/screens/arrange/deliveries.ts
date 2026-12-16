import { DECOR } from '../../../data/decor';
import { CATALOGUE, designs, type Orders } from '../../../data/joinery';
import { shopNow } from '../../../game/decorShop';
import { curioOrdersOf } from '../../../loot/decor';
import { G } from '../../../state';

const toggle = () => document.querySelector<HTMLButtonElement>('#arrange [data-action=deliveries]')!;
const list = () => document.querySelector<HTMLElement>('#arrange .ar-orders')!;
let entries: { name: string; at: number; time: HTMLElement }[] = [];
let tick = 0;

function timeLeft(at: number, now: number) {
  const s = Math.ceil((at - now) / 1000);
  return s <= 0 ? 'Ready' : Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
}

export function deliveries(orders: Orders) {
  const rows = [
    ...designs.filter(id => orders[id]).map(id => ({ name: CATALOGUE[id].name, at: orders[id]! })),
    ...Object.values(curioOrdersOf(G.profile)).filter(order => order.at).map(order => ({
      name: DECOR[order.id].name, at: order.at,
    })),
  ].sort((a, b) => a.at - b.at);
  list().replaceChildren();
  entries = rows.map(row => {
    const line = document.createElement('div'), name = document.createElement('span'), time = document.createElement('b');
    name.textContent = row.name;
    line.append(name, time);
    list().append(line);
    return { ...row, time };
  });
  toggle().classList.toggle('hidden', !rows.length);
  toggle().onclick = () => {
    const expanded = list().classList.toggle('hidden') === false;
    toggle().setAttribute('aria-expanded', String(expanded));
    tick = 0;
    deliveryTick();
  };
  list().classList.add('hidden');
  toggle().setAttribute('aria-expanded', 'false');
  tick = 0;
  deliveryTick();
}

export function deliveryTick() {
  if (!entries.length) return;
  const now = shopNow();
  if (now < tick) return;
  tick = now + 250;
  const next = entries.find(entry => entry.at > now);
  const ready = next ? entries.indexOf(next) : entries.length;
  const summary = [ready ? ready + ' ready' : '', next ? 'Next ' + timeLeft(next.at, now) : ''].filter(Boolean).join('  ·  ');
  const expanded = !list().classList.contains('hidden');
  const caption = 'Deliveries  ·  ' + summary + (expanded ? '    ▴' : '    ▾');
  if (toggle().textContent !== caption) toggle().textContent = caption;
  if (expanded) for (const { at, time } of entries) {
    const value = timeLeft(at, now);
    if (time.textContent !== value) time.textContent = value;
    time.classList.toggle('ready', at <= now);
  }
}
