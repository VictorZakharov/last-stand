// A house's room's triangles as the game builds it, in the room's own frame, each with what it's part of: what the
// room's measures read (`roomFaults.mjs`, `roomClear.mjs`).

/** What a mesh is told by: the nearest name over it, and its material's. */
function toldBy(mesh, root) {
  let name = '';
  for (let node = mesh; node && node !== root && !name; node = node.parent) name = node.name;
  const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
  const look = materials.map((material) => material.name || `#${material.color?.getHexString() ?? '?'}`).join('+');
  return { name: name || 'unnamed', look };
}

/** Whether a mesh is drawn solid: what's blended or adds its light over a surface fights nothing. */
function drawnSolid(mesh) {
  const material = Array.isArray(mesh.material) ? mesh.material[0] : mesh.material;
  return material.depthWrite !== false && material.colorWrite !== false && !material.transparent;
}

/** Whether a mesh is one plain colour all over: no picture on it, no colours of its own. */
function plainly(mesh) {
  const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
  const pictured = ({ map, normalMap, roughnessMap, emissiveMap }) => map || normalMap || roughnessMap || emissiveMap;
  return !mesh.geometry.attributes.color && !materials.some(pictured);
}

/** Whether a mesh shows, every node over it shown too. */
function shown(mesh, root) {
  for (let node = mesh; node && node !== root; node = node.parent) if (!node.visible) return false;
  return true;
}

/** The names over a mesh, the nearest first. */
function namesOver(mesh, root) {
  const names = [];
  for (let node = mesh; node && node !== root; node = node.parent) if (node.name) names.push(node.name);
  return names;
}

/** Where a mesh stands: once, or once an instance where it's drawn many times over. */
function standings(mesh, Mat4) {
  if (!mesh.isInstancedMesh) return [mesh.matrixWorld];
  return Array.from({ length: mesh.count }, (_, k) => {
    const one = new Mat4();
    mesh.getMatrixAt(k, one);
    return one.premultiply(mesh.matrixWorld);
  });
}

/** The triangles under `root`, each with its look and its mesh: `corners` (x, y, z three times), `look`, `material`,
 *  `mesh` (its number), `plain`, `over` (the names over it). What's drawn many times over (the shelves' books) is
 *  left out, but with `instances`. */
export function trianglesOf(root, { Vec3, Mat4 }, { instances = false } = {}) {
  root.updateMatrixWorld(true);
  const triangles = [];
  let id = 0;
  root.traverse((mesh) => {
    if (!mesh.isMesh || (mesh.isInstancedMesh && !instances) || !shown(mesh, root) || !drawnSolid(mesh)) return;
    const { position } = mesh.geometry.attributes;
    const { index } = mesh.geometry;
    const count = index ? index.count : position.count;
    const { name, look } = toldBy(mesh, root);
    const told = {
      look: `${look} of ${name}`, material: mesh.material, plain: plainly(mesh), over: namesOver(mesh, root),
    };
    const corner = new Vec3();
    for (const stands of standings(mesh, Mat4)) {
      id++;
      for (let at = 0; at < count; at += 3) {
        const corners = [];
        for (let k = 0; k < 3; k++) {
          corner.fromBufferAttribute(position, index ? index.getX(at + k) : at + k).applyMatrix4(stands);
          corners.push(corner.x, corner.y, corner.z);
        }
        triangles.push({ corners, mesh: id, ...told });
      }
    }
  });
  return triangles;
}
