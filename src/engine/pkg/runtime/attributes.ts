// Attribute readers preserve normalised, interleaved or otherwise encoded inputs before
// Wasm is available, or when a caller cannot pass raw streams without losing precision.
interface Attribute {
  count: number;
  getX(i: number): number;
  getY(i: number): number;
  getZ(i: number): number;
  getComponent(i: number, component: number): number;
}
interface Matrix { elements: ArrayLike<number> }

/**
 * Every point of `from` placed by `m` into `to` from vertex `at`, as `Vector3.applyMatrix4` places each, read off the
 * array: read and written a vector at a time, the crowd's merge took 0.36 s of a boot's warm-up.
 */
export function placeAll(from: Attribute, m: Matrix,
  to: Float32Array, at: number): void {
  const e = m.elements;
  for (let i = 0, o = at * 3; i < from.count; i++, o += 3) {
    const x = from.getX(i), y = from.getY(i), z = from.getZ(i);
    const w = 1 / (e[3] * x + e[7] * y + e[11] * z + e[15]);
    to[o] = (e[0] * x + e[4] * y + e[8] * z + e[12]) * w;
    to[o + 1] = (e[1] * x + e[5] * y + e[9] * z + e[13]) * w;
    to[o + 2] = (e[2] * x + e[6] * y + e[10] * z + e[14]) * w;
  }
}

/** Every normal of `from` turned by `m` into `to` from vertex `at` and made a unit long, as `Vector3`'s would be. */
export function turnAll(from: Attribute, m: Matrix,
  to: Float32Array, at: number): void {
  const e = m.elements;
  for (let i = 0, o = at * 3; i < from.count; i++, o += 3) {
    const x = from.getX(i), y = from.getY(i), z = from.getZ(i);
    const nx = e[0] * x + e[3] * y + e[6] * z, ny = e[1] * x + e[4] * y + e[7] * z, nz = e[2] * x + e[5] * y + e[8] * z;
    const scale = 1 / (Math.sqrt(nx * nx + ny * ny + nz * nz) || 1);
    to[o] = nx * scale;
    to[o + 1] = ny * scale;
    to[o + 2] = nz * scale;
  }
}

export function streams(count: number, channels: number) {
  return {
    position: new Float32Array(count * 3), normal: new Float32Array(count * 3), uv: new Float32Array(count * 2),
    colour: channels ? new Float32Array(count * channels) : null,
    skinIndex: new Uint16Array(count * 4), skinWeight: new Float32Array(count * 4),
  };
}

interface Inputs {
  position: Attribute;
  normal: Attribute;
  uv?: Attribute;
  color?: Attribute;
  skinIndex?: Attribute;
  skinWeight?: Attribute;
}

export function* appendAttributes(out: ReturnType<typeof streams>, at: number, src: Inputs, place: Matrix,
    turn: Matrix, channels: number, tint: readonly number[] | null, includeColor: boolean, joint: number,
    map: Int32Array | null, uvRx: number, uvRy: number, uvOx: number, uvOy: number, slice: number) {
  // The host can reuse both scratch matrices at the first yield.
  placeAll(src.position, place, out.position, at);
  turnAll(src.normal, turn, out.normal, at);
  if (src.position.count > slice) yield;
  const { uv, colour, skinIndex, skinWeight } = out;
  for (let i = 0; i < src.position.count; i++, at++) {
    if (i && i % slice === 0) yield;
    if (src.uv) {
      uv[at * 2] = src.uv.getX(i) * uvRx + uvOx;
      uv[at * 2 + 1] = src.uv.getY(i) * uvRy + uvOy;
    }
    if (colour) {
      for (let c = 0; c < channels; c++) {
        const component = includeColor && src.color ? src.color.getComponent(i, c) : undefined;
        colour[at * channels + c] = tint ? (component ?? 1) * tint[c] : component ?? 0;
      }
    }
    if (joint < 0 && src.skinIndex && src.skinWeight && map) {
      for (let j = 0; j < 4; j++) {
        const weight = src.skinWeight.getComponent(i, j);
        skinIndex[at * 4 + j] = weight > 0 ? map[src.skinIndex.getComponent(i, j)] : 0;
        skinWeight[at * 4 + j] = weight;
      }
    } else {
      skinIndex[at * 4] = joint;
      skinWeight[at * 4] = 1;
    }
  }
}
