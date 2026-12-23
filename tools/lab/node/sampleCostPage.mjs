// What a GPU pays for 4 samples a pixel, on bare WebGPU: one triangle over the whole target, its pipeline made with
// one thing at a time the game's scene has (`VARIANTS`), drawn at 1 sample and at 4 and timed by the queue's fence. Run
// in a page by sampleCost.mjs; nothing of the game's or the engine's is loaded.

/** the scene's target, as a Mac's village draws it at Very low */
const WIDTH = 1920;
const HEIGHT = 1080;

/** a timed turn holds at least this much of the GPU's work (ms), by passes drawn over in one submit */
const TURN_LEAST_MS = 12;
const PASSES_MOST = 24;
const TURNS = 7;

/**
 * What a variant's scene is drawn with. Each field not said is `PLAIN`'s.
 * @typedef {object} Variant
 * @property {string} name
 * @property {boolean} [inputs] the vertex stage hands each pixel all the lit shader's does (44 numbers)
 * @property {boolean} [mask] the fragment writes which samples it covers
 * @property {boolean} [depthFirst] its depth drawn first in the same pass, then shaded where it's equal
 * @property {boolean} [long] a long shader's work, some maps read and lit; else a flat colour
 * @property {keyof typeof PICKS} [pick] what picks one of `WAYS` ways ahead of that work, as a joined shader its look
 */

/** @type {Required<Variant>} */
const PLAIN = { name: '', inputs: false, mask: false, depthFirst: false, long: false, pick: 'none' };

/** what a pick by a `switch` is named: no shader of ours has one, so what it costs here is said and never a fault */
export const SWITCHED = 'one of 12 ways picked by a switch';

/** @type {Variant[]} */
export const VARIANTS = [
  { name: 'a flat colour, nothing else' },
  { name: 'its depth drawn first', depthFirst: true },
  { name: 'the samples it covers written', mask: true },
  { name: 'every input of the lit shader', inputs: true },
  { name: 'a long shader', long: true },
  { name: 'one of 12 ways picked by an if each', long: true, pick: 'ifs' },
  { name: SWITCHED, long: true, pick: 'switch' },
  { name: 'as the scene draws', inputs: true, long: true, mask: true, depthFirst: true, pick: 'ifs' },
];

/** the ways a pick has, each some work of its own */
const WAYS = Array.from({ length: 12 }, (_, i) => i + 1);
const workOf = (way) => `{ *light += sin(*light * ${way}.1); return (*light).x < 9.0; }`;

/** A way picked by a number of the frame's: `picked`'s body. */
const PICKS = {
  none: 'return true;',
  ifs: `${WAYS.map((way) => `if (asked == ${way}u) ${workOf(way)}`).join('\n  ')}\n  return true;`,
  switch: `switch (asked) {\n    ${WAYS.map((way) => `case ${way}u: ${workOf(way)}`).join('\n    ')}
    default: { return true; }\n  }`,
};

/** the lit shader's inputs past its place on the screen (Bulwark's `VertexOut`): name, type, and whether it's flat */
const INPUTS = [
  ['uv', 'vec2f', false], ['world', 'vec3f', false], ['normal', 'vec3f', false], ['color', 'vec4f', false],
  ['depth', 'f32', false], ['c0', 'vec4f', false], ['c1', 'vec4f', false], ['c2', 'vec4f', false],
  ['part', 'vec4f', true], ['own0', 'vec4f', true], ['own1', 'vec4f', true], ['lit', 'vec4f', true],
];

/** the blocks of work in the long shader, each a map's read and some lighting */
const WORK_BLOCKS = 24;

/** The long shader's body: what it reads can't be told as it's compiled, so none of it is left out. */
const LONG_WORK = Array.from({ length: WORK_BLOCKS }, (_, i) => `
  {
    let texel = textureSampleLevel(map, samp, in.uv * ${(1 + i * 0.37).toFixed(2)} + light.xy * 0.01, 0.0);
    let n = normalize(vec3f(in.uv, 1.0) + texel.xyz);
    let l = normalize(vec3f(${(i * 0.7).toFixed(1)}, 3.0, 1.0) - vec3f(in.uv, light.z));
    let shine = pow(max(dot(n, l), 0.0), 8.0 + texel.w);
    light += texel.rgb * max(dot(n, l), 0.0) * 0.05 + vec3f(shine) * 0.01;
  }`).join('');

