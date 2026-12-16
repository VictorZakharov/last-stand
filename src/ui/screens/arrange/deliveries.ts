import { DECOR, type DecorId } from '../../../data/decor';
import { CATALOGUE, CURIO_DELIVERY_MS, DELIVERY_MS, designs, type Design, type Orders } from '../../../data/joinery';
import { shopNow } from '../../../game/decorShop';
import { curioOrdersOf } from '../../../loot/decor';
import { G } from '../../../state';
import { picture } from '../../curioPicture';

const toggle = () => document.querySelector<HTMLButtonElement>('#arrange [data-action=deliveries]')!;
const quick = () => document.querySelector<HTMLButtonElement>('#arrange .ar-quick')!;
const list = () => document.querySelector<HTMLElement>('#ar-orders')!;
interface Order {
  id: DecorId | Design;
  name: string;
  at: number;
  duration: number;
}
let orders: Order[] = [];
let lines: ReturnType<typeof orderLine>[] = [];
let tick = 0;

function timeLeft(at: number, now: number) {
  const s = Math.ceil((at - now) / 1000);
  return s <= 0 ? 'Ready' : Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
}

function orderLine({ id, name, at, duration }: Order) {
  const line = document.createElement('div');
  line.className = 'ar-order';
  line.innerHTML = '<i class="ar-thumb"></i><div class="ar-detail"><span></span><div class="ar-track"><i></i></div></div><b></b>';
  line.querySelector('span')!.textContent = name;
  const bar = line.querySelector<HTMLElement>('.ar-track i')!;
  const time = line.querySelector('b')!;
  list().append(line);
  picture(line.querySelector<HTMLElement>('.ar-thumb')!, id);
  return (now: number) => {
    const value = timeLeft(at, now);
    if (time.textContent === value) return;
    time.textContent = value;
    line.classList.toggle('ready', at <= now);
    bar.style.width = Math.round(100 * Math.min(1, Math.max(0, 1 - (at - now) / duration))) + '%';
  };
}

export function deliveries(receipts: Orders) {
  orders = [
    ...designs.filter(id => receipts[id]).map(id => ({
      id, name: CATALOGUE[id].name, at: receipts[id]!, duration: DELIVERY_MS,
    })),
    ...Object.values(curioOrdersOf(G.profile)).filter(order => order.at).map(({ id, at }) => ({
      id, name: DECOR[id].name, at, duration: CURIO_DELIVERY_MS,
    })),
  ].sort((a, b) => a.at - b.at);
  lines = [];
  list().replaceChildren();
  toggle().classList.toggle('hidden', !orders.length);
  toggle().querySelector('.ar-label')!.textContent = 'Deliveries (' + orders.length + ')';
  showOrders(false);
}

export function showOrders(open: boolean) {
  list().classList.toggle('hidden', !open);
  toggle().setAttribute('aria-expanded', String(open));
  // Only request portraits once the player opens the list.
  if (open && !lines.length) lines = orders.map(orderLine);
  tick = 0;
  deliveryTick();
}

export function showShortcut(show: boolean) {
  quick().classList.toggle('hidden', !show || !orders.length);
}

function setLabel(el: Element, text: string) {
  if (el.textContent !== text) el.textContent = text;
}

export function deliveryTick() {
  if (!orders.length) return;
  const now = shopNow();
  if (now < tick) return;
  tick = now + 250;
  const next = orders.find(order => order.at > now);
  const ready = next ? orders.indexOf(next) : orders.length;
  const eta = next ? timeLeft(next.at, now) : '';
  const count = ready ? ready + ' ready' : '';
  setLabel(toggle().querySelector('.ar-ready')!, count);
  setLabel(toggle().querySelector('.ar-next')!, eta ? 'Next ' + eta : '');
  setLabel(quick().querySelector('span')!, count && eta && innerWidth >= 600 ? count + '  ·  ' + eta : count || eta);
  quick().classList.toggle('ready', !!ready);
  if (!list().classList.contains('hidden')) for (const update of lines) update(now);
}
