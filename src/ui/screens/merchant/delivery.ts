// Pickup is a use of the physical cases. The catalogue never grants a paid order.
import { CATALOGUE } from '../../../data/joinery';
import { sameScene } from '../../../data/houses';
import { HOME_DELIVERY } from '../../../data/houses/records';
import { visiting } from '../../../game/home';
import { shopNow } from '../../../game/decorShop';
import { villageObject } from '../../../game/village';
import { villageUse } from '../../../game/villageUses';
import { ordersOf, collectFurniture, readyOrders } from '../../../loot/decor';
import { G } from '../../../state';
import { sfx } from '../../../core/audio';
import { leaveShipment, openShipment, showShipment, unpacking } from '../../../world/deliveryCases';
import { saveSlot } from '../../../loot/saveSlots';
import { pointToDelivery } from '../../houseMarks';
import { deliveryNotice, stepDeliveryNotice } from './deliveryNotice';
import { reducedMotion } from '../../kit/motion';
import { on } from '../../../events';
import { floatText } from '../../floaters';
import { screen } from '../../screenKit';
import { chatNote } from '../../../net/chat';

const atHome = () => !visiting && sameScene(G.arena?.room ?? null, 'records');
let ready = false, next = Infinity, wasInBattle = false;
let seen: typeof G.profile.furnitureOrders;
let owner: typeof G.profile;
let slot = -1;
const announced = new Set<string>();
function refresh(returned = false): void {
  const now = shopNow(), orders = ordersOf(G.profile);
  owner = G.profile;
  seen = G.profile.furnitureOrders;
  if (slot !== saveSlot()) {
    slot = saveSlot();
    deliveryNotice('');
  }
  const due = readyOrders(orders, now), count = due.length;
  const fresh = due.filter(id => !announced.has(slot + '/' + id + '/' + orders[id]));
  if (!count) deliveryNotice('');
  if (fresh.length || (returned && count)) {
    for (const id of fresh) announced.add(slot + '/' + id + '/' + orders[id]);
    deliveryNotice(count === 1 ? CATALOGUE[due[0]].name : count + ' pieces');
  }
  pointToDelivery(count > 0 && !Object.values(orders).includes(0));
  ready = count > 0;
  const cases = villageObject('odoDelivery')!;
  cases.verb = count > 1 ? 'Collect ' + count + ' pieces' : 'Collect furniture';
  cases.tall = (count >= 3 ? 1.88 : count === 2 ? 1.4 : .85) * HOME_DELIVERY.scale;
  cases.label = cases.tall + .34;
  next = Math.min(Infinity, ...Object.values(orders).filter(at => at > now));
  if (atHome()) showShipment(G.arena.rooms.records, count, !reducedMotion());
  else leaveShipment();
}

on('roomShown', room => {
  if (sameScene(room, 'records')) refresh();
  else leaveShipment();
});

screen({
  init() {
    villageObject('odoDelivery')!.away = () => !ready || unpacking || !atHome();
  },
  frame() {
    if (!G.profile || !G.arena) return;
    // A run can outlast the notice. Remind once on return, after any summary closes.
    const returned = wasInBattle && G.mode === 'menu';
    wasInBattle = G.mode === 'run';
    if (returned || owner !== G.profile || seen !== G.profile.furnitureOrders || shopNow() >= next) refresh(returned);
    stepDeliveryNotice();
  },
});

villageUse('delivery', {
  use(o) {
    if (!ready || unpacking || !atHome()) return;
    const pieces = collectFurniture(G.profile, shopNow());
    if (pieces.length && !reducedMotion()) openShipment();
    refresh();
    if (!pieces.length) return;
    if (reducedMotion()) sfx.loot(2);
    floatText(o.at[0], 1.6, o.at[1], 'Furniture collected', 'info', 0xffd780);
    chatNote('Collected ' + pieces.map(id => CATALOGUE[id].name).join(', ') + '. Open Arrange Home → Furnish.');
  },
  shows: () => false,
});
