// Exterior joinery in each cottage's own frame. The wall pieces open with the wall, and the
// roof's edges and ridge with its slates. No trim changes the solid wall or the door's opening.
import { type Material, type Mesh, type Node } from '../engine/api/index.ts';
import { COTTAGE } from './villagePlan';

type Board = (group: Node, w: number, h: number, d: number, x: number, y: number, z: number,
  material: Material, texel?: number) => Mesh;
interface Finish { timber: Material; planks: Material; chimneyLead: Material }

export function cottageTrim(g: Node, M: Finish, block: Board, h: number, rise: number, wing: boolean): void {
  const { w, d, eave } = COTTAGE;
  const run = d / 2 + eave, slope = Math.hypot(run, rise);
  const beam = (w: number, h: number, d: number, x: number, y: number, z: number, material: Material) => {
    const part = block(g, w, h, d, x, y - h / 2, z, material, 1.1);
    part.castShadow = false;
    return part;
  };
  for (const end of [-1, 1]) {
    // Raking verge boards over the slate ends, a drip edge and short projecting rafter tails. The back slope's
    // boards stand 4 mm further out: level with the front's, their faces past the ridge were one plane and flickered
    // (`lab village --only hallFacesSteady`); the ridge's end block covers the step.
    for (const side of [-1, 1]) {
      const out = end > 0 ? 0.004 : 0;
      const verge = beam(0.115, 0.2, slope + 0.12, side * (w / 2 + eave + out), h + rise / 2,
        end * run / 2, M.chimneyLead);
      verge.rotation.x = end * Math.atan2(rise, run);
    }
    // Keep the lip above the slate's lower corner. Any lower hides the door sign from overhead. It stops 5 mm short
    // of the slate's ends, whose faces it shared a plane with.
    beam(w + 2 * eave - 0.01, 0.12, 0.09, 0, h + 0.038, end * run, M.chimneyLead);
    if (wing && end > 0) continue;
    for (const x of [-2.94, -1.02, 1.02, 2.94]) {
      beam(0.14, 0.16, 0.49, x, h - 0.15, end * (d / 2 + 0.23), M.planks);
    }
    // Braces below the windows, and a pair of knee braces from each corner up to the plate.
    for (const side of [-1, 1]) {
      const face = end * (d / 2 + 0.026);
      beam(0.98, 0.105, 0.085, side * 2.53, 0.94, face, M.timber).rotation.z = -side * 0.71;
      beam(0.91, 0.12, 0.087, side * 2.63, h - 0.45, face, M.timber).rotation.z = side * -0.79;
      beam(1.91, 0.11, 0.1, side * 2, 1.25, face, M.planks);
      // Side-wall chevrons stop below the loft's little windows.
      const brace = beam(0.085, 2.57, 0.15, side * (w / 2 + 0.026), 1.67, end * 1.09, M.timber);
      brace.rotation.x = end * 0.8;
    }
  }
  beam(w + 2 * eave + 0.18, 0.19, 0.26, 0, h + rise + 0.05, 0, M.chimneyLead);
  for (const side of [-1, 1]) {
    beam(0.16, 0.31, 0.31, side * (w / 2 + eave), h + rise + 0.08, 0, M.chimneyLead);
  }
}
