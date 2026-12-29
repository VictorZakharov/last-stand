// Native GPU minimap renderer (ui/minimapColumn.ts): paints the static map (arena boundary/dais/portals or village
// plan + upright house icons, minimapBackdrop.ts) once per mode/biome/yaw/zoom into a panel slid under the round as
// the hero walks zoomed in (minimapZoom.ts), drawn larger or smaller as the zoom glides and painted again as it
// stops, the rim vignette and compass over it, and renders all
// dynamic entities (enemies, co-op pings, village house-partner rings, player arrows) as pooled GPU `Panel` primitives
// inside `column.map` — eliminating per-frame 200x200 Canvas2D redraws and `copyExternalImageToTexture` uploads.
import { G } from '../state';
import { houseDoor } from '../data/houses';
import { cameraYaw } from '../core/renderer';
import { Panel, onAfterAtlas } from './kit/panel';
import { Label } from './overlay/layer';
import { TALLEST_SLOT, atlasReady, atlasSide } from './overlay/atlas';
import { uiScales } from './scale';
import { MINIMAP_METRES, VILLAGE_ARROW } from './minimapHooks';
import { plinthMarks, villageMinimapScale } from './villageMinimap';
import { askRoomShot, roomFrame, roomMapKey, roomMapped } from './roomMinimap';
import { paintMap, paintRim, REF_W } from './minimapBackdrop';
import { glidedAcross, MINIMAP_VIEW, MINIMAP_ZOOM, zoomGliding } from './minimapZoom';
import { forgetPlaceMaps, onOtherFloor, partnerWays, placeFrame, placeKey, placeMapHere, stepPlaceMap, waysShown } from './placeMinimap';
import { badgeReach, WayMarks } from './placeWays';
import { forgetRoomShot } from './roomShot';
import { state as props } from '../world/destructible';
import { villageTrees } from '../world/villageTreesSeen';
import { minimapNight } from './villageMinimapNight';
import { lampsKey } from './villageMinimapLamps';
import { hollisHasGift } from '../game/challengeReward';
import { trialsStarted } from '../game/trialsQuest';
import { hollisAwaits } from './sealedDoorMark';
import { activeMapPings } from './ping';
import { deliveryWanted, partnersByHouse } from './houseMarks';
import { seenWithin } from '../core/sight';
import type { PlaceMap } from '../world/placeMap';
import { mistCentre, mistRevision, mistRim } from '../core/mist';

/** Camera yaw quantization steps per radian for static background caching (~0.11 deg). */
const YAW_QUANT = 500;
/** zoomed in, how far past the round the map is painted on each side (a share of the round's width), and how much
 *  of that it slides as the hero walks before it's painted again round him */
const MAP_MARGIN = 0.25;
const SLIDES = 0.8;

/** Pre-baked player arrow sprite sheet: 8x8 grid of 64 angles, white fill + dark outline, tinted on the GPU. */
const ARROW_COLS = 8;
const ARROW_BINS = ARROW_COLS * ARROW_COLS;
/** the arrow's length in its sheet's cell (its path from -6 to 5) */
const ARROW_LONG = 11;
/** the ground a hero's arrow stands for zoomed in (m): his reach either side of him, drawn as much larger as the
 *  props are (`DRAWN_LARGER`), so close up it's as large beside them as he is (from the owner: "player arrow need
 *  to be larger to indicate zoom and relative size to other objects"); zoomed out it keeps its size */
const ARROW_GROUND = 2.6;
/** the most the arrows' sheet is painted finer as they grow: its 64 turns at 1.5 times are 576 px square at a
 *  ratio of 2, 1.3 MB of the labels' atlas (0.6 at its own size); grown past it, an arrow is drawn a little soft */
const ARROW_PAINT_MOST = 1.5;
const ARROW_CELL = 24;
/** how far the arrow itself reaches from its cell's middle (a share of the cell's width) */
const ARROW_REACH = 0.32;
const ARROW_SHEET_SIZE = ARROW_COLS * ARROW_CELL;
/** the finest the arrows' sheet is painted (canvas px per px of it): the atlas's tallest slot. Painted finer, it had
 *  no slot, no arrow was drawn, and the atlas was asked for it again every frame (the lab's phone at a ratio of 9.19,
 *  1,276 px; a 6K screen at 200% zoomed in, 1,155: #1229) */
const ARROW_PAINT_FINEST = TALLEST_SLOT / ARROW_SHEET_SIZE;

let arrowSheet: Label | null = null;

