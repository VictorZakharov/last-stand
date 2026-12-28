// Who stands where the hero would (`--him`): a figure of a man's size and no more, so a view from above shows whether what's
// seen through leaves him to be seen. The hero himself is the game's, which the studio never boots.
import { LitMaterial, Mesh, Node } from '../../src/engine/api/index.ts';
import * as shapes from '../../src/engine/api/shapes/index.ts';

/** A plain figure 1.8 m tall, standing on its node's floor. */
export function standIn(): Node {
  const him = new Node();
  him.name = 'castle stand-in';
  const cloth = new LitMaterial({ color: 0x7a1f1a, roughness: 0.9 });
  const skin = new LitMaterial({ color: 0xb98a68, roughness: 0.8 });
  const parts: [ReturnType<typeof shapes.cylinder>, LitMaterial, number][] = [
    [shapes.cylinder(0.17, 0.2, 0.86, 14), cloth, 0.43],
    [shapes.cylinder(0.27, 0.18, 0.62, 14), cloth, 1.17],
    [shapes.sphere(0.13, 16, 12), skin, 1.66],
  ];
  for (const [shape, material, height] of parts) {
    const part = new Mesh(shape, material);
    part.position.y = height;
    part.castShadow = part.receiveShadow = true;
    him.add(part);
  }
  return him;
}
