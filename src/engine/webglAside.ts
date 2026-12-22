// WebGL2's programs linked aside, as WebGPU's pipelines are compiled aside (`pipelinesAside.ts`). The engine (wgpu)
// asks a program whether it linked the moment it has asked for the link, and the driver answers only once it's done:
// every program of a first visit was compiled one after another with the page waiting on each. The wait was once taken
// out of the page by suspending the engine inside that call (JSPI), which left it borrowed: whatever else called it
// meanwhile (a panel placed again as the bar moved) was refused with "recursive use of an object", and the links still
// went one at a time: a first visit's 131 s.
//
// So the engine is told at once that its shader compiled and its program linked, and goes on. What it then asks of
// the program (where its uniforms are, which slot a block or a map reads) is answered by a stand-in and kept, and set
// on the program once the driver says it's done, on a timer's turn, with nothing of the engine's running. The driver
// links them side by side meanwhile. A draw with a program not linked yet is left out of its frame and counted, and
// the loading screens wait for it, as for WebGPU's; one whose result is kept (made as the engine starts: a map's
// levels, the lamps' shadows) waits for its program there and then.
// Pure, no imports: Node runs its unit test on a made-up driver (tools/lab/test/webglAside.test.mjs).

type Gl = WebGL2RenderingContext;
/** the calls that set a uniform: its place, then its values */
type UniformCall = (place: WebGLUniformLocation | null, ...values: unknown[]) => void;

/** How a program linked aside is counted (`countAside` in pipelinesAside.ts, with the pipelines compiled aside). */
export interface AsideCount {
  /** a draw with it was left out of a frame */
  leftOut(): void;
  /** the driver is done with it, or refused it for `why` */
  done(why?: string): void;
}

/** A uniform's place in a program asked for before it linked: the engine holds it for good. */
class PlaceLater {
  readonly program: WebGLProgram;
  readonly name: string;
  /** the driver's own once the program has linked; null where the program has no such uniform */
  real: WebGLUniformLocation | null = null;

  constructor(program: WebGLProgram, name: string) {
    this.program = program;
    this.name = name;
  }
}

/** A program the engine was told has linked, and what it asked of it since. */
interface Linking {
  program: WebGLProgram;
  shaders: WebGLShader[];
  /** the shaders the engine has let go of meanwhile, kept till a link that failed can say why */
  letGo: WebGLShader[];
  /** its result is kept by the engine: never left out of a frame, waited for as it's drawn with */
  kept: boolean;
  /** its uniform blocks by the index handed out for each, and the slot each is to read */
  blocks: string[];
  slots: Map<string, number>;
  places: PlaceLater[];
  /** its uniforms set before it linked, the last of each */
  values: Map<PlaceLater, () => void>;
  count: AsideCount;
  /** the driver refused it: nothing is ever drawn with it */
  refused: boolean;
}

/** the calls answered here, each kept as the context has it (`driver`) */
const ANSWERED = [
  'getShaderParameter', 'getShaderInfoLog', 'attachShader', 'deleteShader', 'linkProgram', 'getProgramParameter',
  'getProgramInfoLog', 'getUniformBlockIndex', 'uniformBlockBinding', 'getUniformLocation', 'useProgram',
  'deleteProgram',
] as const;
const DRAWS = ['drawArrays', 'drawElements', 'drawArraysInstanced', 'drawElementsInstanced'] as const;

/** how often the driver is asked which programs are done (ms), and how long a turn of settling them may take */
const LOOK_MS = 8;
const TURN_MS = 6;

/** `gl`'s own call `name`, bound to it. */
function ownCall<Name extends keyof Gl>(gl: Gl, name: Name): Gl[Name] {
  return (gl[name] as (...given: unknown[]) => unknown).bind(gl) as Gl[Name];
}

/** `gl`'s call `name` answered by `call` from now on. */
function answer<Name extends keyof Gl>(gl: Gl, name: Name, call: Gl[Name]): void {
  Object.defineProperty(gl, name, { value: call, configurable: true, writable: true });
}

/** `gl`, its programs linked aside from now on, each counted by `count` (told whether its result is kept). */
export class WebglAside {
  /** Whether what's linked now is drawn once and its result kept: so while the engine starts. */
  keeps = true;
  private readonly gl: Gl;
  private readonly count: (kept: boolean) => AsideCount;
  private readonly driver: Pick<Gl, (typeof ANSWERED)[number]>;
  private readonly khr: { COMPLETION_STATUS_KHR: number } | null;
  /** the programs not to be drawn with, still linking or refused, and those still linking, the first asked first */
  private readonly notReady = new Map<WebGLProgram, Linking>();
  private readonly linking = new Set<Linking>();
  private readonly attached = new WeakMap<WebGLProgram, WebGLShader[]>();
  /** the program the engine set last: the driver is given it only once it has linked */
  private wanted: WebGLProgram | null = null;
  private looking = false;

