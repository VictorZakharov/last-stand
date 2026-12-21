// Build the exact SDK handlers, then measure each cold room in a fresh Node process.
export default {
  summary: 'local CPU cost of starting a 64-member Patch Versus room and running its first ten seconds in each arena',
  help: 'build the optional Patch server and time its handlers locally in a cold process per arena',
  options: {
    biome: { kind: 'choice', choices: ['forest', 'crypt'], usage: 'forest|crypt', help: 'only this arena (default both)' },
    player: { kind: 'switch', help: 'after build and build:patch, play a private room in two browser pages and compare the web build' },
    profile: { kind: 'switch', help: 'keep function names and save a Node CPU profile per arena under out/profile' },
    recover: { kind: 'switch', help: 'restart in a fresh process after ten seconds and compare the next 20 worlds' },
    wave: { kind: 'number', usage: 'n', default: 1, help: 'the wave fought (39: a crowd of some 45 in 20 s)' },
    seconds: { kind: 'number', usage: 'n', default: 10, help: 'how long it is fought' },
  },
  async run({ biome, profile, recover, player, wave, seconds }) {
    if (player) return (await import('../patchPlayer.mjs')).checkPlayer();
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
      const args = [...flags, 'tools/lab/node/patchRoom.mjs', id, String(wave), String(seconds)];
      if (recover) args.push('--recover');
      const { stdout } = await run(process.execPath, args, {
        cwd: REPO, timeout: (recover ? 25000 : 15000) + seconds * 1000,
      });
      const { joins, start, first, peak, combat, loading, cost, worst, worlds, foes, largest, ready, recovery, save, saved } = JSON.parse(stdout);
      console.log(`${id}: join ${joins}, start ${start}, ${loading} loading ticks (${cost} CPU). `
        + `First second ${first}, peak second ${peak}, combat peak ${combat}, worst tick ${worst}. `
        + `${worlds} worlds, up to ${foes} foes, largest packet ${largest} bytes.`);
      console.log(`  Kept every second: ${saved} bytes at most, ${save} ms to write.`);
      if (recovery) console.log(`  Recovery from ${recovery.bytes} bytes: ${(recovery.ticks / 30).toFixed(1)} s (${recovery.ticks} ticks), `
        + `peak second ${recovery.peak}, worst tick ${recovery.worst}. Next 20 worlds match.`);
      if (Math.max(peak, recovery?.peak ?? 0) >= 500) console.warn('At or above the approximate 500 ms room budget on this machine.');
      if (!ready) {
        console.error('FAILED: expected 64 greetings, setup in 300 ticks and 20 shared worlds a second with foes appearing');
        failed = true;
      }
    }
    return failed ? 1 : 0;
  },
};