/** A variant's whole shader. */
function shaderOf(variant) {
  const inputs = variant.inputs ? INPUTS : INPUTS.slice(0, 1);
  const fields = inputs.map(([name, type, flat], i) =>
    `  @location(${i}) ${flat ? '@interpolate(flat) ' : ''}${name}: ${type},`);
  const handed = inputs.slice(1).map(([name, type]) => {
    const value = { vec3f: 'vec3f(out.uv, 1.0)', vec4f: 'out.uv.xyxy', f32: 'out.uv.x' }[type];
    return `  out.${name} = ${value} * u.one;`;
  });
  // (an input never read is left out by the compiler: read under a test it can't answer)
  const read = variant.inputs
    ? 'if (u.one < 0.0) { light += in.color.rgb + in.world + in.c0.xyz * in.depth + in.c1.xyz + in.c2.xyz'
      + ' + in.part.xyz + in.own0.xyz + in.own1.xyz + in.lit.xyz + in.normal; }'
    : '';
  return `
struct Numbers { one: f32, asked: u32 }
@group(0) @binding(0) var<uniform> u: Numbers;
@group(0) @binding(1) var samp: sampler;
@group(0) @binding(2) var map: texture_2d<f32>;
struct VertexOut {
  @invariant @builtin(position) clip: vec4f,
${fields.join('\n')}
}
@vertex
fn vs_main(@builtin(vertex_index) index: u32) -> VertexOut {
  var out: VertexOut;
  out.uv = vec2f(f32((index << 1u) & 2u), f32(index & 2u));
  out.clip = vec4f(out.uv * 2.0 - 1.0, 0.5, 1.0);
${handed.join('\n')}
  return out;
}
struct Shaded {
  @location(0) color: vec4f,
  ${variant.mask ? '@builtin(sample_mask) samples: u32,' : ''}
}
fn picked(light: ptr<function, vec3f>, asked: u32) -> bool {
  ${PICKS[variant.pick]}
}
@fragment
fn fs_main(in: VertexOut) -> Shaded {
  var light = vec3f(0.18);
  if (!picked(&light, u.asked)) { discard; }
  ${variant.long ? LONG_WORK : ''}
  ${read}
  return Shaded(vec4f(light, 1.0)${variant.mask ? ', 0xFu' : ''});
}`;
}

/** A variant made ready at `samples`: its targets, pipelines and bindings, and `encode`, one pass of it. */
class Scene {
  constructor(device, variant, samples) {
    this.device = device;
    this.variant = variant;
    this.samples = samples;
    const target = (format, count) => device.createTexture({
      size: [WIDTH, HEIGHT], format, sampleCount: count, usage: GPUTextureUsage.RENDER_ATTACHMENT,
    });
    this.colour = target('rgba16float', samples);
    this.mean = samples > 1 ? target('rgba16float', 1) : null;
    this.depth = target('depth32float', samples);
    this.bind();
    this.pipelines();
  }

  bind() {
    const { device } = this;
    this.bindLayout = device.createBindGroupLayout({ entries: [
      { binding: 0, visibility: GPUShaderStage.VERTEX | GPUShaderStage.FRAGMENT, buffer: {} },
      { binding: 1, visibility: GPUShaderStage.FRAGMENT, sampler: {} },
      { binding: 2, visibility: GPUShaderStage.FRAGMENT, texture: {} },
    ] });
    this.numbers = device.createBuffer({ size: 16, usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST });
    // (no way asked for: what a switch costs, it costs with none of its ways run)
    device.queue.writeBuffer(this.numbers, 0, new Float32Array([1, 0]));
    this.map = device.createTexture({
      size: [256, 256], format: 'rgba8unorm', usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST,
    });
    const texels = new Uint8Array(256 * 256 * 4).map((_, i) => (i * 97) & 255);
    device.queue.writeTexture({ texture: this.map }, texels, { bytesPerRow: 1024 }, [256, 256]);
    const sampler = device.createSampler({ addressModeU: 'repeat', addressModeV: 'repeat' });
    this.group = device.createBindGroup({ layout: this.bindLayout, entries: [
      { binding: 0, resource: { buffer: this.numbers } },
      { binding: 1, resource: sampler },
      { binding: 2, resource: this.map.createView() },
    ] });
  }

