// The two CPU paths shared by Arrange Home and saved layouts. Run without a GPU or a browser.
export default {
  summary: 'Homestead placement checks and saved layout reads, CPU time per operation on a starter home (commands/homecost.md)',
  help: 'time a short rug drag and a saved layout read, with a wall crossing as a negative check',
  options: {},
  async run() {
    const { createServer } = await import('vite');
    const server = await createServer({
      configFile: false, server: { middlewareMode: true, watch: null, hmr: false },
      optimizeDeps: { noDiscovery: true }, logLevel: 'error',
    });
    try {
      const { problem, position, readLayout } = await server.ssrLoadModule('/src/furniture/game/furniture.ts');
      const rug = position({}, 'blue');
      const moves = Array.from({ length: 10 }, (_, i) => ({ blue: { ...rug, x: rug.x + i / 20 } }));
      const previous = moves[0];
      if (!problem({ blue: { ...rug, x: 100 } }, true, previous)) throw Error('A rug beyond the walls was accepted');
      // Check both paths before timing. A fast rejection would skip the route checks.
      const check = i => problem(moves[i % moves.length], true, previous);
      const read = i => readLayout(moves[i % moves.length], 'exact');
      for (const [i, layout] of moves.entries()) {
        if (check(i) || read(i)?.blue?.x !== layout.blue.x) throw Error('Invalid sample ' + i + ' ' + check(i));
      }
      measure('Check a move', check);
      measure('Read a layout', read);
    } finally {
      await server.close();
    }
    return 0;
  },
};

function measure(label, run) {
  const batch = 20, times = [];
  let result;
  for (let round = 0; round < 35; round++) {
    const start = performance.now();
    for (let i = 0; i < batch; i++) result = run(i);
    const elapsed = performance.now() - start;
    if (round >= 5) times.push(elapsed / batch);
  }
  if (result == null) throw Error(label + ' failed');
  times.sort((a, b) => a - b);
  console.log(label + ' (ms/op, 30 batches of 20): median ' + ((times[14] + times[15]) / 2).toFixed(3)
    + ', p95 ' + times[28].toFixed(3));
}
