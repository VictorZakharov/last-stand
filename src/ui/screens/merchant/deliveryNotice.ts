// A delivery is a short passive notice. Don't displace a party invite or steal its keys.
import { consignment } from '../../../core/sounds/consignment';
import { G } from '../../../state';
import { layer, Panel } from '../../kit/panel';
import { reducedMotion } from '../../kit/motion';
import { uiScales } from '../../scale';
import { inviteHeldBy, inviteTimeRunning, noticeSpace } from '../invite/invite';

const duration = 6200;
let message = '', left = 0, last = 0, heard = false, seen = false;
let card: Panel | undefined, line: Panel;
export const deliveryNoticeShown = () => seen ? message : '';

export function deliveryNotice(text: string) {
  message = text;
  last = performance.now();
  heard = false;
  left = text ? duration : 0;
  if (!left) hide();
}

function hide() {
  seen = false;
  card?.show(false);
}

export function stepDeliveryNotice() {
  if (!left) return;
  const now = performance.now(), dt = Math.min(150, now - last);
  last = now;
  if (document.hidden || (G.mode !== 'menu' && G.mode !== 'run') || inviteTimeRunning() || inviteHeldBy()) {
    hide();
    return;
  }
  left = Math.max(0, left - dt);
  if (!left) { hide(); return; }
  if (!card) {
    card = new Panel(layer(69), { position: 'absolute', direction: 'column', gap: 4, alignItems: 'center',
      padding: [10, 16], border: 1 }, { fill: ['#302315fa', '#100e0bfa'], radius: 5, border: '#bb9458',
      shadow: { blur: 14, y: 4, color: '#0009' } }, 'ui');
    new Panel(card).say('Delivery ready', { face: 'display', upper: true, size: 17, color: '#ffd584',
      weight: 700, spacing: 1.45 });
    line = new Panel(card);
  }
  if (!heard) { consignment.ready(); heard = true; }
  const k = uiScales.ui;
  const { room, top, middle } = noticeSpace(76 * k);
  const width = Math.min(room / k, 338);
  const alpha = reducedMotion() ? 1 : Math.min(1, (duration - left) / 210, left / 420);
  card.style({ width, inset: [top / k - (1 - alpha) * 7, 'auto', 'auto', middle / k - width / 2] });
  card.look({ opacity: alpha }).show(true);
  line.say(message, { face: 'body', size: 15, color: '#fff1d7' });
  seen = true;
}
