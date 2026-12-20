// `lab tunnelabove`: `lab trialtunnel --above` without a browser. The Trials' room is staged in Node (`stage.mjs`),
// the game's camera and the room's dark run as the game runs them, and each frame is drawn natively by Bulwark's frame
// server from the tape the engine's bridge writes (`frameServer.mjs`). The stands, the turns, the frames read at each
// eye outside the passage and the rules are `trialTunnel`'s own (`page/trialTunnelRules.ts`), so its readings are the
// Chrome run's. The hero is the lab's own, the ranger in the gear the lab's seed rolls him (`hero.mjs`).
import { gameHost } from './host.mjs';
import { startEngine } from './engine.mjs';
import { stageRoom } from './stage.mjs';
import { buildHero, gearLine } from './hero.mjs';
import { FrameServer } from './frameServer.mjs';

/** The lab's screen (`node/side.mjs` boots every page on it at a ratio of 1). */
const SCREEN = { width: 1920, height: 1080 };
/** the hero the lab boots by default (`DEFAULT_CLASS` in `node/session.mjs`) */
const HERO = 'ranger';
/** the frames `stand` settles for after placing him (`page/houses.ts`) */
const SETTLE = 15;
/** the frames `viewAs` steps after the view comes (`page/houses.ts`) */
const VIEW_FRAMES = 60;

/**
 * What the run found, and what it took.
 * @typedef {{ lines: string[], problems: string[], frames: number, gpuMs: number, unknown: number,
 *   pids: { node: number, server: number } }} AboveRun
 */

/** `bytes` in megabytes, said. */
function megabytes(bytes) {
  return `${Math.round(bytes / 2 ** 20)} MB`;
}

/** The frames the server draws, each awaited in turn: the last one's pixels kept as a canvas when asked. */
class Frames {
  /** @param {FrameServer} server @param {(bytes: Uint8Array, width: number, height: number) => object} canvasOf */
  constructor(server, canvasOf) {
    this.server = server;
    this.canvasOf = canvasOf;
    /** @type {Promise<import('./frameServer.mjs').ServedFrame> | null} */
    this.last = null;
    this.count = 0;
    this.gpuMs = 0;
    this.unknown = 0;
  }

  /** A frame's tape handed to the server as the bridge gives it, after the one before it. @param {Blob} tape */
  taken(tape) {
    // (in order: a blob's bytes come on their own time, and a tape that hands much over, read after the small tape
    // behind it, reached the server second, its records named by ids the server hadn't been handed yet)
    const before = this.last ?? Promise.resolve(null);
    const bytes = before.then(() => tape.arrayBuffer());
    this.last = bytes.then((read) => this.server.draw(new Uint8Array(read)));
  }

  /** The last frame drawn, as a canvas read from its bottom row up (`canvasLight.ts`). */
  async lastCanvas() {
    const frame = await this.last;
    if (!frame) throw new Error('lab: tunnelabove: no frame was drawn');
    this.count++;
    this.gpuMs += frame.gpuMs;
    this.unknown += frame.unknown;
    return this.canvasOf(frame.pixels, frame.width, frame.height);
  }
}

/** The hero put at (x, z) facing `facing` on the ground, and the room let settle (`stand` in `page/houses.ts`). */
function standAt(staged, ground, [x, z], facing) {
  staged.G.player.walkTo = null;
  staged.G.player.place(new staged.api.Vec3(x, ground(x, z), z), facing);
  for (let k = 0; k < SETTLE; k++) staged.step();
}

/** The camera turned to `yaw`, settled, zoomed out and pitched as `tried` asks (`triedAt` in `trialTunnel.ts`). */
function triedAt(staged, rules, tried, yaw) {
  const { renderer, G } = staged;
  renderer.faceCamera(yaw);
  renderer.settleCamera(G.player.pos);
  renderer.zoomBy(rules.ZOOM_OUT);
  renderer.lookBy(0, tried.pitch);
  for (let k = 0; k < rules.TURN_FRAMES; k++) staged.step();
  return G.camera.position.clone();
}

