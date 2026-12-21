// In a Patch room with handlers, all player traffic arrives here first. Only the SDK identifies
// the sender. Forward peer messages with that identity, never a sender supplied in the payload.
export const FIGHT = '$fight';
const peerChannels = new Set(['hello', 'look', 'pl', 'ev', 'st', 'ctl']);
const hostOnly = new Set(['welcome', 'refuse', 'lobby', 'colours', 'duel', 'dstart', 'start', 'depart']);
const refereeOnly = new Set([
  'fight', 'fight-ready', 'fight-resumed', 'fight-recovering', 'restart-required', 'foes', 'odoBank',
  'vsy', 'vsn', 'vsm', 'dfight', 'dround', 'dwon', 'dend',
]);
const encode = new TextEncoder();
const decode = new TextDecoder('utf-8', { fatal: true });

function route(room, player, packet, fast, hear) {
  if (!packet || typeof packet !== 'object') return;
  const { ch, data, to } = packet;
  if (!data || typeof data !== 'object') return;
  const from = player.id;
  if (fast && ch !== 'pl' && !(ch === 'ctl' && data.t === 'vsc' && to === FIGHT)) return;
  if (ch === 'pl') {
    const state = data.expedition ? data.packet : data;
    if (!state || ![state.t, state.x, state.z].every(Number.isFinite)) return;
  }
  if (to === FIGHT || (to === undefined && (ch === 'pl' || ch === 'ev'))) hear(room, player, { ch, data });
  if (to === FIGHT || !peerChannels.has(ch)) return;
  if (ch === 'hello' && (data.fs || (data.host && from !== room.host))) return;
  if (ch === 'ctl' && (refereeOnly.has(data.t) || data.t === 'vsc' || (hostOnly.has(data.t) && from !== room.host))) return;

  // Preserve an explicit empty list. Never widen one player's private message into a broadcast.
  const ids = typeof to === 'string' ? [to] : to;
  if (ids !== undefined && (!Array.isArray(ids) || ids.length > 64)) return;
  const recipients = ids && new Set(ids);
  // The player id list alone may have required the reliable channel. Forward just the position
  // over the stream where it fits, sharing one broadcast if everyone else is addressed.
  const bytes = ch === 'pl' && encode.encode(JSON.stringify(data));
  const stream = bytes && bytes.length <= 1024;
  const send = id => {
    if (stream) room.stream(bytes, { from, to: id });
    else room.send({ ch, data, from }, id ? { to: id } : undefined);
  };
  if (!recipients || (stream && recipients.size && room.players.every(p => p.id === from || recipients.has(p.id)))) send();
  else for (const p of room.players) if (p.id !== from && recipients.has(p.id)) send(p.id);
}

export function messages(room, player, packets, hear) {
  if (player.id === FIGHT || !room.players.some(p => p.id === player.id)) return;
  if (!Array.isArray(packets)) {
    // Single referee inputs from the local lab and the link's protocol probe.
    if (packets) hear(room, player, packets);
    return;
  }
  if (packets.length > 64) return;
  for (const packet of packets) route(room, player, packet, false, hear);
}

export function updates(room, player, bytes, hear) {
  if (player.id === FIGHT || !room.players.some(p => p.id === player.id)) return;
  if (!(bytes instanceof Uint8Array) || bytes.byteLength > 1024) return;
  let packets;
  try { packets = JSON.parse(decode.decode(bytes)); } catch { return; }
  // The latest position for the referee, the partners' report and a possessed foe's controls.
  if (!Array.isArray(packets) || packets.length > 3) return;
  for (const packet of packets) route(room, player, packet, true, hear);
}
