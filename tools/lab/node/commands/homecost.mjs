// CPU costs of Arrange Home and saved layouts. Run without a GPU or a browser.
export default {
  summary:
    'Homestead placement checks and saved layout reads, CPU time per operation on a starter home ' +
    '(commands/homecost.md)',
  help: 'time a short rug drag and a saved layout read, with a wall crossing as a negative check',
  options: {},
  async run() {
    const { createServer } = await import('vite');
    const server = await createServer({
      configFile: false, server: { middlewareMode: true, watch: null, hmr: false },
      optimizeDeps: { noDiscovery: true }, logLevel: 'error',
    });
    try {
      const rules = await server.ssrLoadModule('/src/furniture/game/furniture.ts');
      const { problem, position, readLayout, newHint } = rules;
      const rug = position({}, 'blue');
      const moves = Array.from({ length: 10 }, (_, i) => ({ blue: { ...rug, x: rug.x + i / 20 } }));
      const previous = moves[0];
      if (!problem({ blue: { ...rug, x: 100 } })) throw Error('A rug beyond the walls was accepted');
      // Check every path before timing. A fast rejection would skip the route checks.
      const check = i => problem(moves[i % moves.length]);
      // Match Arrange's check and hint on a clear floor, including older revisions with separate calls.
      const preview = layout => {
        if (!rules.checkDrop) return problem(layout) || newHint(layout, previous, 'blue');
        const { warning, hint } = rules.checkDrop(layout, previous, 'blue');
        return warning || hint;
      };
      const drag = i => preview(moves[i % moves.length]);
      if (!preview({ ...previous, round: { x: 0, z: 4.3, turn: 0 } })) throw Error('Missed a collision');
      if (!preview({ ...previous, kettle: { x: 2, z: 10.7, turn: 0 } })) throw Error('Missed a warning');
      const read = i => readLayout(moves[i % moves.length], 'exact');
      for (const [i, layout] of moves.entries()) {
        if (check(i) || drag(i) || read(i)?.blue?.x !== layout.blue.x) throw Error('Invalid sample ' + i);
      }
      measure('Check a move', check);
      measure('Preview a move including warnings', drag);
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
