// A rewritten caption stays silent until its new take is ready. Reordering the questions keeps their takes.
export function lineName(speaker: string, caption: string): string {
  let key = 0;
  for (let i = 0; i < caption.length; i++) key = (Math.imul(key, 31) + caption.charCodeAt(i)) >>> 0;
  return `${speaker}-${key.toString(36)}`;
}
