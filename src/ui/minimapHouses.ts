// House marks share one atlas slot. Their centres follow the turning map and their roofs stay upright.
import { HOUSES, ROOM_IDS } from '../data/houses';
import { COTTAGES } from '../data/village';
import { Panel } from './kit/panel';
import { REF_W } from './minimapBackdrop';
import { HOUSE_MARK, paintHouseMark } from './villageMinimap';

const CELL = HOUSE_MARK + 2;
const ART = CELL * 2;

function paintHouse(c: CanvasRenderingContext2D): void {
  c.save();
  c.translate(ART / 2, ART / 2);
  paintHouseMark(c, HOUSE_MARK * 2);
  c.restore();
}

export class MinimapHouses {
  private readonly layer: Panel;
  private readonly marks: { x: number; z: number; panel: Panel }[] = [];

  constructor(map: Panel) {
    this.layer = new Panel(map, { position: 'absolute', inset: 0 });
    for (const id of ROOM_IDS) {
      const room = HOUSES[id];
      if (room.within || room.cottage === undefined) continue;
      const { x, z } = COTTAGES[room.cottage];
      const panel = new Panel(this.layer, { position: 'absolute' });
      panel.picture('minimap-house', ART, ART, paintHouse, true);
      this.marks.push({ x, z, panel });
    }
  }

  place(village: boolean, inner: number, x: number, z: number, scale: number, cos: number, sin: number): void {
    this.layer.show(village);
    if (!village) return;
    const width = CELL * inner / REF_W;
    const start = (inner - width) / 2;
    for (const mark of this.marks) {
      const dx = (mark.x - x) * scale;
      const dz = (mark.z - z) * scale;
      const left = start + dx * cos - dz * sin;
      const top = start + dx * sin + dz * cos;
      const shown = left > -width && left < inner && top > -width && top < inner;
      mark.panel.show(shown);
      if (shown) mark.panel.style({ inset: [top, 'auto', 'auto', left], width, height: width });
    }
  }
}
