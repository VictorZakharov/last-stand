// Each visitor brings his own set. Preview a finish on the empty table with ?chessSet=odo or hollis.
import type { Villager } from '../chess/villagers';
import { LitMaterial, Node } from '../engine/api/index.ts';
import * as shapes from '../engine/api/shapes/index.ts';
import { canvasOf, ctx2d } from '../core/textures';
import { mulberry } from '../util';
import { part } from './decorKit';
import { ebonyLacquer, enamel, lustre } from './chessFinish';

declare const __DEV_TOOLS__: boolean;
type Owner = 'odo' | 'hollis' | 'home';
export type Finish = ReturnType<typeof finish>;
const sets = new Map<Owner, Finish>();
let owner: Villager | 'home' | null = null;
export function useSet(id: Villager | 'home' | null): void { owner = id; }

export function chessSkin(): Finish | undefined {
  const name = owner ?? (import.meta.env.DEV || __DEV_TOOLS__ ? new URLSearchParams(location.search).get('chessSet') : null);
  if (name !== 'odo' && name !== 'hollis' && name !== 'home') return;
  if (!sets.has(name)) sets.set(name, finish(name));
  return sets.get(name);
}

export const HOME_BOARD = { ivory: 0xfff1cd, ebony: 0x181216, frame: 0x211518, trim: 0xd4b589 } as const;

/** `surface` darkened in a turned piece's hollows (its vertices' colours: world/chessTurning.ts). The glass has none. */
function hollowed(surface: LitMaterial): LitMaterial {
  surface.vertexColors = true;
  return surface;
}

/** Odo's gold and silver: a plated finish. Mirror bright, its painted window lit over the bloom's threshold, and every
 *  crown and foot had a halo. */
function plated(tint: number): LitMaterial {
  const metal = hollowed(lustre(tint));
  metal.emissiveIntensity = 0.2;
  metal.roughness = 0.6;
  return metal;
}

function finish(owner: Owner) {
  if (owner === 'home') {
    const lacquer = (color: number) => new LitMaterial({ color, roughness: 0.39, metalness: 0.09 });
    const c = canvasOf(512), ctx = ctx2d(c);
    for (let i = 0; i < 64; i++) {
      const x = i % 8, y = Math.floor(i / 8);
      ctx.fillStyle = '#' + ((x + y) % 2 ? HOME_BOARD.ebony : HOME_BOARD.ivory).toString(16).padStart(6, '0');
      ctx.fillRect(x * 64, y * 64, 64, 64);
    }
    // A satin playing surface keeps the loft lamp out of the back ranks in Top view.
    const field = enamel(c, 0xffffff, 0.075, 0.64);
    field.metalness = 0.02;
    return { owner, trim: lacquer(HOME_BOARD.trim), frame: lacquer(HOME_BOARD.frame),
      white: hollowed(lacquer(0xf0d3a0)), black: hollowed(ebonyLacquer()), clear: null,
      field, border: null, jewels: null };
  }
  const glass = owner === 'hollis';
  const polished = (color: number) => new LitMaterial({ color, metalness: 0.4, roughness: 0.42 });
  return {
    owner, trim: polished(glass ? 0xbcd7ee : 0xe3ab45),
    frame: polished(glass ? 0x304659 : 0x53271a),
    white: glass ? lustre(0x008fff) : plated(0xffbf32),
    black: glass ? lustre(0x83144f) : plated(0xb4c8ec),
    clear: glass ? lustre(0xcadaff, true) : null,
    field: tiles(glass), border: glass ? null : marquetry(),
    jewels: glass ? null : [polished(0x009985), polished(0xba0b37)],
  };
}

