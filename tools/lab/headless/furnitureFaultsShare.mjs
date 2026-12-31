// A process of `lab furniturefaults`: its share of the designs built by the game's own builders and read
// (`node/modelFaults.mjs`).
import fs from 'node:fs';
import path from 'node:path';
import { flickering, floating } from '../node/modelFaults.mjs';
import { gameHost } from './host.mjs';
import { looseDrawn } from './looseDrawn.mjs';

const { share, of, pieces, canary, pictures } = JSON.parse(process.argv[2]);
const host = await gameHost({ width: 1280, height: 720 });
const { builtPiece } = await host.load('/src/furniture/world/joinery/joineryBuilt.ts');
const { kitKeyOf } = await host.load('/src/furniture/world/joinery/joineryKit.ts');
const { designs } = await host.load('/src/furniture/data/joinery.ts');
const { Vec3 } = await host.load('/src/engine/api/index.ts');

const lookOf = (material) => kitKeyOf(material) ?? (material.name || `#${material.color?.getHexString()}`);

/** Whether a mesh is one of a table's tops, shown one at a time. */
function onTabletop(mesh) {
  for (let node = mesh; node; node = node.parent) if (node.userData.tabletop) return true;
  return false;
}

/** A design's triangles where they're drawn, each with its look and whether it's a tabletop's. */
function trianglesOf(contents) {
  contents.updateMatrixWorld(true);
  const triangles = [];
  contents.traverse((mesh) => {
    if (!mesh.isMesh) return;
    const { position } = mesh.geometry.attributes, { index } = mesh.geometry;
    const look = lookOf(mesh.material), top = onTabletop(mesh), corner = new Vec3();
    const count = index ? index.count : position.count;
    for (let at = 0; at < count; at += 3) {
      const corners = [];
      for (let k = 0; k < 3; k++) {
        corner.fromBufferAttribute(position, index ? index.getX(at + k) : at + k).applyMatrix4(mesh.matrixWorld);
        corners.push(corner.x, corner.y, corner.z);
      }
      triangles.push({ corners, look, top });
    }
  });
  return triangles;
}

/** A flat square 4 cm wide looking up, its middle at (x, y, z). */
function square(x, y, z, look) {
  const [a, b, c, d] = [[-1, -1], [-1, 1], [1, 1], [1, -1]].map(([u, v]) => [x + u * 0.02, y, z + v * 0.02]);
  return [{ corners: [...a, ...b, ...c], look }, { corners: [...a, ...c, ...d], look }];
}

/** Whether a part planted clear over the design, and two squares in one plane there, are found. */
function plantedIn(triangles) {
  const top = triangles.reduce((most, { corners }) => Math.max(most, corners[1], corners[4], corners[7]), 0);
  const planted = [
    ...triangles,
    ...square(0, top + 0.03, 0, 'planted'),
    ...square(0.01, top + 0.03, 0.01, 'planted too'),
  ];
  const isPlanted = ({ looks }) => looks.includes('planted');
  return { floats: floating(planted).some(isPlanted), flickers: flickering(planted).some(isPlanted) };
}

const chosen = designs.filter((id) => !pieces || pieces.includes(id)).filter((_, index) => index % of === share);
const found = chosen.map((id) => {
  const triangles = trianglesOf(builtPiece(id).contents);
  if (canary) return { id, planted: plantedIn(triangles) };
  const loose = floating(triangles);
  if (pictures && loose.length) {
    fs.mkdirSync(pictures, { recursive: true });
    fs.writeFileSync(path.join(pictures, `${id}.png`), looseDrawn(triangles, loose));
  }
  return { id, loose: loose.map(({ of: _, ...part }) => part),
    flickers: flickering(triangles.filter((triangle) => !triangle.top)) };
});
process.send(found, () => process.exit(0));
