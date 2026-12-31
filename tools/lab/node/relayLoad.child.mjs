// The co-op relay (server/relay) in a process of its own for `lab coop --scenarios load` (relayLoad.mjs) and
// `lab seats` (seatsServers.mjs, which gives the fight service's token), so its CPU is read apart from the
// lab's: it says its port once it listens, and answers each `cpu` asked with its own
// CPU time and memory as they stand.
import { startRelay } from '../../../server/relay/relay.mjs';

const [, , origins, fightToken = ''] = process.argv;
const quiet = () => {};
const relay = await startRelay({ port: 0, origins, fightToken, log: quiet });

// Count the fight workers' actual upstream traffic, including WebSocket headers.
// Each room has its own relay. Keep finished sockets in the count across departures.
const fights = [];
relay.on('upgrade', (request, socket) => {
  if (new URL(request.url, 'http://localhost').searchParams.get('fs') === '1') fights.push(socket);
});

process.on('message', (message) => {
  if (message === 'cpu') {
    const fightBytes = fights.reduce((sum, socket) => sum + socket.bytesRead, 0);
    process.send({ cpu: process.cpuUsage(), rss: process.memoryUsage().rss, fightBytes });
  }
  if (message === 'stop') relay.close(() => process.exit(0));
});
process.send({ port: relay.address().port });