  pipelines() {
    const { device, variant } = this;
    const module = device.createShaderModule({ code: shaderOf(variant) });
    const nothing = device.createShaderModule({ code: '@fragment fn fs_none() {}' });
    const layout = device.createPipelineLayout({ bindGroupLayouts: [this.bindLayout] });
    const pipeline = (fragment, depthStencil) => device.createRenderPipeline({
      layout,
      vertex: { module, entryPoint: 'vs_main' },
      fragment,
      depthStencil: { format: 'depth32float', ...depthStencil },
      multisample: { count: this.samples },
    });
    const { depthFirst } = variant;
    const shading = { module, entryPoint: 'fs_main', targets: [{ format: 'rgba16float' }] };
    this.shading = pipeline(shading,
      { depthWriteEnabled: !depthFirst, depthCompare: depthFirst ? 'equal' : 'less-equal' });
    if (!depthFirst) return;
    const unshaded = { module: nothing, entryPoint: 'fs_none', targets: [{ format: 'rgba16float', writeMask: 0 }] };
    this.first = pipeline(unshaded, { depthWriteEnabled: true, depthCompare: 'less-equal' });
  }

  encode(encoder) {
    const pass = encoder.beginRenderPass({
      colorAttachments: [{
        view: this.colour.createView(),
        resolveTarget: this.mean?.createView(),
        loadOp: 'clear',
        storeOp: this.mean ? 'discard' : 'store',
      }],
      depthStencilAttachment: {
        view: this.depth.createView(), depthLoadOp: 'clear', depthClearValue: 1, depthStoreOp: 'discard',
      },
    });
    pass.setBindGroup(0, this.group);
    for (const pipeline of [this.first, this.shading]) {
      if (!pipeline) continue;
      pass.setPipeline(pipeline);
      pass.draw(3);
    }
    pass.end();
  }

  /** The GPU's time (ms) over `passes` of it in one submit. */
  async time(passes) {
    const encoder = this.device.createCommandEncoder();
    for (let i = 0; i < passes; i++) this.encode(encoder);
    const work = encoder.finish();
    const from = performance.now();
    this.device.queue.submit([work]);
    await this.device.queue.onSubmittedWorkDone();
    return performance.now() - from;
  }

  drop() {
    for (const texture of [this.colour, this.mean, this.depth, this.map]) texture?.destroy();
    this.numbers.destroy();
  }
}

const middle = (times) => [...times].sort((a, b) => a - b)[times.length >> 1];

/** Enough passes of `scene` in a submit to hold the GPU `TURN_LEAST_MS`. */
async function passesOf(scene) {
  await scene.time(1);
  const one = Math.min(await scene.time(4), await scene.time(4)) / 4;
  return Math.min(PASSES_MOST, Math.max(1, Math.ceil(TURN_LEAST_MS / one)));
}

/** One variant's milliseconds a pass at 1 and 4 samples, in turns. */
async function measure(device, asked) {
  const variant = { ...PLAIN, ...asked };
  const scenes = [1, 4].map((samples) => new Scene(device, variant, samples));
  const passes = [];
  for (const scene of scenes) passes.push(await passesOf(scene));
  const times = [[], []];
  for (let turn = 0; turn < TURNS; turn++) {
    for (const i of [0, 1]) times[i].push(await scenes[i].time(passes[i]) / passes[i]);
  }
  for (const scene of scenes) scene.drop();
  return { name: variant.name, one: middle(times[0]), four: middle(times[1]) };
}

/** Every variant measured, and what drew them. */
export async function measureAll() {
  const adapter = await navigator.gpu?.requestAdapter({ powerPreference: 'high-performance' });
  if (!adapter) throw new Error('no WebGPU adapter');
  const device = await adapter.requestDevice();
  const said = [];
  device.addEventListener('uncapturederror', (event) => said.push(event.error.message));
  const found = [];
  for (const variant of VARIANTS) found.push(await measure(device, variant));
  const { vendor, architecture, description } = adapter.info;
  return { found, said, gpu: [vendor, architecture, description].filter(Boolean).join(' '), pixels: WIDTH * HEIGHT };
}
