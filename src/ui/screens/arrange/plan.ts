// Draw the engine's ground-floor view in metres. In landscape the door is on the right.
// Pointer picking uses the inverse of the same transform, including on a scaled touch screen.
import { furnishing, furnitureIds, STEP_TURN, type FurnitureId, type Layout, type Placement } from '../../../data/furniture';
import { floor, position } from '../../../game/furniture';
import { shownBox } from '../../kit/press';
import { roomFrame } from '../../roomMinimap';
import { roomShotsShown } from '../../roomShot';

const mid = (floor.z0 + floor.z1) / 2;
const sideways = () => matchMedia('(max-aspect-ratio: 6/5)').matches ? 0 : -Math.PI / 2;
function transform(width: number, height: number) {
  const wide = sideways() !== 0;
  const scale = Math.min((wide ? height : width) / 9.9, (wide ? width : height) / 15.7);
  return new DOMMatrix().translate(width / 2, height / 2).rotate(sideways() * 180 / Math.PI)
    .scale(scale).translate(0, -mid);
}

export function metres(canvas: HTMLElement, e: PointerEvent) {
  const r = shownBox(canvas);
  const { x, y } = transform(r.width, r.height).inverse().transformPoint({ x: e.clientX - r.left, y: e.clientY - r.top });
  return { x, z: y };
}

export function hit(layout: Layout, x: number, z: number): FurnitureId | undefined {
  return furnitureIds.find(id => {
    const p = position(layout, id), f = furnishing(id), a = STEP_TURN * p.turn;
    const dx = x - p.x, dz = z - p.z;
    return !p.stored && Math.abs(dx * Math.cos(a) - dz * Math.sin(a)) <= f.w / 2 + 0.08
      && Math.abs(dz * Math.cos(a) + dx * Math.sin(a)) <= f.d / 2 + 0.08;
  });
}

export function drawPlan(c: CanvasRenderingContext2D, w: number, h: number, layout: Layout, selected: FurnitureId,
  ghost: Placement | null, blocked: boolean, snap: boolean): void {
  if (!w || !h) return;
  c.save();
  const t = transform(w, h);
  c.transform(t.a, t.b, t.c, t.d, t.e, t.f);
  const frame = roomFrame('home', 200), size = 200 / frame.scale;
  const photo = roomShotsShown().ground;
  c.save();
  c.beginPath();
  c.rect(-4.86, -3.86, 9.72, 15.52);
  c.clip();
  c.fillStyle = '#392a20';
  c.fillRect(-5, -4, 10, 16);
  if (photo) c.drawImage(photo, frame.x - size / 2, frame.z - size / 2, size, size);
  c.restore();
  c.lineWidth = 0.04;
  c.strokeStyle = '#ba955d';
  c.strokeRect(-4.86, -3.86, 9.72, 15.52);
  if (snap) {
    c.strokeStyle = 'rgba(244,220,173,.19)';
    c.lineWidth = 0.012;
    c.beginPath();
    for (let x = -4.5; x <= 4.5; x += 0.5) { c.moveTo(x, floor.z0); c.lineTo(x, floor.z1); }
    for (let z = -3.5; z <= 11; z += 0.5) { c.moveTo(floor.x0, z); c.lineTo(floor.x1, z); }
    c.stroke();
  }

  function outline(id: FurnitureId, p: Placement, preview: boolean): void {
    if (p.stored) return;
    const f = furnishing(id), chosen = id === selected;
    c.save();
    c.translate(p.x, p.z);
    c.rotate(-p.turn * STEP_TURN);
    c.beginPath();
    if (id === 'round' || f.stool) c.arc(0, 0, f.w / 2, 0, Math.PI * 2);
    else c.rect(-f.w / 2, -f.d / 2, f.w, f.d);
    c.lineWidth = chosen ? 0.065 : 0.028;
    c.strokeStyle = preview ? (blocked ? '#ff695b' : '#73ffc4') : chosen ? '#ffdc79' : '#ebc383';
    if (preview) {
      // Clip the floor image to the original tabletop and carry it with the ghost, including any curios.
      const from = position(layout, id);
      if (!from.stored && photo && !f.rug) {
        c.save();
        c.clip();
        c.globalAlpha = 0.78;
        c.rotate(from.turn * STEP_TURN);
        c.translate(-from.x, -from.z);
        c.drawImage(photo, frame.x - size / 2, frame.z - size / 2, size, size);
        c.restore();
      }
      c.fillStyle = blocked ? 'rgba(222,46,30,.52)' : 'rgba(35,200,152,.4)';
      c.fill();
    } else if (!chosen) c.setLineDash([0.1, 0.06]);
    c.stroke();
    if (chosen && !f.rug && !f.stool) {
      if (id === 'round') c.rotate(-Math.PI / 2);
      if (id === 'reading' || id === 'writing' || id === 'drawers') c.rotate(Math.PI / 2);
      const edge = (id === 'war' || id === 'chest' ? f.d : f.w) / 2;
      c.beginPath();
      c.moveTo(-0.16, edge + 0.1);
      c.lineTo(0, edge + 0.3);
      c.lineTo(0.16, edge + 0.1);
      c.fillStyle = c.strokeStyle;
      c.fill();
    }
    c.restore();
  }
  for (const id of furnitureIds) if (id !== selected) outline(id, position(layout, id), false);
  outline(selected, position(layout, selected), false);
  if (ghost) outline(selected, ghost, true);
  c.restore();
}
