// Only the two servers have the key. The player carries the receipt back to their
// saves session. The nonce belongs to a single hero on one site, for one bank; the run says where it was
// fought, the wave it started at and the wave banked, so the saves server gives credit only where he has been.
import { createHmac, timingSafeEqual } from 'node:crypto';

const tag = (key, payload) => createHmac('sha256', key).update('last-stand/odo-bank/v2\n').update(payload).digest();

export function rewardReceipt(key, nonce, hero, gear, run) {
  const { biome, start, wave } = run;
  const payload = JSON.stringify({ nonce, hero, gear: gear.map(({ id, rarity, ilvl }) => [id, rarity, ilvl]),
    run: { biome, start, wave } });
  return { payload, signature: tag(key, payload).toString('base64url') };
}

export function verifiedReward(key, receipt) {
  if (!key || typeof receipt?.payload !== 'string' || typeof receipt.signature !== 'string') return null;
  const sent = Buffer.from(receipt.signature, 'base64url');
  if (sent.length !== 32 || !timingSafeEqual(sent, tag(key, receipt.payload))) return null;
  return JSON.parse(receipt.payload);
}
