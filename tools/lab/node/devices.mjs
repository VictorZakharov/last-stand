// The devices players have reported a slow game on, played back on this machine (`perf --device`). No browser can slow
// its GPU (DevTools slows the CPU alone) and the shared PC's GPU must not be clocked down, so a device's GPU is played
// by this one drawing more pixels: the device's screen at `gpu` times its pixels makes this GPU's work a frame what
// the device's is at its own. A phone's or a laptop's integrated GPU is held up by its pixels (fill and bandwidth),
// so its time a frame grows with them; what doesn't grow with them (the shadow maps, the vertices) is played at the
// device's own cost, cheaper than its, which the factor makes up for on the scene it was set on. Each factor is set
// so the GPU's time read here is what the device's own reports read, on the owner's RTX 4070 Ti: another GPU needs
// its own. Every device here is held up by its GPU (its reports: the page's work a third or less of the frame),
// so its frame is the GPU's; the CPU is left at full speed, as a slowed one feeds the GPU late and its timer
// counts the wait (the phone's GPU read 24 ms with the CPU 1.5 times slower).
//
// What this can't show: a GPU that draws by tiles (a phone's, Apple's) moves each pass's targets between its memory
// and its tiles as the pass begins and ends, and this one doesn't (`passes --targets` counts those bytes instead).

/**
 * Each device: what it is, its screen as its reports give it (css px and pixel ratio), how many times this GPU's
 * work it does a frame (`gpu`), the page's work a frame its reports read (`pageWork`), the quality its Auto settles
 * on, and the reports its factors were set on. One with `drawn` is drawn here at that many times its pixels alone, its
 * window grown unless keeping a phone layout, and the GPU's time read is multiplied by the rest of its factor
 * (`readTimes`): at the whole of it a 4K window passes the largest canvas a GPU has, and at another ratio the engine
 * draws it otherwise (the scene has 4 samples a pixel from a ratio of 2 up, `samplesOn` in src/core/renderer.ts).
 */
export const DEVICES = {
  phone: {
    what: 'the owner\'s phone (Galaxy S25 Edge, Adreno 830), the installed app, cool',
    screen: { width: 832, height: 384, ratio: 3.75 },
    gpu: 6,
    // Multiplying the phone's DPR by sqrt(6) or sqrt(23) also enlarges the pause menu's
    // glyphs past the 8192px atlas. Keep the phone layout and factor the remaining GPU time.
    drawn: 2.56, keepLayout: true,
    pageWork: '6 to 11 ms',
    quality: 'medium',
    setOn: 'trace 9JA7-BSSS (main 0e56078, Medium, forest lobby: 65 to 83 fps on its 120 Hz screen, 12 to 15 ms) and '
      + 'Z8GY-RHSN (0699bc6, Low: 76 to 85 fps)',
  },
  'phone-hot': {
    what: 'the same phone after minutes of play, its GPU slowed down as it heats up',
    screen: { width: 832, height: 384, ratio: 3.75 },
    gpu: 23,
    drawn: 2.56, keepLayout: true,
    pageWork: '6 to 11 ms',
    quality: 'low',
    setOn: 'trace 6QSC-9SV5 (799853e, forest lobby: 74 to 84 fps on Medium, then 24 to 26 on Low from its 15th s '
      + 'on, a cheaper level slower: the phone, not the game; 17 read 34 fps)',
  },
  laptop: {
    what: 'a tester\'s laptop (AMD Radeon integrated graphics 0x15E7, Ryzen 5000) at 1440x900 and 200%',
    screen: { width: 1440, height: 731, ratio: 2 },
    gpu: 25,
    pageWork: '8 to 16 ms',
    quality: 'low',
    setOn: 'traces YR6T-PFQH and QCG4-V0ZJ (be4ba92, 57787c6, Low, forest lobby: the GPU 35 and 47 ms a frame)',
  },
  mac: {
    what: 'a player\'s Mac (Apple\'s GPU, 8 CPU cores, 16 GB) in a 4K window: 5120x2636 pixels',
    screen: { width: 2560, height: 1318, ratio: 2 },
    gpu: 17,
    drawn: 1.44,
    pageWork: '4 to 5 ms',
    quality: 'verylow',
    setOn: 'trace 1TME-VCJ0 (c4e8e0b, Very low, hero selection in the hall: the GPU 27.4 ms a frame, 33 to 35 fps),'
      + ' against main at aa6588f there (`passes --village --heroes --device mac`)',
  },
};

/** How many times the GPU's time read here a device's frame takes: 1 where all its work is drawn here. */
export const readTimes = (device) => (device.drawn ? device.gpu / device.drawn : 1);

/** what a dev build logs as the labels' atlas fills (src/ui/overlay/atlas.ts) */
const ATLAS_FULL = 'overlay: the label atlas is full';

/**
 * The page's `errors` a device's own screen would raise, and those only the pixels it's drawn at here do. Labels are
 * painted at the screen's ratio: a phone's at 3.75 played at 9.19 paints each at six times its pixels, and the
 * largest atlas there is fills with the pause menu's pages, which take a sixth of it on the phone. A device drawn at
 * its own ratio (a larger window), or none, has them all.
 */
export function errorsOfItsOwn(errors, device) {
  if (!device || screenPlaying(device).ratio === device.screen.ratio) return { own: errors, ofPixels: [] };
  const ofPixels = errors.filter((error) => error.includes(ATLAS_FULL));
  return { own: errors.filter((error) => !ofPixels.includes(error)), ofPixels };
}

/** The screen a device's GPU is played on here: its own, at `gpu` times its pixels (`drawn` times, its ratio kept). */
export function screenPlaying(device) {
  const { width, height, ratio } = device.screen;
  if (device.drawn && !device.keepLayout) {
    const grown = Math.sqrt(device.drawn);
    return { width: Math.round(width * grown), height: Math.round(height * grown), ratio };
  }
  return { width, height, ratio: Number((ratio * Math.sqrt(device.drawn ?? device.gpu)).toFixed(2)) };
}