  constructor(gl: Gl, count: (kept: boolean) => AsideCount) {
    this.gl = gl;
    this.count = count;
    this.khr = gl.getExtension('KHR_parallel_shader_compile');
    this.driver = Object.fromEntries(ANSWERED.map((name) => [name, ownCall(gl, name)])) as unknown as typeof this.driver;
    this.answerShaders();
    this.answerPrograms();
    this.answerUniforms();
    this.answerDraws();
  }

  /** the programs still linking */
  get left(): number { return this.linking.size; }

  /** A shader said to have compiled: its log is read if its program's link fails, so it's kept till then. */
  private answerShaders(): void {
    const { gl, driver } = this;
    answer(gl, 'getShaderParameter', (shader, name) => (
      name === gl.COMPILE_STATUS ? true : driver.getShaderParameter(shader, name)));
    answer(gl, 'getShaderInfoLog', () => '');
    answer(gl, 'attachShader', (program, shader) => {
      const shaders = this.attached.get(program) ?? [];
      shaders.push(shader);
      this.attached.set(program, shaders);
      driver.attachShader(program, shader);
    });
    answer(gl, 'deleteShader', (shader) => {
      const user = shader && [...this.linking].find((linking) => linking.shaders.includes(shader));
      if (user) user.letGo.push(shader);
      else driver.deleteShader(shader);
    });
  }

  /** A program said to have linked as its link is asked for, and what's asked of it kept till it has. */
  private answerPrograms(): void {
    const { gl, driver } = this;
    answer(gl, 'linkProgram', (program) => {
      driver.linkProgram(program);
      const linking: Linking = {
        program, shaders: this.attached.get(program) ?? [], letGo: [], kept: this.keeps, blocks: [], slots: new Map(),
        places: [], values: new Map(), count: this.count(this.keeps), refused: false,
      };
      this.notReady.set(program, linking);
      this.linking.add(linking);
      this.look();
    });
    answer(gl, 'getProgramParameter', (program, name) => (
      name === gl.LINK_STATUS && this.notReady.has(program) ? true : driver.getProgramParameter(program, name)));
    answer(gl, 'getProgramInfoLog', (program) => (
      this.notReady.has(program) ? '' : driver.getProgramInfoLog(program)));
    answer(gl, 'getUniformBlockIndex', (program, name) => {
      const linking = this.notReady.get(program);
      return linking ? linking.blocks.push(name) - 1 : driver.getUniformBlockIndex(program, name);
    });
    answer(gl, 'uniformBlockBinding', (program, index, slot) => {
      const linking = this.notReady.get(program);
      if (linking) linking.slots.set(linking.blocks[index], slot);
      else driver.uniformBlockBinding(program, index, slot);
    });
    answer(gl, 'useProgram', (program) => {
      this.wanted = program;
      if (!program || !this.notReady.has(program)) driver.useProgram(program);
    });
    answer(gl, 'deleteProgram', (program) => {
      const linking = program && this.notReady.get(program);
      if (linking) {
        this.notReady.delete(linking.program);
        if (this.linking.delete(linking)) linking.count.done();
        this.letGo(linking);
      }
      driver.deleteProgram(program);
    });
  }

  /** A uniform's place answered by a stand-in till its program has linked, and what's set on it kept. */
  private answerUniforms(): void {
    const { gl, driver } = this;
    answer(gl, 'getUniformLocation', (program, name) => {
      const linking = this.notReady.get(program);
      if (!linking) return driver.getUniformLocation(program, name);
      const place = new PlaceLater(program, name);
      linking.places.push(place);
      return place;
    });
    const setters: 'uniform1i'[] = [];
    for (const name in gl) if (/^uniform(\d|Matrix)/.test(name)) setters.push(name as 'uniform1i');
    for (const name of setters) {
      const set = ownCall(gl, name) as UniformCall;
      const call: UniformCall = (place, ...values) => {
        if (!(place instanceof PlaceLater)) return set(place, ...values);
        const linking = this.notReady.get(place.program);
        if (!linking) return set(place.real, ...values);
        // (values given as a view of the engine's memory are read later, when they may have changed)
        const own = values.map((value) => (ArrayBuffer.isView(value) ? (value as Float32Array).slice() : value));
        linking.values.set(place, () => set(place.real, ...own));
      };
      answer(gl, name, call as Gl['uniform1i']);
    }
  }

