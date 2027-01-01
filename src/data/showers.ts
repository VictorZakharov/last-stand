// Use the host's village clock, including when a guest arrives mid-shower.
// The sky closes before the rain sets in, then breaks a little after it stops.
const smooth = (n: number) => {
  const k = Math.min(1, Math.max(0, n));
  return k * k * (3 - 2 * k);
};

export function showers(hour: number) {
  const part = Math.floor(hour / 2);
  const centre = [42, 75, 35, 53, 86, 28, 69, 48, 77, 92, 47, 62][part % 12];
  const minutes = (hour % 2) * 60 - centre, away = Math.abs(minutes);
  const strength = [0.53, 0.82, 0, 0.93, 0.58, 0, 0.76, 0.47, 1, 0, 0.84, 0.59][part % 12];
  const rain = smooth((10 - away) / 6) * strength;
  // The sun can break through while the stones are still wet. Guests see the same drying street on arrival.
  const wet = minutes < 0 ? rain : strength * smooth((21 - minutes) / 15);
  // Integral of the two six-minute ramps and eight-minute peak, normalised to one full storm.
  // The barrel drains slowly after the shower. The paving loses its shallower pools first.
  const ramp = Math.max(0, Math.min(1, (10 - away) / 6));
  const edge = 6 * ramp ** 3 * (1 - 0.5 * ramp);
  const volume = away < 4 ? 7 + minutes : minutes < 0 ? edge : 14 - edge;
  const drained = Math.min(55, 120 - centre);
  const fill = strength * volume / 14 * smooth((drained - minutes) / (drained - 10));
  return { cloud: smooth((18 - away) / 12) * Math.sqrt(strength), rain, wet, fill };
}