function ensureArrowSheet(paintScale: number): Label | null {
  if (arrowSheet && arrowSheet.slot && arrowSheet.painted === paintScale) return arrowSheet;
  if (!atlasReady()) return null;
  if (!arrowSheet) {
    arrowSheet = new Label(0);
    arrowSheet.sizedBy = 'hud';
    arrowSheet.show({
      w: ARROW_SHEET_SIZE,
      h: ARROW_SHEET_SIZE,
      paint(c) {
        c.fillStyle = '#ffffff';
        c.strokeStyle = 'rgba(0,0,0,.85)';
        c.lineWidth = 1.5;
        c.lineJoin = 'round';
        for (let i = 0; i < ARROW_BINS; i++) {
          const col = i & (ARROW_COLS - 1);
          const row = i >> 3;
          const angle = (i / ARROW_BINS) * Math.PI * 2;
          c.save();
          c.translate(col * ARROW_CELL + ARROW_CELL * 0.5, row * ARROW_CELL + ARROW_CELL * 0.5);
          c.rotate(angle);
          c.scale(VILLAGE_ARROW, VILLAGE_ARROW);
          c.beginPath();
          c.moveTo(0, -6);
          c.lineTo(4.5, 5);
          c.lineTo(0, 2.5);
          c.lineTo(-4.5, 5);
          c.closePath();
          c.stroke();
          c.fill();
          c.restore();
        }
      },
    });
  }
  arrowSheet.paint(paintScale);
  return arrowSheet.slot ? arrowSheet : null;
}

interface DotSlot {
  panel: Panel;
  x: number;
  y: number;
  d: number;
  color: string;
  ring: string;
}

/** an elite's dot and the dark ring round it; a boss's and its gold ring */
const ELITE = { fill: '#ffb040', ring: 'rgba(30,10,0,.9)' };
const BOSS = { fill: '#c070ff', ring: '#f0cf78' };
/** a partner's ring and dot at the door of the place he's in */
const PARTNER = { ring: 'rgba(106,184,255,.9)', dot: '#6ab8ff' };
/** ... on the way he went by out of a place: his dot's reach (px of the round's 200) */
const PARTNER_DOT = 3.6;
/** a normal foe's dot, and the dark edge each has */
const FOE = { fill: '#ff3a30', edge: 'rgba(24,0,0,.85)' };

interface RingSlot {
  panel: Panel;
  x: number;
  y: number;
  d: number;
  borderW: number;
  fill: string;
  border: string;
  opacity: number;
  shadow: boolean;
}

interface ArrowSlot {
  panel: Panel;
  x: number;
  y: number;
  size: number;
  bin: number;
  color: string;
  boundBin: number;
  boundColor: string;
  slotX: number;
  slotY: number;
  side: number;
  painted: number;
}

const quantHalf = (v: number): number => Math.round(v * 2) * 0.5;
const quantQuarter = (v: number): number => Math.round(v * 4) * 0.25;
/** Pixel-pitch bitset (~1 px cells on the 200 px minimap) to skip exact duplicate overdraw while preserving crisp round dots. */
const DOT_GRID = 192;
const dotSeen = new Uint32Array((DOT_GRID * DOT_GRID + 31) >> 5);
/** Reusable scratch coordinates for normal enemy blips painted onto the single swarm overlay panel. */
const swarmDotXY = new Float32Array(DOT_GRID * DOT_GRID * 2);

/** Manages GPU-native minimap layers inside a `column.map` panel. */
export class MinimapGpu {
  /** the place's map, slid under the round zoomed in; the rim's shade and the compass over it */
  private readonly ground: Panel;
  private readonly rimLayer: Panel;
  /** where the map was last painted round (m), at what zoom, how far past the round (px of the round's panel), and
   *  the rim's key: as the zoom glides the map painted is drawn larger or smaller, painted again once it stops */
  private painted = { x: 0, z: 0, zoom: 1, margin: 0 };
  private rimKey = '';
  private slid = { x: Number.NaN, y: Number.NaN, size: -1 };
  /** a place's ways out, over its map (`MapWay`) */
  private readonly ways: WayMarks;
  private readonly swarmDots: Panel;
  private readonly enemyLayer: Panel;
  private readonly markLayer: Panel;
  /** Limited Vision's clearing follows the same drifting banks as the scene. */
  private readonly blind: Panel;
  private blindKey = '';
  private readonly blindEdge = new Float32Array(mistRim.length);
  private readonly playerLayer: Panel;

  private readonly enemyPool: DotSlot[] = [];
  private enemyUsed = 0;
  private swarmDotGen = 0;
  private swarmDotShown = false;
  private readonly prevDotSeen = new Uint32Array(dotSeen.length);
  private prevDotSide = -1;
  private prevDotCount = -1;
  private lastEnemyAt = -1;
  private lastEnemyInRun = false;
  private lastEnemyYaw = Number.NaN;
  private lastEnemyInner = -1;

  private readonly markPool: RingSlot[] = [];
  private markUsed = 0;

  private readonly playerPool: ArrowSlot[] = [];
  private playerUsed = 0;
  /** how much finer the arrows' sheet is painted as they grow zoomed in, in halves (`ARROW_PAINT_MOST`) */
  private arrowGrow = 1;