  /** A draw left out while the program set hasn't linked. */
  private answerDraws(): void {
    for (const name of DRAWS) {
      const draw = ownCall(this.gl, name) as (...given: number[]) => void;
      const call = (...given: number[]): void => {
        if (this.mayDraw()) draw(...given);
      };
      answer(this.gl, name, call as Gl[typeof name]);
    }
  }

  /** Whether the program set may be drawn with now: linked, or waited for here where the result is kept. */
  private mayDraw(): boolean {
    const linking = this.wanted && this.notReady.get(this.wanted);
    if (!linking) return true;
    if (linking.kept && !linking.refused) this.settle(linking);
    if (!this.notReady.has(linking.program)) return true;
    linking.count.leftOut();
    return false;
  }

  /** The programs the driver is done with settled, a turn at a time, till none is linking. */
  private look(): void {
    if (this.looking) return;
    this.looking = true;
    const turn = (): void => {
      const until = performance.now() + TURN_MS;
      for (const linking of [...this.linking]) {
        if (!this.isDone(linking)) continue;
        this.settle(linking);
        if (performance.now() >= until) break;
      }
      if (this.linking.size) setTimeout(turn, LOOK_MS);
      else this.looking = false;
    };
    setTimeout(turn, LOOK_MS);
  }

  /** Whether the driver is done with `linking`'s program: asked without waiting for it, where the driver can say. */
  private isDone(linking: Linking): boolean {
    if (!this.khr || this.gl.isContextLost()) return true;
    return this.driver.getProgramParameter(linking.program, this.khr.COMPLETION_STATUS_KHR) === true;
  }

  /** What was asked of `linking`'s program set on it, waiting for its link if it isn't done; the driver's word kept
   *  where it was refused. */
  private settle(linking: Linking): void {
    const { gl, driver } = this;
    const { program } = linking;
    this.linking.delete(linking);
    if (!driver.getProgramParameter(program, gl.LINK_STATUS)) {
      // (a context lost with its programs refused none of them: the page is told of the loss itself)
      linking.refused = !gl.isContextLost();
      linking.count.done(linking.refused ? this.whyRefused(linking) : undefined);
      this.letGo(linking);
      return;
    }
    for (const [name, slot] of linking.slots) {
      const index = driver.getUniformBlockIndex(program, name);
      // (a block the driver found nothing reads has no index)
      if (index !== gl.INVALID_INDEX) driver.uniformBlockBinding(program, index, slot);
    }
    for (const place of linking.places) place.real = driver.getUniformLocation(program, place.name);
    this.notReady.delete(program);
    driver.useProgram(program);
    for (const set of linking.values.values()) set();
    // (the engine's own back, none while that one is still linking itself)
    driver.useProgram(this.wanted && this.notReady.has(this.wanted) ? null : this.wanted);
    linking.count.done();
    this.letGo(linking);
  }

  /** What the driver says of a program it refused: its own log, then its shaders'. */
  private whyRefused({ program, shaders }: Linking): string {
    const { driver } = this;
    const said = [driver.getProgramInfoLog(program), ...shaders.map((shader) => driver.getShaderInfoLog(shader))];
    return said.map((text) => text?.trim()).filter(Boolean).join(' | ') || 'the driver said nothing';
  }

  private letGo(linking: Linking): void {
    for (const shader of linking.letGo.splice(0)) this.driver.deleteShader(shader);
  }
}

/** `canvas`'s WebGL2 context with its programs linked aside from the first on, once the engine has asked for it. */
export function linksAsideOn(canvas: HTMLCanvasElement, count: (kept: boolean) => AsideCount): () => WebglAside | null {
  let aside: WebglAside | null = null;
  const contextOf = canvas.getContext.bind(canvas) as (kind: string, options?: unknown) => RenderingContext | null;
  const getContext = (kind: string, options?: unknown): RenderingContext | null => {
    const context = contextOf(kind, options);
    if (kind === 'webgl2' && context) aside ??= new WebglAside(context as Gl, count);
    return context;
  };
  Object.defineProperty(canvas, 'getContext', { value: getContext, configurable: true, writable: true });
  return () => aside;
}
