// Throwaway UDP TURN for two local Chromium games. A worker owns the sockets and allocation timers.
import { createRequire } from 'node:module';
import { parentPort, workerData } from 'node:worker_threads';

const Turn = createRequire(import.meta.url)('../../../.tmp/voice-relay/node_modules/node-turn');
const { port, credential } = workerData;
const server = new Turn({
  listeningIps: ['127.0.0.1'], relayIps: ['127.0.0.1'], listeningPort: port,
  authMech: 'long-term', credentials: { lab: credential },
  debug(level, text) {
    if (level === 'INFO' && String(text).startsWith('Server is listening')) parentPort.postMessage('ready');
    if (level === 'ERROR') parentPort.postMessage('error');
  },
});
server.start();

// node-turn 0.0.6 accepts ChannelBind but its listener only reads STUN messages. Chromium switches
// from Send indications to ChannelData, and without this path both connections fail after ~40 s.
// Forward only between this worker's two local allocations, on an existing permitted binding.
for (const socket of server.network.sockets) {
  socket.on('message', (packet, from) => {
    if (from.address !== '127.0.0.1' || packet.length < 4 || (packet[0] & 0xc0) !== 0x40) return;
    const size = packet.readUInt16BE(2);
    if (size + 4 > packet.length || packet.length > size + 7) return;
    const rooms = Object.values(server.allocations);
    const sender = rooms.find(room => room.mappedAddress.address === from.address && room.mappedAddress.port === from.port);
    const peer = sender?.channelBindings[packet.readUInt16BE(0)];
    if (!peer || peer.address !== from.address || !(sender.permissions[peer.address] > Date.now())) return;
    if (!rooms.some(room => room !== sender && room.relayedTransportAddress.port === peer.port)) return;
    sender.sockets[0].send(packet.subarray(4, 4 + size), peer.port, peer.address);
  });
}