  private readonly unsubAtlas: () => void;
  private visible = false;
  private lastBgBaseKey = '';
  private lastBgKey = '';
  private lastBgYawBin = Number.NaN;
  private lastYawSeen = Number.NaN;
  private lastBgAt = -1;
  /** the world's point at the map's middle (m): the origin but in a house's rooms, whose scene's middle it is */
  private middleX = 0;
  private middleZ = 0;

  constructor(map: Panel) {
    this.ground = new Panel(map, { position: 'absolute', inset: [0, 'auto', 'auto', 0] });
    this.rimLayer = new Panel(map, { position: 'absolute', inset: 0 });
    this.ways = new WayMarks(map);
    this.swarmDots = new Panel(map, { position: 'absolute', inset: 0 });
    this.swarmDots.show(false);
    this.enemyLayer = new Panel(map, { position: 'absolute', inset: 0 });
    this.markLayer = new Panel(map, { position: 'absolute', inset: 0 });
    this.blind = new Panel(map, { position: 'absolute', inset: 0 });
    this.blind.show(false);
    this.playerLayer = new Panel(map, { position: 'absolute', inset: 0 });
    this.unsubAtlas = onAfterAtlas((ratio) => this.bindArrows(ratio));
  }

  /** Marks the minimap hidden so post-atlas arrow binding does no work while off-screen. */
  hide(): void {
    this.visible = false;
  }

  /** Unsubscribes from post-atlas maintenance when the minimap column is rebuilt. */
  dispose(): void {
    this.visible = false;
    this.unsubAtlas();
  }

  /** Syncs the static map picture (painted on mode/biome/size change and capped at 30 Hz during continuous turns)
   *  and all dynamic GPU blips in lockstep with the backdrop's rotation. */
  update(map: Panel, inner: number, side: number, rim: number): void {
    this.visible = true;
    // (the map slides inside its round, which clips it: the engine rounds a clip by its panel's corners)
    map.look({ radius: MINIMAP_ZOOM.square ? 0 : inner / 2 });
    const inRun = G.mode === 'run';
    const room = !inRun && roomMapped(G.arena.room) ? G.arena.room : null;
    // (the rooms from above, asked for once he has stood in the house a moment: roomShot.ts)
    if (room) askRoomShot(room);
    else forgetRoomShot();
    // (a place with a map of its own: painted a few ms a frame, zoomed as the village is)
    const place = room ? null : placeMapHere();
    if (place) stepPlaceMap(place);
    else forgetPlaceMaps();
    const yaw = cameraYaw();
    const yawBin = Math.round(yaw * YAW_QUANT);
    const frame = room ? roomFrame(room, REF_W) : place ? placeFrame(place, REF_W) : null;
    // (px of the 200 a metre with the whole place on it; zoomed in, round the hero: minimapZoom.ts)
    const whole = inRun ? REF_W / MINIMAP_METRES : frame ? frame.scale : villageMinimapScale(REF_W);
    const across = room ? 0 : REF_W / whole;
    const zoom = room ? 1 : across / glidedAcross(across);
    const S = whole * zoom;
    const midX = frame ? frame.x : 0;
    const midZ = frame ? frame.z : 0;
    const middle = this.middleOf(midX, midZ, across, zoom);
    this.middleX = middle.x;
    this.middleZ = middle.z;
    Object.assign(MINIMAP_VIEW, { s: S, x: middle.x, z: middle.z, zoom, whole: across });
    const baseKey = (inRun
      ? `mm-r|${G.arena.biome}|${G.arena.portals.length}|${props.rev}|${side.toFixed(2)}`
      : room ? `mm-h|${room}|${roomMapKey(room)}|${side.toFixed(2)}`
      : place ? `mm-p|${G.arena.room}|${placeKey(place)}|${side.toFixed(2)}`
      : `mm-v|${villageTrees.length}|${minimapNight()}|${lampsKey()}|${side.toFixed(2)}`);
    const margin = zoom > 1 ? MAP_MARGIN * inner : 0;
    const toPanel = inner / REF_W;
    const nowMs = performance.now();
    let slide = this.slideOf(S, toPanel);
    // (how far the map painted reaches past the round as it's drawn now, larger or smaller as the zoom glides)
    let grown = zoom / this.painted.zoom;
    const reach = ((inner + 2 * this.painted.margin) * grown - inner) / 2;
    const bgDue = baseKey !== this.lastBgBaseKey
      || (zoom !== this.painted.zoom && !zoomGliding())
      || Math.max(Math.abs(slide.x), Math.abs(slide.y)) > reach * SLIDES
      || (yawBin !== this.lastBgYawBin
        && (yawBin === this.lastYawSeen || nowMs - this.lastBgAt >= 1000 / 30 || nowMs < this.lastBgAt));
    this.lastYawSeen = yawBin;
    if (bgDue) {
      this.lastBgBaseKey = baseKey;
      this.lastBgYawBin = yawBin;
      this.lastBgAt = nowMs;
      this.painted = { x: middle.x, z: middle.z, zoom, margin };
      slide = { x: 0, y: 0 };
      grown = 1;
      const size = side + 2 * side * (margin / inner);
      const view = { zoom, dx: middle.x - midX, dz: middle.z - midZ };
      this.lastBgKey = `${baseKey}|${zoom.toFixed(4)}|${yawBin}|${middle.x.toFixed(2)},${middle.z.toFixed(2)}`;
      const paint = paintMap(inRun, room, place, yawBin / YAW_QUANT, side, size, whole, view);
      this.ground.picture(this.lastBgKey, size, size, paint, 'stream');
      MINIMAP_VIEW.paints++;
    }
    this.placeGround(inner, (inner + 2 * this.painted.margin) * grown, slide);
    const rimKey = `mm-rim|${side.toFixed(2)}|${this.lastBgYawBin}`;
    if (rimKey !== this.rimKey) {
      this.rimKey = rimKey;
      this.rimLayer.picture(rimKey, side, side, paintRim(this.lastBgYawBin / YAW_QUANT, side, rim), 'stream');
    }

    const bgYaw = this.lastBgYawBin / YAW_QUANT;
    const half = inner * 0.5;
    const cos = Math.cos(bgYaw);
    const sin = Math.sin(bgYaw);

    const now = G.time;
    const enemyStep = G.enemies.length >= 120 ? 1 / 12 : 1 / 30;
    const enemyDue = !inRun !== !this.lastEnemyInRun
      || this.lastBgYawBin !== this.lastEnemyYaw
      || inner !== this.lastEnemyInner
      || this.lastEnemyAt < 0
      || now - this.lastEnemyAt >= enemyStep
      || now < this.lastEnemyAt;
    if (enemyDue) {
      this.lastEnemyAt = now;
      this.lastEnemyInRun = inRun;
      this.lastEnemyYaw = this.lastBgYawBin;
      this.lastEnemyInner = inner;
      this.syncEnemies(inRun, S, toPanel, half, cos, sin);
    }
    if (!place) this.ways.hide();
    if (room) this.hideMarks();
    else this.syncMarks(inRun, place, S, bgYaw, toPanel, half, cos, sin);
    this.syncPlayers(inRun, place, S, bgYaw, toPanel, half, cos, sin);
    this.placeBlind(inRun, S, toPanel, half, cos, sin);
  }

