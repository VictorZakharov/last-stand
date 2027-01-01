// Two real worker sockets through our local relay. Keep the cost of passing through the
// local sockets separate from the repeatable two-leg simulated network clock.
export async function openLink(pages, call) {
  const { startRelay } = await import('../../../server/relay/relay.mjs');
  const origins = [...new Set(pages.map(page => new URL(page.url()).origin))].join(',');
  const server = await startRelay({ origins, log() {} });
  const port = server.address().port;
  const wire = [], tasks = [];
  async function close() {
    await Promise.allSettled(pages.map(page => call(page, 'disconnect')));
    await new Promise(resolve => server.close(resolve));
  }
  try {
    for (const [i, page] of pages.entries()) await call(page, 'connectRelay', { port, host: !i });
    await Promise.all(pages.map(page => call(page, 'beginRelay')));
  } catch (e) {
    await close();
    throw e;
  }
  return {
    close,
    async exchange(turns) {
      await Promise.all(turns.map(async (turn, i) => {
        if (!turn.sent.length) return;
        const received = await call(pages[1 - i], 'takePackets', { count: turn.sent.length });
        for (const p of received) {
          if (!Number.isFinite(p.wireMs + p.pageMs) || p.wireMs < -1 || p.pageMs < -1) {
            throw new Error('invalid relay worker timestamp');
          }
          wire.push(p.wireMs);
          tasks.push(p.pageMs);
        }
        turn.sent = received;
      }));
    },
    summary() {
      if (wire.length < 100) throw new Error('too few relay packets');
      const stats = a => {
        a.sort((x, y) => x - y);
        return [0.5, 0.95].map(q => a[Math.ceil(q * a.length) - 1].toFixed(2)).join(' / ');
      };
      return `${wire.length} packets, page via workers and relay to receiving worker ${stats(wire)} ms, ` +
        `then to page ${stats(tasks)} ms (wall median / p95)`;
    },
  };
}
