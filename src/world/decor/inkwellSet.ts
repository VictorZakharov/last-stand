// The Inkwell Set (data/decor.ts): a writing set on a footed pewter tray with a gallery rim: a cut-glass inkwell in a pewter
// collar with a hinged lid, a goose quill standing in a turned holder, a pierced sand pot, a stick of red sealing wax and a
// folded letter waiting to be sealed.
import { Node } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { fineMats, line, part, ring, slab, turned } from '../decorKit';
import type { Mats } from '../rooms';

export function model(g: Node, M: Mats): void {
  void M;
  const F = fineMats();
  // (the tray: pewter, a flat floor and a low gallery rim of balusters, on four ball feet)
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) part(g, shapes.sphere(0.01, 8, 6), F.pewter, [sx * 0.125, 0.008, sz * 0.075]);
  slab(g, 0.29, 0.008, 0.18, [0, 0.01, 0], F.pewter);
  slab(g, 0.29, 0.012, 0.008, [0, 0.018, 0.086], F.pewter);
  slab(g, 0.29, 0.012, 0.008, [0, 0.018, -0.086], F.pewter);
  for (const s of [-1, 1]) slab(g, 0.008, 0.012, 0.18, [s * 0.141, 0.018, 0], F.pewter);
  part(g, shapes.box(0.272, 0.003, 0.162), F.velvetGreen, [0, 0.019, 0]);
  const top = 0.02;
  // (the inkwell: a faceted glass pot in a turned pewter collar, a hinged lid with a knob)
  const well = new Node();
  well.position.set(-0.085, top, 0.01);
  g.add(well);
  part(well, shapes.cylinder(0.034, 0.038, 0.044, 8), F.glass, [0, 0.022, 0]);
  // (the ink in it, its foot a little over the glass's: level with it, the two bottoms flickered)
  part(well, shapes.cylinder(0.03, 0.034, 0.028, 8), F.ebony, [0, 0.017, 0]);
  part(well, turned([[0.038, 0], [0.042, 0.004], [0.038, 0.008], [0.036, 0.008], [0.036, 0.004]], 20), F.pewter);
  part(well, turned([[0.03, 0.04], [0.036, 0.044], [0.03, 0.05], [0.02, 0.054], [0.016, 0.062], [0.01, 0.064], [0.01, 0.07], [0.006, 0.072],
    [0.016, 0.076], [0.004, 0.08], [0, 0.08]], 20), F.pewter);
  ring(well, 0.034, 0.0022, F.pewter, [0, 0.042]);
  part(well, shapes.box(0.006, 0.006, 0.02), F.pewter, [0, 0.046, -0.03]);
  // (the sand pot: a squat turned pot with a domed pierced top)
  const sand = new Node();
  sand.position.set(0.06, top, 0.052);
  g.add(sand);
  part(sand, turned([[0, 0], [0.022, 0], [0.027, 0.01], [0.024, 0.026], [0.018, 0.036], [0.014, 0.044], [0.018, 0.05], [0.012, 0.056],
    [0.004, 0.06], [0, 0.062]], 20), F.pewter);
  for (let k = 0; k < 10; k++) {
    const a = k * Math.PI / 5;
    part(sand, shapes.sphere(0.0016, 4, 3), F.ebony, [Math.sin(a) * 0.01, 0.054, Math.cos(a) * 0.01]);
  }
  // (the quill in its holder: a turned stem with a ring to stand the feather in, the feather tall and bent)
  const holder = new Node();
  holder.position.set(0.075, top, -0.04);
  g.add(holder);
  part(holder, turned([[0, 0], [0.024, 0], [0.026, 0.006], [0.016, 0.014], [0.01, 0.03], [0.014, 0.04], [0.02, 0.046], [0.01, 0.05],
    [0, 0.05]], 18), F.pewter);
  // (its shaft thinner than the vane is thick, so it runs inside it and shows only below it)
  line(holder, [0, 0.046, 0], [0.012, 0.19, -0.018], 0.0012, F.ivory, 6);
  part(holder, shapes.sphere(1, 10, 8).scale(0.016, 0.07, 0.003), F.parchment, [0.014, 0.14, -0.012], [0.0, 0.0, -0.14]);
  // (a stick of sealing wax and a letter folded and ready: a pale packet with a red tongue)
  part(g, shapes.box(0.07, 0.008, 0.012), F.ruby, [-0.01, top + 0.004, -0.07], [0, 0.18, 0]);
  part(g, shapes.box(0.012, 0.009, 0.014), F.gold, [-0.047, top + 0.0045, -0.063], [0, 0.18, 0]);
  const letter = new Node();
  letter.position.set(0.005, top + 0.003, -0.022);
  letter.rotation.y = -0.25;
  g.add(letter);
  part(letter, shapes.box(0.07, 0.004, 0.05), F.parchment, [0.0, 0.0, 0], [0, 0, 0]);
  part(letter, shapes.box(0.052, 0.003, 0.018), F.parchment, [0.0, 0.0035, 0.012]);
  part(letter, shapes.cylinder(0.008, 0.008, 0.003, 14), F.ruby, [0.0, 0.0065, 0.005]);
}