  /** Follow the same clearing as the sight rays, including its short wake. */
  private placeBlind(inRun: boolean, S: number, toPanel: number, half: number, cos: number, sin: number): void {
    const within = inRun ? seenWithin() : null;
    if (within === null || !G.player) {
      this.blind.show(false);
      return;
    }
    const centre = mistCentre();
    const mx = (centre.x - this.middleX) * S;
    const mz = (centre.z - this.middleZ) * S;
    const px = half + (mx * cos - mz * sin) * toPanel;
    const py = half + (mx * sin + mz * cos) * toPanel;
    const r = within * S * toPanel, side = half * 2;
    const angle = Math.atan2(sin, cos);
    this.blind.show(true);
    // Repaint only when the boundary has moved by about half a panel pixel.
    const key = `mist|${side}|${quantHalf(px)}|${quantHalf(py)}|${quantHalf(r)}|${quantHalf(angle * r)}`;
    if (key === this.blindKey && mistRim.every((ray, i) => Math.abs(r * ray.reach - this.blindEdge[i]) < 0.5)) return;
    this.blindKey = key;
    this.blind.picture(key + '|' + mistRevision(), side, side, (c) => {
      c.beginPath();
      c.rect(0, 0, side, side);
      for (let i = 0; i < mistRim.length; i++) {
        const ray = mistRim[i], radius = r * ray.reach;
        this.blindEdge[i] = radius;
        const x = px + radius * (ray.x * cos - ray.z * sin), y = py + radius * (ray.x * sin + ray.z * cos);
        if (i === 0) c.moveTo(x, y); else c.lineTo(x, y);
      }
      c.closePath();
      c.fillStyle = '#465966';
      c.fill('evenodd');
    });
  }

  /** The world's point at the round's middle (m): the place's own (`mx`, `mz`) with all of it shown; zoomed in,
   *  the hero, kept from showing past the place's edge (a place `across` m across, `zoom` times closer). */
  private middleOf(mx: number, mz: number, across: number, zoom: number): { x: number; z: number } {
    const hero = G.player?.pos;
    if (zoom <= 1 || !hero || MINIMAP_ZOOM.unfollowed) return { x: mx, z: mz };
    const reach = (across / 2) * (1 - 1 / zoom);
    const dx = hero.x - mx;
    const dz = hero.z - mz;
    const far = Math.hypot(dx, dz);
    const keep = far > reach ? reach / far : 1;
    return { x: mx + dx * keep, z: mz + dz * keep };
  }

