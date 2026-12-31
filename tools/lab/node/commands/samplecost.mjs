// `npm run lab -- samplecost`: its command line (help, options) and its work (node/commands/AGENTS.md).

/** `lab samplecost`, as the command line reads it (node/commands/AGENTS.md). */
export default {
  summary:
    "what 4 samples a pixel cost this machine's GPU on bare WebGPU, no game booted (some 20 s): one triangle " +
    "over the scene's target, given one thing at a time the game's scene has, at 1 sample and at 4; a problem " +
    "where 4 cost over 2.5 times one, and what a shader's `switch` costs, which an Apple GPU pays for at every " +
    "sample " +
    '(`docs/agents/tiled-gpu.md`; run on a Mac by `.github/workflows/lab-mac.yml`)',
  help:
    "what 4 samples a pixel cost this machine's GPU, on bare WebGPU with no game booted: a problem where a thing " +
    'the scene does costs over 2.5 times as much at 4 samples as at one',
  options: {},
  async run() {
    const { sampleCosts, sampleCostProblems, sampleCostText } = await import('../sampleCost.mjs');
    const result = await sampleCosts();
    console.log(sampleCostText(result));
    if (result.said.length) throw new Error(`the GPU said: ${[...new Set(result.said)].join(' | ')}`);
    const problems = sampleCostProblems(result);
    for (const problem of problems) console.error(`FAILED: ${problem}`);
    return problems.length ? 1 : 0;
  },
};
