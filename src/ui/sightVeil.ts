// Limited Vision's black past its radius (data/challenges.ts `sight`; from play, "the rest is completely dark, dont see
// anything at all" and "I still see the foes around me coming to me, remove them, they only become visible after they
// enter raduis"). The village's fog round him (core/sight.ts `seeWithin`) leaves what's past it dim and grey, the foes
// in it plain to see, and the engine draws that fog: so the frame past his circle is laid over in black here, among
// the world's labels (ui/overlay/layer.ts), over the foes' bars and the numbers, under a partner's pings and marker.
// A hole the size of his circle as the view shows it, soft at its edge, and black quads round it to the screen's
// sides: no picture painted again as he walks, only where they're placed.
import { G } from '../state';
import { Label, type LabelParts, type LabelQuad } from './overlay/layer';
import { onLayout, project } from './floaters';
import { uiScales } from './scale';
import { seenWithin } from '../core/sight';
import { groundHeight } from '../world/ground';

/** where it's drawn among the labels: over the bars, the tags and the numbers, under a ping and a downed partner's
 *  marker (`ORDER`) */
const VEIL_ORDER = 3.2;
/** the hole's picture (px of its art), the share of its radius that fades in from clear to black, and how tall the
 *  circle is taken as standing (m): its top's outline as much as its ground's, so a foe at its far edge isn't
 *  cut off at the waist */
const HOLE = { art: 128, soft: 0.2, tall: 2 };
/** the points round the circle projected to find its outline on the screen */
const ROUND = 24;

let hole: Label | null = null;
let ink: Label | null = null;
let veil: Label | null = null;
const quads: LabelQuad[] = [];
const parts: LabelParts = { w: 0, h: 0, anchor: { x: 0, y: 0 }, quads };

function made(): Label {
  if (veil) return veil;
  hole = new Label(0);
  hole.sizedBy = 'hud';
  hole.show({
    w: HOLE.art, h: HOLE.art,
    paint(c) {
      const r = HOLE.art / 2;
      const fade = c.createRadialGradient(r, r, r * (1 - HOLE.soft), r, r, r);
      fade.addColorStop(0, 'rgba(0,0,0,0)');
      fade.addColorStop(0.5, 'rgba(0,0,0,0.55)');
      fade.addColorStop(1, '#000');
      c.fillStyle = fade;
      c.fillRect(0, 0, HOLE.art, HOLE.art);
    },
  });
  ink = new Label(0);
  ink.sizedBy = 'hud';
  ink.show({ w: 8, h: 8, paint(c) { c.fillStyle = '#000'; c.fillRect(0, 0, 8, 8); } });
  veil = new Label(VEIL_ORDER);
  veil.sizedBy = 'hud';
  return veil;
}

/** A quad of `from` at (x, y), `w` by `h` px of the art, read inset from its picture's edge (`inset` px of it): its
 *  neighbours in the atlas never bleed in. */
function quad(from: Label, x: number, y: number, w: number, h: number, inset: number, size: number): LabelQuad {
  return { source: from, x, y, w, h, sx: inset, sy: inset, sw: size - 2 * inset, sh: size - 2 * inset };
}

/** Where the veil lies this frame: over all but his circle under Limited Vision in a run, nowhere else. */
function place(): void {
  const within = G.mode === 'run' ? seenWithin() : null;
  const hero = G.player;
  if (within === null || !hero) {
    if (veil) veil.shown = false;
    return;
  }
  const v = made();
  const k = uiScales.hud;
  const W = window.innerWidth / k, H = window.innerHeight / k;
  // (his circle's outline on the screen, at its ground and at its top, in px of the art)
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  const ground = groundHeight(hero.pos.x, hero.pos.z);
  for (let i = 0; i < ROUND; i++) {
    const turn = (i / ROUND) * Math.PI * 2;
    const x = hero.pos.x + Math.cos(turn) * within, z = hero.pos.z + Math.sin(turn) * within;
    for (const y of [ground, ground + HOLE.tall]) {
      const p = project(x, y, z);
      if (p.behind) continue;
      x0 = Math.min(x0, p.x / k);
      x1 = Math.max(x1, p.x / k);
      y0 = Math.min(y0, p.y / k);
      y1 = Math.max(y1, p.y / k);
    }
  }
  quads.length = 0;
  const art = HOLE.art;
  if (!(x1 > x0 && y1 > y0)) {
    // (none of it in front of the view: all of it black)
    quads.push(quad(ink!, 0, 0, W, H, 2, 8));
  } else {
    // (the black round the hole a px over its edge, so no seam shows between them)
    quads.push(quad(ink!, 0, 0, W, y0 + 1, 2, 8));
    quads.push(quad(ink!, 0, y1 - 1, W, H - y1 + 1, 2, 8));
    quads.push(quad(ink!, 0, y0, x0 + 1, y1 - y0, 2, 8));
    quads.push(quad(ink!, x1 - 1, y0, W - x1 + 1, y1 - y0, 2, 8));
    quads.push(quad(hole!, x0, y0, x1 - x0, y1 - y0, 1, art));
  }
  parts.w = W;
  parts.h = H;
  v.showParts(parts);
  v.x = 0;
  v.y = 0;
  v.alpha = 1;
  v.shown = true;
}

onLayout(place);
