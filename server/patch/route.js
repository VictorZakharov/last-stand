// In a Patch room with handlers, all player traffic arrives here first. Only the SDK identifies
// the sender. Forward peer messages with that identity, never a sender supplied in the payload.
import { Assembly, BATCH, bytes, FIGHTS, MAX_PACKET, MAX_WAIT, split } from './frames.js';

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
  if (fast && ch !== 'pl' && !(ch === 'ctl' && data.t === 'vsc' && FIGHTS.includes(to))) return;
  if (ch === 'pl') {
    const state = data.expedition ? data.packet : data;
    if (!state || ![state.t, state.x, state.z].every(Number.isFinite)) return;
  }
  // (a mob player's return to the village is told to everyone, his fight among them)
  const referee = FIGHTS.includes(to);
  if (referee || (to === undefined && (ch === 'pl' || ch === 'ev' || data.t === 'returned'))) {
    hear(room, player, { ch, data }, to);
  }
  if (referee || !peerChannels.has(ch)) return;
  if (ch === 'hello' && (data.fs || (data.host && from !== room.host))) return;
  if (ch === 'ctl' && (refereeOnly.has(data.t) || data.t === 'vsc' || (hostOnly.has(data.t) && from !== room.host))) return;

  // Preserve an explicit empty list. Never widen one player's private message into a broadcast.
  const ids = typeof to === 'string' ? [to] : to;
  if (ids !== undefined && (!Array.isArray(ids) || ids.length > 64)) return;
  const recipients = ids && new Set(ids);
  // The player id list alone may have required the reliable channel. Forward just the position
  // over the stream where it fits, sharing one broadcast if everyone else is addressed.
  const position = ch === 'pl' && encode.encode(JSON.stringify(data));
  const stream = position && position.length <= 1024;
  const broadcast = !recipients || (stream && recipients.size && room.players.every(p => p.id === from || recipients.has(p.id)));
  const targets = broadcast ? undefined : room.players.filter(p => p.id !== from && recipients.has(p.id)).map(p => p.id);
  if (!stream) sendReliable(room, { ch, data, from }, targets);
  else if (broadcast) room.stream(position, { from });
  else for (const to of targets) room.stream(position, { from, to });
}

// Server sends are ordered. Finish each packet in the same handler, encoding once for all recipients.
export function sendReliable(room, msg, to) {
  const text = JSON.stringify(msg);
  // Each UTF-16 code unit adds at most three UTF-8 bytes. Skip re-encoding small snapshots.
  const size = text.length <= BATCH / 3 ? text.length : bytes(text);
  // Only complete server packets travel together. Oversize packets still use
  // their own ordered fragments and the existing per-packet limit.
  if (Array.isArray(msg) && size > BATCH) {
    for (const one of msg) sendReliable(room, one, to);
    return;
  }
  // Adding the sender can push a legal input over the cap. Fail that sender alone.
  if (size > MAX_PACKET && msg.from !== undefined) return broken(room, msg.from);
  const parts = size <= BATCH ? [msg] : size <= MAX_PACKET ? split(text) : [{ broken: 1 }];
  for (const part of parts) {
    if (to === undefined) room.send(part);
    else if (typeof to === 'string') room.send(part, { to });
    else for (const id of to) room.send(part, { to: id });
  }
}

// Only unfinished player packets live here. Never persist them in a fight or retain SDK handles.
const partial = new Map();

export function forget(room, id) {
  const seats = partial.get(room.code);
  if (!seats) return;
  seats.delete(id);
  if (!seats.size || !room.players.length) partial.delete(room.code);
}

function broken(room, id) {
  forget(room, id);
  room.send({ broken: 1 }, { to: id });
}

export function expire(room) {
  const seats = partial.get(room.code);
  if (!seats) return;
  const now = room.now();
  for (const [id, pending] of seats) if (now >= pending.until) broken(room, id);
}

export function messages(room, player, packets, hear) {
  if (FIGHTS.includes(player.id) || !room.players.some(p => p.id === player.id)) return;
  const id = player.id;
  let pending = partial.get(room.code)?.get(id);
  if (pending && (room.now() >= pending.until || !Array.isArray(packets) || packets.length > 64)) return broken(room, id);
  if (!Array.isArray(packets)) {
    // Single referee inputs from the local lab and the link's protocol probe.
    if (packets) hear(room, player, packets, packets.to);
    return;
  }
  if (packets.length > 64) return;
  for (let packet of packets) {
    if (packet && typeof packet === 'object' && 'piece' in packet) {
      if (!pending) {
        pending = { assembly: new Assembly(), until: room.now() + MAX_WAIT };
        if (!partial.has(room.code)) partial.set(room.code, new Map());
        partial.get(room.code).set(id, pending);
      }
      try { packet = pending.assembly.append(packet); }
      catch { return broken(room, id); }
      if (!packet) continue;
      forget(room, id);
      pending = undefined;
    } else if (pending) return broken(room, id);
    route(room, player, packet, false, hear);
  }
}

export function updates(room, player, bytes, hear) {
  if (FIGHTS.includes(player.id) || !room.players.some(p => p.id === player.id)) return;
  if (!(bytes instanceof Uint8Array) || bytes.byteLength > 1024) return;
  let packets;
  try { packets = JSON.parse(decode.decode(bytes)); } catch { return; }
  // The latest position for the referee, the partners' report and a possessed foe's controls.
  if (!Array.isArray(packets) || packets.length > 3) return;
  for (const packet of packets) route(room, player, packet, true, hear);
}
