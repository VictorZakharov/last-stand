// The game's own maps drawn again for the castle, once they've come: the joiners' carvings (core/carving.ts) as pale
// stone, darker where they're cut deep (in one flat colour, with the relief alone, they vanished wherever a light met
// them square on), and the limewash and the trodden earth with their blotches quieted: over a whole hall's wall the one's
// read as smears of soot, over the ward the other's as spilt oil.
import { mapsArrived } from '../../core/textures';
import { CanvasTexture, SRGBColorSpace, type Texture } from '../../engine/api/index.ts';

/** how a map is drawn again: its size (px) and what's laid over it in turn, each how, in what colour and how strongly */
interface Redrawn { wide: number; tall: number; over: readonly (readonly [how: GlobalCompositeOperation, colour: string, share: number])[] }

/** half the carvings' sheet each way (the relief keeps its own), greyed; the deepest cut comes no darker than the last */
const STONE: Redrawn = { wide: 512, tall: 256, over: [['saturation', '#808080', 1], ['screen', '#918978', 1]] };
/** the limewash's own mean laid over it */
const LIME: Redrawn = { wide: 256, tall: 256, over: [['source-over', '#c8c5be', 0.55]] };
/** the earth's */
const EARTH: Redrawn = { wide: 512, tall: 512, over: [['source-over', '#1f1810', 0.42]] };

/** the floorboards' own mean laid over them: their grain stood up in ribs as thick as a finger */
const BOARDS: Redrawn = { wide: 1024, tall: 1024, over: [['source-over', '#5f4930', 0.36]] };

/** one of each for both the castle's places */
const made = new Map<Redrawn, CanvasTexture>();

function redrawn(from: Texture, how: Redrawn): CanvasTexture {
  const kept = made.get(how);
  if (kept) return kept;
  const canvas = document.createElement('canvas');
  canvas.width = how.wide;
  canvas.height = how.tall;
  const drawn = new CanvasTexture(canvas);
  drawn.colorSpace = SRGBColorSpace;
  drawn.wrapS = from.wrapS;
  drawn.wrapT = from.wrapT;
  drawn.repeat.copy(from.repeat);
  made.set(how, drawn);
  void mapsArrived([from]).then(() => {
    const pen = canvas.getContext('2d')!;
    pen.drawImage(from.image as HTMLCanvasElement, 0, 0, how.wide, how.tall);
    for (const [operation, colour, share] of how.over) {
      pen.globalCompositeOperation = operation;
      pen.globalAlpha = share;
      pen.fillStyle = colour;
      pen.fillRect(0, 0, how.wide, how.tall);
    }
    drawn.needsUpdate = true;
  });
  return drawn;
}

/** The carvings' shading in stone. */
export const stoneShading = (carved: Texture): CanvasTexture => redrawn(carved, STONE);

/** The trodden earth's, quieted. */
export const quietEarth = (soil: Texture): CanvasTexture => redrawn(soil, EARTH);

/** The floorboards', quieted. */
export const quietBoards = (boards: Texture): CanvasTexture => redrawn(boards, BOARDS);

/** The limewash's shading, quieted. */
export const quietLime = (lime: Texture): CanvasTexture => redrawn(lime, LIME);
