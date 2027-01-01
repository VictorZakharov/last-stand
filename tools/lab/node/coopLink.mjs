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
    async delivery(inboxes) {
      const runs = await Promise.all(pages.map((page, i) =>
        call(page, 'coopDelivery', { arriving: inboxes[i].splice(0) })));
      return deliveryLines(runs);
    },
    summary() {
      if (wire.length < 100) throw new Error('too few relay packets');
      return `${wire.length} packets, page via workers and relay to receiving worker ${stats(wire)} ms, ` +
        `then to page ${stats(tasks)} ms (wall median / p95)`;
    },
  };
}

function stats(a) {
  a.sort((x, y) => x - y);
  return [0.5, 0.95].map(q => a[Math.ceil(q * a.length) - 1].toFixed(2)).join(' / ');
}

/** Check both directions and both loads before pooling first draws. All three spans are wall times. */
export function deliveryLines(runs) {
  return [false, true].map(busy => {
    const samples = runs.flatMap(run => {
      const rows = run.filter(row => row.busy === busy);
      if (rows.length < 12) throw new Error('too few distinct movement reports drawn in a live relay walk');
      return rows;
    });
    for (const { page, draw, task } of samples) {
      if (!Number.isFinite(page + draw + task) || page < -1 || draw < page || task < (busy ? 7.9 : 0)) {
        throw new Error('invalid worker, page or draw time in live relay walk');
      }
    }
    const span = field => stats(samples.map(s => s[field]));
    return `local relay, ${busy ? '8 ms page load' : 'no added load'}, ${samples.length} reports, ` +
      `worker to page ${span('page')} ms, worker to first draw ${span('draw')} ms, ` +
      `frame work ${span('task')} ms (wall median / p95)`;
  });
}
