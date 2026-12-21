// The worker never draws the reduced meshes. Keep every triangle and vertex in the Twins' bones.
export const MeshoptSimplifier = {
  ready: Promise.resolve(),
  simplify(indices: Uint32Array) { return [indices, 0] as const; },
};
