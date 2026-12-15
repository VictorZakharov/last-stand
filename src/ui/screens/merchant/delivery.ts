// Pickup is a use of the physical cases. The catalogue never grants a paid order.
import { CATALOGUE } from '../../../data/joinery';
import { shopNow } from '../../../game/decorShop';
import { villageObject } from '../../../game/village';
import { villageUse } from '../../../game/villageUses';
import { ordersOf, collectFurniture, readyOrders } from '../../../loot/decor';
import { G } from '../../../state';
import { sfx } from '../../../core/audio';
import { showShipment } from '../../../world/deliveryCases';
import { reducedMotion } from '../../kit/motion';
import { on } from '../../../events';
import { floatText } from '../../floaters';
import { screen } from '../../screenKit';
import { chatNote } from '../../../net/chat';

let ready = false, next = Infinity;
let seen: typeof G.profile.furnitureOrders;
let owner: typeof G.profile;
function refresh(): void {
  const now = shopNow(), orders = ordersOf(G.profile);
  owner = G.profile;
  seen = G.profile.furnitureOrders;
  const count = readyOrders(orders, now).length;
  ready = count > 0;
  const cases = villageObject('odoDelivery')!;
  cases.verb = count > 1 ? 'Collect ' + count + ' pieces' : 'Collect furniture';
  cases.label = count >= 3 ? 2.04 : count === 2 ? 1.6 : 1.15;
  cases.tall = count >= 3 ? 1.88 : count === 2 ? 1.4 : .85;
  next = Math.min(Infinity, ...Object.values(orders).filter(at => at > now));
  showShipment(count, Number.isFinite(next), !reducedMotion());
}

on('roomShown', room => { if (room === 'merchant') refresh(); });

screen({
  init() {
    villageObject('odoDelivery')!.away = () => !ready;
  },
  frame() {
    if (G.arena?.room !== 'merchant') return;
    if (owner !== G.profile || seen !== G.profile.furnitureOrders || shopNow() >= next) refresh();
  },
});

villageUse('delivery', {
  use(o) {
    if (!ready || G.arena.room !== 'merchant') return;
    const pieces = collectFurniture(G.profile, shopNow());
    refresh();
    if (!pieces.length) return;
    sfx.loot(2);
    floatText(o.at[0], 1.6, o.at[1], 'Furniture collected', 'info', 0xffd780);
    chatNote('Collected ' + pieces.map(id => CATALOGUE[id].name).join(', ') + '. At home, open Arrange Home → Furnish.');
  },
  shows: () => false,
});
