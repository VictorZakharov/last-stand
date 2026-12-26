// One piece of cloth against the legs, so the embroidered apron follows the skirt even over bent knees.
import { DoubleSide, Vec3 } from '../../engine/api/index.ts';
import { canvasOf, ctx2d, pbrMaterialMaps, toTexture, wool } from '../../core/textures';
import type { createKit } from '../../core/materials';
import { Skirt, SkirtLimbs } from './armor';
import { part, type Joints } from './rig';

function embroidery() {
  const canvas = canvasOf(1024, 384), c = ctx2d(canvas);
  c.fillStyle = '#226355';
  c.fillRect(0, 0, 1024, 384);
  const stripe = (y: number, h: number, color: string) => {
    c.fillStyle = color;
    c.fillRect(0, y, 1024, h);
  };
  stripe(344, 40, '#153f39');
  for (const y of [340, 350, 374]) stripe(y, 3, '#d0a052');
  // The narrow apron gathers under the sash and has turned, round corners and a folded double hem.
  c.save();
  c.beginPath();
  c.moveTo(338, 0);
  c.lineTo(686, 0);
  c.lineTo(658, 278);
  c.quadraticCurveTo(655, 304, 628, 306);
  c.quadraticCurveTo(512, 321, 396, 306);
  c.quadraticCurveTo(369, 304, 366, 278);
  c.closePath();
  c.lineWidth = 12;
  c.strokeStyle = '#10282199';
  c.stroke();
  c.clip();
  stripe(0, 320, '#edcd91');
  c.lineWidth = 13;
  c.strokeStyle = '#aa6536';
  c.stroke();
  c.lineWidth = 5;
  c.strokeStyle = '#ffe0a7';
  c.stroke();
  for (const y of [238, 244, 289, 295]) stripe(y, 3, '#a74e31');
  c.translate(512, 266);
  // A meandering stem with leaves and little madder-red flowers.
  for (let i = -3; i <= 3; i++) {
    c.save();
    c.translate(i * 38, 0);
    c.strokeStyle = '#42634b';
    c.lineWidth = 2.6;
    c.beginPath();
    c.moveTo(-20, 9);
    c.quadraticCurveTo(0, -1, 20, 9);
    c.stroke();
    for (const s of [-1, 1]) {
      c.fillStyle = '#42634b';
      c.beginPath();
      c.ellipse(11 * s, 1, 8, 3.3, -s * 0.85, 0, 2 * Math.PI);
      c.fill();
    }
    c.translate(0, -6);
    for (let n = 0; n < 5; n++) {
      c.rotate(2 * Math.PI / 5);
      c.fillStyle = '#ac3e25';
      c.beginPath(); c.ellipse(0, 5, 3.1, 4, 0, 0, 2 * Math.PI); c.fill();
    }
    c.fillStyle = '#ffbe46';
    c.fillRect(-3, -3, 6, 6);
    c.restore();
  }
  c.restore();
  const shade = c.createLinearGradient(0, 0, 0, 384);
  shade.addColorStop(0, '#3015069e');
  shade.addColorStop(0.27, '#30150600');
  shade.addColorStop(1, '#30150633');
  c.fillStyle = shade;
  c.fillRect(0, 0, 1024, 384);
  c.globalCompositeOperation = 'multiply';
  c.globalAlpha = 0.65;
  for (let i = 0; i < 3; i++) c.drawImage(wool().albedo, 342 * i, 0, 342, 384);
  return toTexture(canvas, true);
}

export function gardenDress(j: Joints, kit: ReturnType<typeof createKit>) {
  const rows = 12;
  const skirt = new Skirt({ r0: 0.174, r1: 0.322, depth: 0.83, len: 0.69, radial: 48, rows,
    folds: 12, foldAmp: 0.092, flare: 0.15, push: 0.56, hem: a => 0.025 * (1 - Math.cos(a)) });
  const uv = skirt.geo.attributes.uv;
  for (let i = 0; i < uv.count; i++) {
    uv.setXY(i, (i % skirt.cols) / (skirt.cols - 1) + 0.5, 1 - Math.floor(i / skirt.cols) / rows);
  }
  const mat = kit.std({ ...pbrMaterialMaps(wool(), [3, 1], 0.55), map: embroidery(), side: DoubleSide, roughness: 0.94 });
  const mesh = part(skirt.geo, mat, j.hips, 0, 0.086);
  mesh.name = 'garden dress';
  const legs = new SkirtLimbs(), floor = new Vec3();
  for (const side of ['L', 'R'] as const) {
    const thigh = j[`thigh${side}`], knee = j[`knee${side}`], ankle = j[`ankle${side}`];
    legs.add([thigh, new Vec3()], [knee, new Vec3()], 0.12, 0.096);
    legs.add([knee, new Vec3()], [ankle, new Vec3()], 0.096, 0.066);
  }
  const drape = (dt: number, t: number, speed: number) => {
    legs.place(mesh);
    const l = -j.thighL.rotation.x, r = -j.thighR.rotation.x;
    skirt.update(l, r, Math.min(1, speed), t, dt, legs.list, undefined, Math.min(1, Math.max(0, Math.min(l, r) - 0.45)));
    // Gather the hem at boot level when she squats, including on the river boards.
    if (Math.min(l, r) > 0.45) {
      j.root.getWorldPosition(floor);
      floor.y += 0.016;
      skirt.keepAbove(mesh.worldToLocal(floor).y);
    }
  };
  return Object.assign(drape, { mesh });
}
