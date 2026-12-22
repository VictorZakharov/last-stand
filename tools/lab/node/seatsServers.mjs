// The two servers of `lab seats`, each in a process of its own so its CPU is read apart: the co-op relay
// (relayLoad.child.mjs) and the fight service (seatsService.child.mjs), as the deploy runs them side by side.
import { fork } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { ORIGIN } from './seat.mjs';

const TOKEN = 'the-labs-fight-token';
/** how long a process is given to answer (ms) */
const ANSWER_MS = 15_000;
/** (the game asks for a page's storage as it loads, and newer Nodes warn of it) */
const QUIET = ['--disable-warning=ExperimentalWarning'];
const CHILD = { relay: './relayLoad.child.mjs', service: './seatsService.child.mjs' };

function answerOf(child, test) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('lab seats: a server never answered')), ANSWER_MS);
    const heard = (message) => {
      if (!test(message)) return;
      clearTimeout(timer);
      child.off('message', heard);
      resolve(message);
    };
    child.on('message', heard);
  });
}

function start(kind, args) {
  const path = fileURLToPath(new URL(CHILD[kind], import.meta.url));
  return fork(path, args, { execArgv: QUIET, stdio: ['ignore', 'ignore', 'inherit', 'ipc'] });
}

/** The co-op relay and the fight service of one `lab seats` room. */
export class Servers {
  async open() {
    this.relay = start('relay', [ORIGIN, TOKEN]);
    this.port = (await answerOf(this.relay, ({ port }) => port)).port;
    await this.serve();
  }

  /** The fight service started, or another after one was lost. */
  async serve() {
    this.service = start('service', [`ws://127.0.0.1:${this.port}`, TOKEN]);
    await answerOf(this.service, ({ ready }) => ready);
  }

  /** The fight service gone at once, as a machine lost. */
  lose() { this.service.kill('SIGKILL'); }

  /** Each server's CPU time so far (ms), its memory (bytes), and what the service says of its rooms. */
  async read() {
    const read = async (child) => {
      child.send('cpu');
      const { cpu, ...rest } = await answerOf(child, (message) => message.cpu);
      return { ms: (cpu.user + cpu.system) / 1000, ...rest };
    };
    const [relay, service] = await Promise.all([read(this.relay), read(this.service)]);
    return { at: performance.now(), relay, service };
  }

  close() {
    for (const child of [this.service, this.relay]) {
      if (!child || child.exitCode !== null) continue;
      if (child.connected) child.send('stop');
      setTimeout(() => child.kill(), 2000).unref();
    }
  }
}
