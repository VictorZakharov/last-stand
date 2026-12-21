// Build the exact SDK handlers, then measure each cold room in a fresh Node process.
export default {
  summary: 'local CPU cost of starting a 64-member Patch Versus room and running its first ten seconds in each arena',
  help: 'build the optional Patch server and time its handlers locally in a cold process per arena',
  options: {
    biome: { kind: 'choice', choices: ['forest', 'crypt'], usage: 'forest|crypt', help: 'only this arena (default both)' },
    profile: { kind: 'switch', help: 'keep function names and save a Node CPU profile per arena under out/profile' },
  },
  async run({ biome, profile }) {
    const { execFile } = await import('node:child_process');
    const { join } = await import('node:path');
    const { promisify } = await import('node:util');
    const { OUT, REPO } = await import('../paths.mjs');
    const run = promisify(execFile);
    await run(process.execPath, ['node_modules/vite/bin/vite.js', 'build', '--config', 'server/patch/vite.config.ts'], {
      cwd: REPO, timeout: 30000, env: { ...process.env, FIGHT_READABLE: profile ? '1' : '0' },
    });
    console.log('Local Node CPU in ms, one hero and 63 waiting mob players. No Patch network or persistence.');
    if (profile) console.log('Profiling a readable build. Run again without --profile to measure the upload.');
    let failed = false;
    for (const id of biome ? [biome] : ['crypt', 'forest']) {
      const flags = profile ? ['--cpu-prof', '--cpu-prof-dir=' + join(OUT, 'profile'), '--cpu-prof-name=patch-' + id + '.cpuprofile'] : [];
      const { stdout } = await run(process.execPath, [...flags, 'tools/lab/node/patchRoom.mjs', id], {
        cwd: REPO, timeout: 15000,
      });
      const { joins, start, first, peak, combat, loading, cost, worst, worlds, foes, largest, ready } = JSON.parse(stdout);
      console.log(`${id}: join ${joins}, start ${start}, ${loading} loading ticks (${cost} CPU). `
        + `First second ${first}, peak second ${peak}, combat peak ${combat}, worst tick ${worst}. `
        + `${worlds} worlds, up to ${foes} foes, largest packet ${largest} bytes.`);
      if (peak >= 500) console.warn('At or above the approximate 500 ms room budget on this machine.');
      if (!ready) {
        console.error('FAILED: expected 64 greetings, setup in 300 ticks and 200 shared worlds with foes appearing');
        failed = true;
      }
    }
    return failed ? 1 : 0;
  },
};
