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
