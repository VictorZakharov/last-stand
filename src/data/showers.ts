// Use the host's village clock, including when a guest arrives mid-shower.
// The sky closes before the rain sets in, then breaks a little after it stops.
const smooth = (n: number) => {
  const k = Math.min(1, Math.max(0, n));
  return k * k * (3 - 2 * k);
};

export function showers(hour: number): { cloud: number; rain: number } {
  const part = Math.floor(hour / 2);
  const centre = [42, 75, 35, 53, 86, 28, 69, 48, 77, 92, 47, 62][part % 12];
  const away = Math.abs((hour % 2) * 60 - centre);
  const strength = [0.53, 0.82, 0, 0.93, 0.58, 0, 0.76, 0.47, 1, 0, 0.84, 0.59][part % 12];
  return { cloud: smooth((18 - away) / 12) * Math.sqrt(strength), rain: smooth((10 - away) / 6) * strength };
}