  /** How far the map has slid on the round since it was painted (px of the round's panel, `toPanel` of them a px of
   *  its 200), as the middle has moved, turned as it was painted. */
  private slideOf(S: number, toPanel: number): { x: number; y: number } {
    const yaw = this.lastBgYawBin / YAW_QUANT;
    if (!Number.isFinite(yaw)) return { x: 0, y: 0 };
    const mx = (this.middleX - this.painted.x) * S;
    const mz = (this.middleZ - this.painted.z) * S;
    const cos = Math.cos(yaw);
    const sin = Math.sin(yaw);
    return { x: (mx * cos - mz * sin) * toPanel, y: (mx * sin + mz * cos) * toPanel };
  }

  /** The map's panel laid under the round, `wide` px square on its middle, slid back by `slide`. */
  private placeGround(inner: number, wide: number, slide: { x: number; y: number }): void {
    const size = quantHalf(wide);
    const x = quantHalf((inner - size) / 2 - slide.x);
    const y = quantHalf((inner - size) / 2 - slide.y);
    if (x === this.slid.x && y === this.slid.y && size === this.slid.size) return;
    this.slid = { x, y, size };
    this.ground.style({ width: size, height: size, inset: [y, 'auto', 'auto', x] });
  }

  private placeDot(idx: number, px: number, py: number, d: number, color: string, ring: string): void {
    let slot = this.enemyPool[idx];
    const x = quantHalf(px - d * 0.5);
    const y = quantHalf(py - d * 0.5);
    const dq = quantHalf(d);
    const border = Math.max(1, quantHalf(dq * 0.16));
    if (!slot) {
      const panel = new Panel(this.enemyLayer, {
        position: 'absolute', width: dq, height: dq, border, inset: [y, 'auto', 'auto', x],
      }, { fill: color, border: ring, radius: dq * 0.5 });
      this.enemyPool.push({ panel, x, y, d: dq, color, ring });
      return;
    }
    slot.panel.show(true);
    if (slot.x !== x || slot.y !== y || slot.d !== dq) {
      slot.x = x;
      slot.y = y;
      const resized = slot.d !== dq;
      slot.d = dq;
      slot.panel.style(resized
        ? { width: dq, height: dq, border, inset: [y, 'auto', 'auto', x] }
        : { inset: [y, 'auto', 'auto', x] });
      if (resized) {
        slot.color = color;
        slot.ring = ring;
        slot.panel.look({ fill: color, border: ring, radius: dq * 0.5 });
        return;
      }
    }
    if (slot.color !== color || slot.ring !== ring) {
      slot.color = color;
      slot.ring = ring;
      slot.panel.look({ fill: color, border: ring });
    }
  }

