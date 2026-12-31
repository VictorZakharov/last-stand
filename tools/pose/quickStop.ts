// The actual game supplies the motion. Flag the old backward throw or a skating sole
// even if both look steady in a single frame. A partial take need not reach idle.
export function checkStop(lean: number[], slide: number, read: string[]) {
  const least = Math.min(...lean);
  if (least < -2) read.push(`FAILED: trunk went ${(-least).toFixed(1)} degrees back`);
  if (slide > 0.015) read.push(`FAILED: planted sole moved ${(slide * 1000).toFixed()} mm`);
}
