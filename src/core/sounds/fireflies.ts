// A brass catch, then fluttering wings and tiny glints of glass. Keep the two
// flocks on separate breath cycles so the swarm drifts across the room.
import { blowAt, glide, guard, iron, swellAt, thump, voice } from '../audio';

function open() {
  const v = voice(0, .27);
  iron(v, .01, 3, 1050, 4300, .059, .17);
  thump(v, .028, 1350, 310, .045, .1);
  const hinge = glide(v, 'bandpass', 6, [[0, 680], [.32, 1250], [.68, 880]]);
  v.loop(hinge);
  hinge.connect(swellAt(v, .02, .23, .105, .95));

  for (const side of [-1, 1]) {
    const wing = glide(v, 'bandpass', 3.5, [[0, 390], [.74, 760], [1.8, 1680], [3.4, 950]]);
    v.lfo(.41 + .085 * side, 305, wing.frequency);
    const air = v.lane(0, side * .55);
    air.gain.setValueAtTime(0, v.t);
    air.gain.linearRampToValueAtTime(.085, v.t + 1.32 + side * .21);
    air.gain.linearRampToValueAtTime(.046, v.t + 3.2);
    const pulse = v.c.createGain();
    v.lfo(27 + 4 * side, .24, pulse.gain);
    v.lfo(.83 + side * .17, .42, pulse.gain);
    v.loop(wing);
    wing.connect(pulse).connect(air);

    // Reuse a resonator for successive flashes. The carrier is breath, with
    // a different colour and a different pause between each pair of flashes.
    const glint = glide(v, 'bandpass', 48, [[0, 2200]]);
    v.loop(glint);
    const glimmer = v.lane(.0001, side * .76);
    glint.connect(glimmer);
    for (let t = v.t + .58 + side * .12; t < v.t + 12; t += .34 + Math.random() * .57) {
      glint.frequency.setValueAtTime(1450 + Math.random() * 2100, t);
      glimmer.gain.setValueAtTime(.0001, t);
      glimmer.gain.linearRampToValueAtTime(.14 + Math.random() * .145, t + .024);
      glimmer.gain.exponentialRampToValueAtTime(.0001, t + .34);
    }
  }
  v.start();
  return () => v.end(.28);
}

function gather() {
  const v = voice(.02, .18);
  // Narrow the stereo field as the last wave funnels into the glass.
  for (const side of [-1, 1]) {
    const wisp = glide(v, 'bandpass', 3, [[0, 880], [1.22, 2260], [2.9, 410]]);
    const pan = v.c.createStereoPanner();
    pan.pan.setValueAtTime(.88 * side, v.t);
    pan.pan.linearRampToValueAtTime(0, v.t + 2.75);
    v.loop(wisp);
    wisp.connect(pan).connect(swellAt(v, .04, 1.68 + .27 * side, .093, 1.5));
  }
  const lid = glide(v, 'bandpass', 5, [[0, 1130], [2.82, 1130], [3.48, 465]]);
  v.loop(lid);
  const slide = v.lane(0, 0);
  slide.gain.setValueAtTime(0, v.t + 2.68);
  slide.gain.linearRampToValueAtTime(.081, v.t + 3.21);
  slide.gain.linearRampToValueAtTime(0, v.t + 3.51);
  lid.connect(slide);
  thump(v, 3.44, 1200, 240, .058, .14);
  iron(v, 3.47, 3, 880, 3100, .067, .18);
  v.osc('sine', 1386, blowAt(v, 3.48, .009, .32));
  v.start();
  v.stopAt(v.t + 3.9);
  return () => v.end(.07);
}

export const fireflies = { open: guard(open), gather: guard(gather) };
