// A one-use, authenticated TURN relay. Its listener and two media allocations stay on loopback.
import { parentPort, workerData } from 'node:worker_threads';
import { createServer } from '../../../.tmp/voice-relay/node_modules/turn-server/index.js';

const { port, credential } = workerData;
const ip = '127.0.0.1';
const low = port + 14000, high = low + 20;
const server = createServer({
  auth: { mechanism: 'long-term', realm: 'lab.local', credentials: { lab: credential } },
  relay: { ip, externalIp: ip, portRange: [low, high] },
  allowLoopback: true,
  totalQuota: 2,
});
server.on('beforePermission', ({ peer }, done) => done(peer.ip === ip));
for (const event of ['beforeChannelBind', 'beforeRelay']) {
  server.on(event, ({ peer }, done) => done(peer.ip === ip && peer.port >= low && peer.port <= high));
}
server.on('error', () => parentPort.postMessage('error'));
server.on('listening', () => parentPort.postMessage('ready'));
server.listen([{ address: ip, port, transport: 'udp' }]);
