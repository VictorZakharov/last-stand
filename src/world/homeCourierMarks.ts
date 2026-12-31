// Metres in the delivery's parent frame. +Z is forward, +X to the left.
export interface CourierMark {
  x: number;
  y: number;
  z: number;
  yaw: number;
  speed?: number;
}

function beside(point: CourierMark, left: number, ahead: number, turn: number): CourierMark {
  const { x, y, z, yaw } = point;
  const c = Math.cos(yaw), s = Math.sin(yaw);
  return { x: x + left * c + ahead * s, y, z: z + ahead * c - left * s, yaw: yaw + turn, speed: 0 };
}

/** Right hand on the lead, then beside the saddle pin, then square on to the tray. */
export function courierMark(donkey: CourierMark, stop: 'lead' | 'tether' | 'lift'): CourierMark {
  if (stop === 'lead') return { ...beside(donkey, 0.655, 1.29, 0), speed: donkey.speed ?? 0 };
  if (stop === 'tether') return beside(donkey, 0.79, 0.52, -Math.PI / 2);
  return beside(donkey, 0.95, -0.065, -Math.PI / 2);
}

/** Room for his knees behind the case as it comes down to the floor. */
export function courierDropMark(drop: CourierMark): CourierMark {
  return beside(drop, 0, -0.54, 0);
}
