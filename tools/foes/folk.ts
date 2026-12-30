// The villagers in the foe studio (studio.ts): each built as the game builds him, standing at ease, and his talk's
// portrait. None is a `Model`, so each says how he's stood here.
import { LitMaterial, Mesh, Vec3, type Node, type PerspectiveCamera, type World } from '../../src/engine/api/index.ts';
import { blockGeometry, bookShape, printGeometry } from '../../src/entities/models/book';
import { grownHead, type GrownHead } from '../../src/entities/models/person/growing';
import type { Who } from '../../src/entities/models/person/who';
import type { ScholarBook } from '../../src/entities/models/scholar';
import { setRelief } from '../../src/world/ground';

/** A villager stood in the studio: his root, and the scene and camera of his talk's portrait. */
export interface Stood {
  root: Node;
  portrait(): Promise<{ scene: World; camera: PerspectiveCamera }>;
}

/** where a villager looks at rest (m: ahead of him, at his own height) */
const AHEAD = new Vec3(0, 1.62, 4);
/** the frames he's posed by before his pictures, for what eases to settle */
const POSED = { step: 1 / 30, frames: 60 };

/** the studio's floor, level with no dais in its middle: on the arena's own a villager stood crouched in the step */
const FLOOR = { half: 2, cell: 1, n: 5, heights: new Float32Array(25), dais: false };

/** Brother Hollis's open book, as his desk lays it (world/houses/library.ts), blank: he's built round one. */
function blankBook(): ScholarBook {
  const shape = bookShape(0.44);
  const paper = new LitMaterial({ color: 0xe8dcc0, roughness: 1 });
  const halves = [0, 1];
  return {
    spine: new Vec3(0, 0.78, 0.65),
    shape,
    table: { x0: -0.6, x1: 0.6, z0: 0.29, z1: 1.01, top: 0.76 },
    blocks: halves.map(() => new Mesh(blockGeometry(shape), paper)),
    prints: halves.map(() => new Mesh(printGeometry(shape), paper)),
    printTop: 0.8,
  };
}

/** `him` in his head, in his finest: he's shown once it's on him. */
async function headOn(who: Who, him: { wear(grown: GrownHead, closeUp: boolean): Promise<void> }): Promise<void> {
  const grown = await grownHead(who, 'near');
  if (!grown) throw new Error(`${who}'s head wasn't grown`);
  await him.wear(grown, true);
}

/** Each villager's builder, his modules loaded as he's asked for. */
export const FOLK: Record<string, () => Promise<Stood>> = {
  async keeper() {
    const { buildKeeper } = await import('../../src/entities/models/keeper');
    setRelief(FLOOR);
    const keeper = buildKeeper();
    keeper.placed();
    await headOn('bertram', keeper);
    for (let k = 0; k < POSED.frames; k++) {
      keeper.pose(POSED.step, { speed: 0, bend: 0, crouch: 0, look: AHEAD, left: null, right: null });
    }
    return { root: keeper.root, portrait: () => staged('bertram') };
  },
  async scholar() {
    const { buildScholar } = await import('../../src/entities/models/scholar');
    setRelief(FLOOR);
    const scholar = buildScholar(blankBook());
    await headOn('hollis', scholar);
    scholar.act.sit = 0;
    scholar.act.look = AHEAD;
    for (let k = 0; k < POSED.frames; k++) scholar.update(POSED.step, null, false);
    return { root: scholar.root, portrait: () => staged('scholar') };
  },
};

/** The talk's portrait of one of the folk, as his card shows it. */
async function staged(id: 'bertram' | 'odo' | 'scholar'): Promise<{ scene: World; camera: PerspectiveCamera }> {
  const { FOLK: SITTERS, folkStaged } = await import('../../src/ui/guide/folkPortraits');
  const building = SITTERS[id].sitter();
  if (!building) throw new Error(`${id} can't be built for his portrait here`);
  let step = building.next();
  while (!step.done) {
    // (his head goes on as its shaders come: with no break the page stood here for good)
    await new Promise((resolve) => setTimeout(resolve));
    step = building.next();
  }
  return folkStaged(step.value, SITTERS[id].backdrop);
}