  private syncEnemies(inRun: boolean, S: number, toPanel: number, half: number, cos: number, sin: number): void {
    let used = 0;
    if (inRun) {
      const side = half * 2;
      const cellScale = (DOT_GRID - 1) / Math.max(1, side);
      const normR = 2.2 * toPanel;
      const normMaxR2 = (half - normR) * (half - normR);
      dotSeen.fill(0);
      let dotCount = 0;
      const enemies = G.enemies;
      for (let i = 0; i < enemies.length; i++) {
        const e = enemies[i];
        if (!e.alive || e.ally) continue;
        if (e.inMist) continue;
        // (Invisible Threat's foes no dot: hidden on the field, they'd be found by the map, `Enemy.unseen`)
        if (e.unseen && !e.boss) continue;
        const mx = (e.pos.x - this.middleX) * S;
        const mz = (e.pos.z - this.middleZ) * S;
        const dx = (mx * cos - mz * sin) * toPanel;
        const dy = (mx * sin + mz * cos) * toPanel;
        if (!e.boss && !e.hero) {
          if (dx * dx + dy * dy > normMaxR2) continue;
          const px = half + dx;
          const py = half + dy;
          const gx = Math.max(0, Math.min(DOT_GRID - 1, (px * cellScale) | 0));
          const gy = Math.max(0, Math.min(DOT_GRID - 1, (py * cellScale) | 0));
          const bit = gy * DOT_GRID + gx;
          const word = bit >> 5;
          const mask = 1 << (bit & 31);
          if ((dotSeen[word] & mask) !== 0) continue;
          dotSeen[word] |= mask;
          const o = dotCount * 2;
          swarmDotXY[o] = px;
          swarmDotXY[o + 1] = py;
          dotCount++;
        } else {
          const r = (e.boss ? 5 : 3.5) * toPanel;
          const maxR = half - r;
          if (dx * dx + dy * dy > maxR * maxR) continue;
          const mark = e.boss ? BOSS : ELITE;
          this.placeDot(used++, half + dx, half + dy, r * 2, mark.fill, mark.ring);
        }
      }
      if (dotCount > 0) {
        if (!this.swarmDotShown) { this.swarmDots.show(true); this.swarmDotShown = true; }
        let dirty = side !== this.prevDotSide || dotCount !== this.prevDotCount;
        if (!dirty) {
          for (let w = 0; w < dotSeen.length; w++) {
            if (dotSeen[w] !== this.prevDotSeen[w]) { dirty = true; break; }
          }
        }
        if (dirty) {
          this.prevDotSeen.set(dotSeen);
          this.prevDotSide = side;
          this.prevDotCount = dotCount;
          const count = dotCount;
          const radius = normR;
          const tau = Math.PI * 2;
          this.swarmDots.picture(`mm-sw|${++this.swarmDotGen}`, side, side, (c) => {
            c.beginPath();
            for (let i = 0; i < count; i++) {
              const x = swarmDotXY[i * 2];
              const y = swarmDotXY[i * 2 + 1];
              c.moveTo(x + radius, y);
              c.arc(x, y, radius, 0, tau);
            }
            // (each dot's dark edge first, the dots over it: where two meet, no edge across them)
            c.strokeStyle = FOE.edge;
            c.lineWidth = Math.max(1, radius * 0.7);
            c.stroke();
            c.fillStyle = FOE.fill;
            c.fill();
          }, 'stream');
        }
      } else if (this.swarmDotShown) {
        this.swarmDots.show(false);
        this.swarmDotShown = false;
        this.prevDotCount = 0;
      }
    } else if (this.swarmDotShown) {
      this.swarmDots.show(false);
      this.swarmDotShown = false;
      this.prevDotCount = 0;
    }
    for (let i = used; i < this.enemyUsed; i++) this.enemyPool[i].panel.show(false);
    this.enemyUsed = used;
  }

  private placeMark(
    idx: number, px: number, py: number, r: number, borderW: number, fill: string, border: string,
    opacity: number, shadow: boolean,
  ): void {
    const d = quantHalf(r * 2);
    const x = quantHalf(px - d * 0.5);
    const y = quantHalf(py - d * 0.5);
    const bw = quantHalf(borderW);
    const op = Math.round(opacity * 100) * 0.01;
    let slot = this.markPool[idx];
    const look = shadow
      ? { fill, border, radius: d * 0.5, opacity: op, shadow: { blur: 3, color: '#000' } }
      : { fill, border, radius: d * 0.5, opacity: op, shadow: undefined };
    if (!slot) {
      const panel = new Panel(this.markLayer, {
        position: 'absolute', width: d, height: d, border: bw, inset: [y, 'auto', 'auto', x],
      }, look);
      this.markPool.push({ panel, x, y, d, borderW: bw, fill, border, opacity: op, shadow });
      return;
    }
    slot.panel.show(true);
    if (slot.x !== x || slot.y !== y || slot.d !== d || slot.borderW !== bw) {
      slot.x = x;
      slot.y = y;
      const resized = slot.d !== d || slot.borderW !== bw;
      slot.d = d;
      slot.borderW = bw;
      slot.panel.style(resized
        ? { width: d, height: d, border: bw, inset: [y, 'auto', 'auto', x] }
        : { inset: [y, 'auto', 'auto', x] });
      if (resized) {
        slot.fill = fill;
        slot.border = border;
        slot.opacity = op;
        slot.shadow = shadow;
        slot.panel.look(look);
        return;
      }
    }
    if (slot.fill !== fill || slot.border !== border || slot.opacity !== op || slot.shadow !== shadow) {
      slot.fill = fill;
      slot.border = border;
      slot.opacity = op;
      slot.shadow = shadow;
      slot.panel.look(look);
    }
  }