/** Every stand tried from above, each eye outside the passage read by its frames (`eyesAlong`). */
async function eyesAbove(staged, rules, ground, draw, canary, said) {
  const outside = [];
  let read = 0;
  const [tried] = rules.TRIES.filter((each) => each.view === 'top');
  staged.renderer.setView('top');
  for (let k = 0; k < VIEW_FRAMES; k++) staged.step();
  for (const at of rules.stands()) {
    standAt(staged, ground, at.at, at.facing);
    for (let k = 0; k < rules.REVEAL_FRAMES; k++) staged.step();
    for (let k = 0; k < rules.YAWS; k++) {
      const yaw = at.facing + (k / rules.YAWS) * Math.PI * 2;
      const eye = triedAt(staged, rules, tried, yaw);
      read++;
      const why = rules.outsideOf(eye);
      if (!why) continue;
      const framed = await rules.framesAt(staged.room, canary, at.opens, draw, staged.G.player.model.root);
      outside.push({ stand: at.name, tried: tried.name, yaw, at: eye, outside: why, opens: at.opens, ...framed });
    }
    said(`${at.name}: ${read} eyes read, the process at ${megabytes(process.memoryUsage().rss)}`);
  }
  return { along: { outside, read }, tries: [tried] };
}

/**
 * `trialtunnel --above` run in Node, its frames drawn natively: its lines and problems, the frames drawn and their GPU
 * time, and the processes it ran in (to weigh them).
 * @param {{ canary: string | null, said: (line: string) => void }} asked
 * @returns {Promise<AboveRun>}
 */
export async function tunnelAbove({ canary, said }) {
  const began = performance.now();
  const since = () => `${((performance.now() - began) / 1000).toFixed(1)} s`;
  const host = await gameHost(SCREEN);
  const server = new FrameServer();
  try {
    document.cookie = 'last-stand-quality=high';
    // (the overlay's layer and its glyphs import each other: the glyphs first, as the game's own load meets them)
    await host.load('/src/ui/overlay/glyphs.ts');
    const { bridge, backend } = await startEngine(host.load);
    said(`engine's CPU side on Dawn's ${backend} device: ${since()}`);
    const { canvasOfBytes } = await host.load('/tools/lab/page/canvasLight.ts');
    const frames = new Frames(server, canvasOfBytes);
    // (streamed from before anything is built: what the bridge handed over before a stream began and keeps on a
    // node, a hidden part's records, was drawn by ids no tape held once the part showed)
    bridge.streamTapes(SCREEN.width, SCREEN.height, (tape) => frames.taken(tape));
    const staged = await stageRoom(host.load, 'trials');
    said(`the Trials' room staged: ${since()}`);
    await buildHero(host.load, HERO);
    said(`the ${HERO} built (${gearLine(staged.G.profile)}): ${since()}`);
    const rules = await host.load('/tools/lab/page/trialTunnelRules.ts');
    const { groundHeight } = await host.load('/src/world/ground.ts');
    /** A settled frame: one drawn and left unread, then the one after (`settledFrame` in `trialTunnel.ts`). */
    const draw = async () => {
      staged.renderer.render();
      staged.renderer.render();
      return frames.lastCanvas();
    };
    const { along, tries } = await eyesAbove(staged, rules, groundHeight, draw, canary, said);
    said(`${along.read} eyes read, ${along.outside.length} outside: ${since()}`);
    const lines = [];
    const problems = [];
    rules.judged(along, canary, tries, lines, problems);
    if (frames.unknown) {
      const told = server.said.filter((line) => line.includes('serve: ')).slice(0, 3);
      problems.push(`${frames.unknown} records the frame server was never handed (${told.join('; ')})`);
    }
    const pids = { node: process.pid, server: server.pid };
    return { lines, problems, frames: frames.count, gpuMs: frames.gpuMs, unknown: frames.unknown, pids };
  } finally {
    await server.close();
    await host.close();
  }
}
