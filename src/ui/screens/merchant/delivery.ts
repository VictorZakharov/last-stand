// Pickup is a use of the physical cases. The catalogue never grants a paid order.
import { CASE_STEP, pack } from '../../../furniture/data/delivery';
import { DECOR } from '../../../data/decor';
import { showHomeDecor } from '../../../world/homeDecor';
import { CATALOGUE } from '../../../furniture/data/joinery';
import { sameScene } from '../../../data/houses';
import { HOME_DELIVERY } from '../../../data/houses/records';
import { visiting } from '../../../game/home';
import { parcelAtHome } from '../../../game/homeCourier';
import { shopNow } from '../../../game/decorShop';
import { villageObject } from '../../../game/village';
import { villageUse } from '../../../game/villageUses';
import { arrangementOf, collectDelivery, curioOrdersOf, ordersOf, readyOrders, turnsOf } from '../../../loot/decor';
import { G } from '../../../state';
import { sfx } from '../../../core/audio';
import { leaveShipment, openShipment, showShipment, unpacking } from '../../../furniture/world/deliveryCases';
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
let trinkets: typeof G.profile.curioOrders;
let owner: typeof G.profile;
let slot = -1;
const announced = new Set<string>();
function refresh(returned = false): void {
  const now = shopNow(), orders = ordersOf(G.profile);
  const curios = curioOrdersOf(G.profile);
  trinkets = G.profile.curioOrders;
  owner = G.profile;
  seen = G.profile.furnitureOrders;
  if (slot !== saveSlot()) {
    slot = saveSlot();
    deliveryNotice('');
  }
  const due = [
    ...readyOrders(orders, now).map(id => ({ id, name: CATALOGUE[id].name, key: slot + '/' + id + '/' + orders[id] })),
    ...Object.entries(curios).filter(([, o]) => o.at && o.at <= now)
      .map(([key, o]) => ({ id: o.id, name: DECOR[o.id].name, key: slot + '/' + key })),
  ];
  const count = due.length, cases = pack(due.map(o => o.id));
  const fresh = due.filter(o => !announced.has(o.key));
  if (!count) deliveryNotice('');
  if (fresh.length || (returned && count)) {
    for (const order of fresh) announced.add(order.key);
    deliveryNotice(count === 1 ? due[0].name : count + ' pieces');
  }
  const deadlines = [...Object.values(orders), ...Object.values(curios).map(o => o.at)];
  pointToDelivery(count > 0 && !deadlines.includes(0));
  ready = count > 0;
  const object = villageObject('odoDelivery')!;
  object.verb = count > 1 ? 'Collect ' + count + ' pieces' : cases[0]?.fragile ? 'Collect curio' : 'Collect furniture';
  object.tall = cases.reduce((h, box) => h + CASE_STEP * box.scale, 0) * HOME_DELIVERY.scale;
  object.label = object.tall + .34;
  next = Math.min(Infinity, ...deadlines.filter(at => at > now));
  if (atHome()) showShipment(G.arena.roomOf('records'), cases, !reducedMotion(), parcelAtHome());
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
    if (returned || owner !== G.profile || seen !== G.profile.furnitureOrders
      || trinkets !== G.profile.curioOrders || shopNow() >= next) refresh(returned);
    stepDeliveryNotice();
  },
});

villageUse('delivery', {
  use(o) {
    if (!ready || unpacking || !atHome()) return;
    const { furniture, curios } = collectDelivery(G.profile, shopNow());
    const names = [...furniture.map(id => CATALOGUE[id].name), ...curios.map(id => DECOR[id].name)];
    if (names.length && !reducedMotion()) openShipment();
    refresh();
    if (!names.length) return;
    if (curios.length) showHomeDecor(arrangementOf(G.profile), true, turnsOf(G.profile));
    if (reducedMotion()) sfx.loot(2);
    floatText(o.at[0], 1.6, o.at[1], names.length === 1 ? names[0] + ' collected' : 'Delivery collected', 'info', 0xffd780);
    chatNote('Collected ' + names.join(', ') + '. ' + (curios.length ? 'Curios are in storage at the Homestead lectern. ' : '')
      + (furniture.length ? 'Open Arrange Home → Furnish.' : ''));
  },
  shows: () => false,
});
