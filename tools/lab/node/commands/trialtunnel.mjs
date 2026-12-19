// `npm run lab -- trialtunnel`: its command line (help, options) and its work on a side (node/commands/AGENTS.md).
import { asText, picturePairs, problemsIn, textWithMoments, tunesFrom } from '../commandKit.mjs';
import { COMMON_OPTIONS, SETUP_OPTIONS } from '../optionKit.mjs';

/** `lab trialtunnel`, as the command line reads it and each side runs it (node/commands/AGENTS.md). */
export default {
  summary: 'the dark round the Trials\' tunnel while he\'s in it: at six stands along it, the camera turned 16 ways '
    + 'round in each view (from above zoomed out, over the shoulder with the boom out pitched lowest and highest, '
    + 'through the eyes), and at every eye outside the passage (in its rock, under its floor, over its roof) the frame '
    + 'drawn with him and the tunnel hidden must be dark and the frame as played must show him; the boom in the '
    + 'chamber before the mouth left long; from above, the chamber seen from the stands that open onto it (the '
    + 'steps, the mouth) and from no other, the cut walls capped and the chamber\'s lights out where it\'s unseen; the '
    + 'portal checked by walking to each pillar and up the centre (`--portal` for those walks alone, `--eyes` the eyes alone); the '
    + 'chamber\'s fog from above at the steps (the floor out of the mouth seen, the waterfall and the side walls '
    + 'unseen and black: "would ruin the surprise"; the tunnel\'s walls near him drawn, none black), and whole '
    + 'on every frame of a switch of views up and back with '
    + 'the room cut, and off settled over his shoulder; the dark never falling over his shoulder or through the '
    + 'eyes as he walks in at the mouth, frame by frame; the views Kenneth pictured pictured; '
    + '`--canary room|chamber|caps|lights|fog|glide|third|glow|shroud|walls` plants a fault each rule must catch',
  help: 'the dark round the Trials\' tunnel, every view, turn, pitch and zoom',
  options: {
    portal: { kind: 'switch', help: 'only walk to the two rune pillars and through the opening' },
    canary: {
      kind: 'choice',
      usage: 'room|chamber|caps|lights|fog|glide|third|glow|shroud|walls',
      choices: ['room', 'chamber', 'caps', 'lights', 'fog', 'glide', 'third', 'glow', 'shroud', 'walls'],
      help: 'plant a fault: the room shown round the tunnel, the chamber hidden where it\'s opened onto, the caps '
        + 'hidden, the chamber\'s lights left lit, the room\'s fog taken away, the fog eased with a switch of '
        + 'views, the fog held over his shoulder, the chamber\'s lights lit through the fog, the dark round the '
        + 'tunnel let fall over his shoulder (the walks in alone), the fog\'s old lines through the tunnel\'s rock; '
        + 'its rule must catch it',
    },
    eyes: {
      kind: 'switch',
      help: 'the eyes along the tunnel and the boom alone, the first eye to break each rule pictured (the portal\'s '
        + 'walks and the fog, most of the run, left out)',
    },
    fog: {
      kind: 'switch',
      help: 'the chamber\'s fog alone, from above and through the switches of views (the eyes along the tunnel, '
        + 'most of its 9 minutes, left out)',
    },
    tune: SETUP_OPTIONS.tune,
    ...COMMON_OPTIONS,
  },
  each(side, options) {
    return side.command('trialTunnel', {
      canary: options.canary ?? null,
      portal: Boolean(options.portal),
      fogOnly: Boolean(options.fog),
      eyesOnly: Boolean(options.eyes),
      tune: options.tune === undefined ? undefined : tunesFrom(options.tune),
    });
  },
  finish(results, options, session) {
    return textWithMoments(results, session.outFor('trialtunnel'), session.browser);
  },
  textOf: asText,
  problemsOf: problemsIn,
  pictures: picturePairs,
};
