// A delivery is a short passive notice. Don't displace a party invite or steal its keys.
import { consignment } from '../../../core/sounds/consignment';
import { G } from '../../../state';
import { layer, Panel } from '../../kit/panel';
import { reducedMotion } from '../../kit/motion';
import { uiScales } from '../../scale';
import { deliveryArt, NOTICE_HEIGHT, noticeWidth } from './deliveryArt';
import { inviteHeldBy, inviteTimeRunning, noticeSpace } from '../invite/invite';

const duration = 6200;
let message = '', left = 0, last = 0, heard = false, seen = false;
let card: Panel | undefined;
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
  card ??= new Panel(layer(69), { position: 'absolute', height: NOTICE_HEIGHT }, {}, 'ui');
  if (!heard) { consignment.ready(); heard = true; }
  const k = uiScales.ui;
  const { room, top, middle } = noticeSpace(NOTICE_HEIGHT * k);
  const width = Math.min(Math.floor(room / k), noticeWidth(message));
  const alpha = reducedMotion() ? 1 : Math.min(1, (duration - left) / 210, left / 420);
  const x = Math.round(middle - width * k / 2) / k;
  card.style({ width, inset: [top / k - (1 - alpha) * 7, 'auto', 'auto', x] });
  card.look({ opacity: alpha }).show(true);
  const item = message;
  card.picture('delivery/' + width + '/' + item, width, NOTICE_HEIGHT, (c, scale) => deliveryArt(c, scale, width, item));
  seen = true;
}