  private syncMarks(
    inRun: boolean, place: PlaceMap | null, S: number, yaw: number, toPanel: number, half: number, cos: number, sin: number,
  ): void {
    let used = 0;
    /** A ring and a dot at (x, z): a partner's, or a hand-in's. */
    const ringed = (x: number, z: number, ring: string, dot: string): void => {
      const mx = (x - this.middleX) * S;
      const mz = (z - this.middleZ) * S;
      const dx = (mx * cos - mz * sin) * toPanel;
      const dy = (mx * sin + mz * cos) * toPanel;
      const dist = Math.hypot(dx, dy);
      const outerR = Math.min(6.5 * toPanel, half - dist);
      if (outerR <= 2 * toPanel) return;
      this.placeMark(used++, half + dx, half + dy, outerR, 2 * toPanel, 'transparent', ring, 1, false);
      this.placeMark(used++, half + dx, half + dy, Math.min(4 * toPanel, outerR), 1 * toPanel, dot, 'rgba(0,0,0,.85)', 1, false);
    };
    if (place) {
      const by = partnerWays(place), hero = G.player?.pos;
      const laid = this.ways.follow(waysShown(place), by, {
        half, s: S * toPanel, cos, sin, badge: badgeReach(MINIMAP_VIEW.zoom) * toPanel, arrow: this.arrowAcross(inRun, S) * ARROW_REACH * toPanel,
        middle: [this.middleX, this.middleZ], hero: hero ? [hero.x, hero.z] : null, heart: [place.round.x, place.round.z],
      });
      // (a partner's ring round the way he went by, his dot on its shoulder)
      for (const { way, x, y, r } of laid) if (by.has(way)) {
        const dot = PARTNER_DOT * toPanel, out = r * 0.74;
        this.placeMark(used++, half + x, half + y, r + 1.6 * toPanel, 2 * toPanel, 'transparent', PARTNER.ring, 1, false);
        this.placeMark(used++, half + x + out, half + y - out, dot, toPanel, PARTNER.dot, 'rgba(0,0,0,.85)', 1, false);
      }
    }

    // Village house-partner indicators (under pings & players).
    if (!inRun && !place) {
      // Changing hero moves the empty plinth, leaving the entire painted village intact.
      for (const mark of plinthMarks) {
        if (mark.id === G.profile.classId) continue;
        const mx = (mark.x - this.middleX) * S, mz = (mark.z - this.middleZ) * S;
        const x = half + (mx * cos - mz * sin) * toPanel;
        const y = half + (mx * sin + mz * cos) * toPanel;
        const r = mark.radius * toPanel;
        if (x < -r || x > 2 * half + r || y < -r || y > 2 * half + r) continue;
        this.placeMark(used++, x, y, r, 0, mark.fill, 'transparent', 1, false);
      }
      const houses = partnersByHouse();
      for (const id of houses.keys()) {
        const door = houseDoor(id);
        ringed(door.x, door.z, PARTNER.ring, PARTNER.dot);
      }
    }

    // The hand-in marker: a gold ring and dot at the library's door while the hunt waits on Hollis (#1186), or the
    // war table's challenges' reward does (game/challengeReward.ts).
    const markDoor = (id: 'library' | 'records') => {
      const door = houseDoor(id);
      ringed(door.x, door.z, 'rgba(255,200,90,.9)', '#ffc85a');
    };
    if (!inRun && !place && (hollisHasGift() || hollisAwaits(trialsStarted()))) markDoor('library');
    if (!inRun && !place && deliveryWanted()) markDoor('records');

    // Co-op pings (also updates each ping's `s.map` screen coordinate for `pingsOnScreen()`).
    const active = activeMapPings(S, yaw, REF_W, this.middleX, this.middleZ);
    for (const p of active) {
      // (his spot is where he is, in another place)
      if (place && p.by.away) continue;
      const mx = (p.x - this.middleX) * S;
      const mz = (p.z - this.middleZ) * S;
      const dx = (mx * cos - mz * sin) * toPanel;
      const dy = (mx * sin + mz * cos) * toPanel;
      const dist = Math.hypot(dx, dy);
      if (dist >= half - 1.5 * toPanel) continue;
      const px = half + dx;
      const py = half + dy;
      const coreR = (p.kind === 'foe' ? 6 : 3.5) * toPanel;
      const r = Math.min(coreR, half - dist);
      const canShadow = dist + r + 3 <= half;
      if (p.kind === 'foe') {
        this.placeMark(used++, px, py, r, 2 * toPanel, 'transparent', p.colour, p.alpha, canShadow);
      } else {
        this.placeMark(used++, px, py, r, 0, p.colour, 'transparent', p.alpha, canShadow);
      }
      if (p.ripple !== null) {
        const avail = half - dist;
        if (avail > 2 * toPanel) {
          const rawRr = (4 + 12 * p.ripple) * toPanel;
          const fade = rawRr <= avail ? 1 : Math.max(0, 1 - (rawRr - avail) / (4 * toPanel));
          if (fade > 0.02) {
            this.placeMark(
              used++, px, py, Math.min(rawRr, avail), 1.5 * toPanel, 'transparent', p.colour,
              p.alpha * (1 - p.ripple) * fade, false,
            );
          }
        }
      }
    }

    for (let i = used; i < this.markUsed; i++) this.markPool[i].panel.show(false);
    this.markUsed = used;
  }

  /** Puts away the house marks and the pings (a house's rooms show neither). */
  private hideMarks(): void {
    for (let i = 0; i < this.markUsed; i++) this.markPool[i].panel.show(false);
    this.markUsed = 0;
  }

