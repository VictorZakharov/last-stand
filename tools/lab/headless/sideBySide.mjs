// The parts of a headless command run side by side, each in a process of its own: they share nothing, so a day of
// eight minutes takes as long as its longest part on a machine with the cores for it. For a lent PC: the shared
// desktop runs one part at a time unless it's idle.
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const LAB = fileURLToPath(new URL('../lab.mjs', import.meta.url));

/** One run of `lab <args>`: what it said and how it ended. */
function runOne(args) {
  return new Promise((resolve) => {
    const child = spawn(process.execPath, [LAB, ...args], { stdio: ['ignore', 'pipe', 'pipe'] });
    let said = '';
    child.stdout.on('data', (text) => { said += text; });
    child.stderr.on('data', (text) => { said += text; });
    child.on('close', (code) => resolve({ said, code }));
  });
}

/** `runs` (each a run's arguments), at most `jobs` at once, each run's words printed whole as it ends: how many
 *  failed. */
export async function sideBySide(runs, jobs) {
  const left = [...runs];
  let failed = 0;
  const worker = async () => {
    for (let args = left.shift(); args; args = left.shift()) {
      const { said, code } = await runOne(args);
      console.log(`== ${args.join(' ')}: ${code ? 'FAILED' : 'passed'}\n${said.trimEnd()}`);
      if (code) failed++;
    }
  };
  await Promise.all(Array.from({ length: Math.max(1, jobs) }, worker));
  return failed;
}