// Mother of pearl chips in blue resin and white shell, or clear bevelled panes over silver and smoked glass.
function tiles(glass: boolean) {
  const c = canvasOf(1024), ctx = ctx2d(c), rand = mulberry(7847);
  for (let i = 0; i < 64; i++) {
    const x = i % 8, y = Math.floor(i / 8), dark = (x + y) % 2;
    ctx.save();
    ctx.translate(x * 128, y * 128);
    ctx.beginPath();
    ctx.rect(0, 0, 128, 128);
    ctx.clip();
    if (glass) {
      const sky = ctx.createLinearGradient(0, 0, 18, 128);
      const cols = dark ? ['#657887', '#253543', '#101c26', '#37434d'] : ['#effbff', '#93b5d5', '#d0e2ed', '#7790ab'];
      cols.forEach((col, j) => sky.addColorStop(j / 3, col));
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, 128, 128);
      ctx.fillStyle = '#e3faff21';
      ctx.beginPath();
      ctx.moveTo(0, 26 + 12 * Math.sin(x + y));
      ctx.lineTo(128, 5);
      ctx.lineTo(128, 35);
      ctx.lineTo(0, 65);
      ctx.fill();
      ['#0d1e30', '#f3fbff', '#61768a', '#bddeff'].forEach((col, j) => {
        ctx.strokeStyle = col;
        ctx.lineWidth = j === 0 ? 3 : 1;
        ctx.beginPath();
        ctx.roundRect(j + 1, j + 1, 126 - 2 * j, 126 - 2 * j, 6 - j);
        ctx.stroke();
      });
    } else {
      ctx.fillStyle = dark ? '#041871' : '#becbdd';
      ctx.fillRect(0, 0, 128, 128);
      for (let j = 0; j < 125; j++) {
        const a = rand() * 150 - 11, b = rand() * 150 - 11;
        const w = 4 + rand() * 34, h = w * (0.17 + rand() * 0.63);
        const shell = ctx.createLinearGradient(a, b, a + w, b + h);
        const colors = dark ? ['#024ee1', '#008fff', '#09104e', '#13299c'] : ['#ffffff', '#b4c4df', '#ffecca', '#ebffff'];
        shell.addColorStop(0, colors[Math.floor(rand() * 4)]);
        shell.addColorStop(1, dark ? '#00105405' : '#fff0');
        ctx.globalAlpha = dark ? 0.32 + rand() * 0.56 : 0.56;
        ctx.fillStyle = shell;
        ctx.beginPath();
        ctx.moveTo(a, b);
        ctx.lineTo(a + w * 0.8, b - rand() * h);
        ctx.lineTo(a + w, b + h);
        ctx.lineTo(a + rand() * w, b + h * 0.8);
        ctx.fill();
      }
    }
    ctx.restore();
  }
  // The pane gradients carry the reflection. A sharp second image of the
  // room lamp here blooms across several files in the seated view.
  const field = enamel(c, 0x9ebaff, 0.44, 0.65);
  field.metalness = 0.05;
  return field;
}

// One repeat between neighbouring coordinates. Alternating boxwood and ebony points set into a lozenge.
function marquetry() {
  const c = canvasOf(256, 80), ctx = ctx2d(c);
  ctx.fillStyle = '#421611';
  ctx.fillRect(0, 0, 256, 80);
  for (const y of [0, 67]) {
    ctx.fillStyle = '#f1bd64';
    ctx.fillRect(0, y, 256, 13);
    for (let i = -1; i < 33; i++) {
      ctx.fillStyle = ['#823224', '#1e3427', '#ebc890', '#331913'][(i + 4) % 4];
      ctx.fillRect(i * 8, y + 2, 7, 9);
    }
  }
  ctx.translate(128, 40);
  for (const [size, color] of [[1, '#efba65'], [0.89, '#230f0d'], [0.7, '#efe2bf']] as const) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(-82 * size, 0);
    ctx.lineTo(0, -27 * size);
    ctx.lineTo(82 * size, 0);
    ctx.lineTo(0, 27 * size);
    ctx.fill();
  }
  for (let i = 0; i < 16; i++) {
    ctx.rotate(Math.PI / 8);
    ctx.fillStyle = i % 2 ? '#fff2c6' : '#14121b';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(-5, 12);
    ctx.lineTo(0, 24);
    ctx.lineTo(5, 12);
    ctx.fill();
  }
  return enamel(c, 0xffdfac, 0.19, 0.52);
}

export function setInlays(board: Node, skin: Finish, pitch: number, mid: number, top: number): void {
  for (const s of [-1, 1]) {
    for (const t of [-1, 1]) {
      const at: [number, number, number] = [s * mid, top, t * mid];
      part(board, shapes.octahedron(0.01).scale(1, 0.22, 1), skin.trim, at);
      const stone = skin.jewels?.[s === t ? 0 : 1] ?? skin.white;
      part(board, shapes.octahedron(0.007).scale(1, 0.55, 1), stone, [at[0], top + 0.001, at[2]]);
    }
    if (skin.border) for (let i = -3; i <= 3; i++) {
      const strip = () => shapes.plane(pitch, 0.015).rotateX(-Math.PI / 2);
      part(board, strip(), skin.border, [i * pitch, top + 0.0002, s * mid]);
      part(board, strip().rotateY(Math.PI / 2), skin.border, [s * mid, top + 0.0002, i * pitch]);
    }
  }
}