  /** How large an arrow's cell is drawn at `S` px a metre (px of the round's 200). */
  private arrowAcross(inRun: boolean, S: number): number {
    const cell = inRun ? ARROW_CELL / VILLAGE_ARROW : ARROW_CELL;
    const long = cell * ARROW_LONG * VILLAGE_ARROW / ARROW_CELL;
    const grow = Math.max(1, ARROW_GROUND * S / long);
    this.arrowGrow = Math.min(ARROW_PAINT_MOST, Math.ceil(grow * 2) / 2);
    return cell * grow;
  }

  private syncPlayers(
    inRun: boolean, place: PlaceMap | null, S: number, yaw: number, toPanel: number, half: number, cos: number, sin: number,
  ): void {
    let used = 0;
    const size = quantHalf(this.arrowAcross(inRun, S) * toPanel);
    const maxR = Math.max(0, half - size * 0.35);
    const maxR2 = maxR * maxR;

    for (let i = G.players.length - 1; i >= 0; i--) {
      const p = G.players[i];
      if (p.away || p.out === 'banked' || p.out === 'watching') continue;
      const mx = (p.pos.x - this.middleX) * S;
      const mz = (p.pos.z - this.middleZ) * S;
      const dx = (mx * cos - mz * sin) * toPanel;
      const dy = (mx * sin + mz * cos) * toPanel;
      if (dx * dx + dy * dy > maxR2) continue;

      const x = quantQuarter(half + dx - size * 0.5);
      const y = quantQuarter(half + dy - size * 0.5);
      const angle = yaw - p.facing + Math.PI;
      const bin = ((Math.round(angle * (ARROW_BINS / (Math.PI * 2))) % ARROW_BINS) + ARROW_BINS) % ARROW_BINS;
      // (a partner on another floor of the place is there, but dimmer)
      const color = p.local ? '#6dffb0' : !p.alive ? '#56627a' : place && onOtherFloor(place, p.obj.position) ? '#3f6d99' : '#6ab8ff';

      const idx = used++;
      const existing = this.playerPool[idx];
      if (!existing) {
        const panel = new Panel(this.playerLayer, {
          position: 'absolute', width: size, height: size, inset: [y, 'auto', 'auto', x],
        });
        this.playerPool.push({
          panel, x, y, size, bin, color, boundBin: -1, boundColor: '', slotX: -1, slotY: -1, side: 0, painted: 0,
        });
        continue;
      }
      existing.panel.show(true);
      existing.bin = bin;
      existing.color = color;
      if (existing.x !== x || existing.y !== y || existing.size !== size) {
        const resized = existing.size !== size;
        existing.x = x;
        existing.y = y;
        existing.size = size;
        existing.panel.style(resized
          ? { width: size, height: size, inset: [y, 'auto', 'auto', x] }
          : { inset: [y, 'auto', 'auto', x] });
      }
    }
    for (let i = used; i < this.playerUsed; i++) this.playerPool[i].panel.show(false);
    this.playerUsed = used;
  }

  /** Resolves arrow sprite UVs after `keepAtlas()` so repacks or scale restarts never leave stale coordinates. */
  private bindArrows(ratio: number): void {
    if (!this.visible || this.playerUsed === 0) return;
    const paintScale = Math.min(ARROW_PAINT_FINEST, ratio * uiScales.hud * this.arrowGrow);
    const sheet = ensureArrowSheet(paintScale);
    if (!sheet || !sheet.slot) {
      for (let i = 0; i < this.playerUsed; i++) {
        const slot = this.playerPool[i];
        if (slot.boundBin !== -1) {
          slot.boundBin = -1;
          slot.slotX = -1;
          slot.slotY = -1;
          slot.panel.look({ picture: undefined });
        }
      }
      return;
    }
    const atSlot = sheet.slot;
    const side = atlasSide();
    const painted = sheet.painted;
    const cellPx = ARROW_CELL * painted;
    for (let i = 0; i < this.playerUsed; i++) {
      const slot = this.playerPool[i];
      if (
        slot.boundBin === slot.bin && slot.boundColor === slot.color
        && slot.slotX === atSlot.x && slot.slotY === atSlot.y
        && slot.side === side && slot.painted === painted
      ) continue;
      const col = slot.bin & (ARROW_COLS - 1);
      const row = slot.bin >> 3;
      const u0 = (atSlot.x + col * cellPx) / side;
      const v0 = (atSlot.y + row * cellPx) / side;
      const u1 = (atSlot.x + (col + 1) * cellPx) / side;
      const v1 = (atSlot.y + (row + 1) * cellPx) / side;
      slot.boundBin = slot.bin;
      slot.boundColor = slot.color;
      slot.slotX = atSlot.x;
      slot.slotY = atSlot.y;
      slot.side = side;
      slot.painted = painted;
      slot.panel.look({ picture: { uv: [u0, v0, u1, v1], tint: slot.color } });
    }
  }
}
