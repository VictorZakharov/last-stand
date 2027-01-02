// Keep the counter on the same receipt and clock as the courier. The talk
// can stay open through a cloud checkout, a handoff or several deliveries.
import { ODO, type TalkContext } from '../../../data/talk';
import { nextHomeOrder } from '../../../game/homeOrders';
import { shopNow } from '../../../game/shopClock';

/** Return the node to redraw, if any. Ordinary frames keep their existing buttons and focus. */
export function refreshOrder(context: TalkContext, node: string): string | undefined {
  const order = nextHomeOrder(), old = context.delivery;
  const minutes = order ? Math.max(1, Math.ceil((order.at - shopNow()) / 60000)) : 0;
  if (!order && !old || old && old.order.key === order?.key && old.minutes === minutes) return;
  context.delivery = order ? { order, minutes } : undefined;
  if (node === 'delivery') return order ? node : ODO.start(context);
  if (!!old !== !!order && ODO.nodes[node]?.replies.some(r => r.to === 'delivery')) return node;
}
