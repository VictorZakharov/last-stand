/** Sample a motion at the requested game rate. Filming stays at 30 fps. */
export function sampleRate(names: readonly string[]) {
  const rates = names.filter(name => /hz$/i.test(name));
  if (!rates.length) return 30;
  if (rates.length !== 1 || !/^(24|30|60)hz$/.test(rates[0]))
    throw Error('Choose one sample rate (24hz, 30hz or 60hz)');
  return Number(rates[0].slice(0, -2));
}

/** First frame of each fifth of a second, including the lead-in before time zero. */
export function bearingFrame(frame: number, hz: number) {
  return Math.floor(frame * 5 / hz) !== Math.floor((frame - 1) * 5 / hz);
}
