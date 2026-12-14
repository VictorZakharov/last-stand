import type { HollisLine } from '../hollis';
import { clamp, lerp, smooth } from '../../util';

/** Jaw drop, lip rounding, lift at the corners and brow raise. The latter two can go negative. */
export interface SpeechPose { open: number; round: number; smile: number; brow: number }
export const rest: SpeechPose = { open: 0, round: 0, smile: 0, brow: 0 };

// Targets in hundredths of a second on the shipped takes. Capitals mark stressed syllables.
// m seals the lips (also b/p), f touches the teeth (also v), s narrows the gap, x rests.
// The other letters stand for the visible vowels, e.g. "move" goes m -> u -> f.
const shapes = {
  x: rest, m: rest,
  f: { open: 0.14, round: 0, smile: 0.25, brow: 0 },
  s: { open: 0.22, round: 0, smile: 0.42, brow: 0 },
  i: { open: 0.39, round: 0, smile: 0.75, brow: 0 },
  e: { open: 0.65, round: 0, smile: 0.32, brow: 0 },
  a: { open: 1, round: 0, smile: 0, brow: 0 },
  o: { open: 0.79, round: 0.69, smile: 0, brow: 0 },
  u: { open: 0.43, round: 1, smile: 0, brow: 0 },
};

// His delivery on each line. First two numbers are the brow and smile at each accent.
const takes: Record<HollisLine, [number, number, string]> = {
  again: [0.9, 0.65, '0x 15E 30f 38o 50e 60a 73e 82u 91A 104u 116s 128x'],
  black: [0.55, 0.62, '0x 15a 28O 39m 50e 67s 80e 99x 140e 159O 183u 198f 212e 222f 234i 248e 253f 258m 268A 282i 301x'],
  brilliant: [1, 0.85, '0m 24E 48i 65s 79x 98m 113I 130e 146s 158x 173s 182a 194s 206e 221x 231u 241o 251m 270U 291u 304f 320x'],
  castle: [0.85, 0.25, '0m 15i 32a 49i 60s 78O 96u 108s 114u 129o 150s 165x 179E 195i 208x'],
  challengeHand: [0.62, 0.45, '0x 12u 28f 47E 70s 84e 91m 101A 116s 128o 140m 149e 161a 174i 189e 210x 250I 267s 285u 299s 313a 330i 342s 355a 368i 384e 395s 412O 434u 450x 471e 487a 502s 519e 526f 540i 557i 579o 599u 611a 624m 633e 643s 655E 671m 680o 696e 709E 729s 741i 760x'],
  challenges: [0.45, 0.29, '0u 15I 27e 34s 45a 62i 74s 85a 101e 109u 119o 130s 141E 151m 160o 173i 187u 202o 214m 222s 236e 256x 300s 312e 327a 336m 346s 358i 366m 381I 408x 450a 468i 480a 487f 495e 503m 512A 528s 541o 552m 563e 578a 591i 605e 621f 628o 641U 666x'],
  check: [0.6, 0.18, '0s 17E 30x 38s 49x'],
  checked: [1, -0.35, '0x 15O 36u 43m 52a 64i 72x 86I 110i 127s 145x 173a 183i 191u 199a 210f 219o 233a 245e 250m 261A 274u 285s 298i 307m 322x'],
  chess: [0.9, 0.58, '0m 9a 17i 33A 51s 68e 80s 90i 101s 114e 128i 136m 144i 155a 167i 175e 184A 195m 204s 220e 244x 292s 302a 310u 316i 323m 337E 351i 364x'],
  draw: [0.48, 0.42, '0x 9e 20s 32O 58o 81x 129s 142u 165u 184s 201a 211m 224e 242O 259u 273x 286i 304s 335x'],
  full: [0.78, 0.56, '0x 9E 20f 34i 53s 80o 102u 116s 129A 145i 162s 185x 237u 251o 256m 265e 278a 293i 301e 323i 333s 350f 360u 373i 383s 397A 415s 440x'],
  fullHand: [0.95, 0.7, '0x 8e 19f 34i 52s 79O 97u 106i 116s 126e 140A 156i 171s 186x 214s 226e 234i 246e 253m 264A 281s 296o 304m 314e 328a 339i 350e 375x'],
  hunt: [0.4, -0.12, '0x 10U 23m 35a 46i 53u 70O 89e 109x 130m 150O 178o 195x 210f 227A 243i 258e 274x 291f 312E 329s 348x 369m 381o 395s 413O 432u 448s 461x 477e 489s 506E 526e 541x 562e 582f 595o 615i 632O 658s 683x'],
  lost: [0.85, 0.55, '0s 19e 35m 47E 58i 72s 93x 134u 149e 167m 183E 199i 217m 226a 237i 246f 263E 282s 297x'],
  mate: [0.75, 0.52, '0x 10s 20e 31m 36m 45E 57i 67s 80x'],
  none: [0.57, 0.2, '0m 15A 28i 38e 46s 57A 73e 88s 101x 144s 151I 160s 171u 181e 193f 205s 220E 241s 257x 279e 294a 303m 312e 330a 338f 349u 361e 377f 390o 403U 423u 437x'],
  promote: [0.55, 0.58, '0x 10e 32O 53u 64u 79o 95f 106o 126e 143i 158e 171m 190O 212s 228x'],
  queen: [1, -0.48, '0m 12a 21i 33s 43u 60I 83i 108s 125x 160e 178s 190i 202u 213a 227s 240u 253i 272s 286o 301u 322E 342s 360x'],
  quest: [-0.4, -0.14, '0x 8a 15f 30O 43s 56x 71e 88s 103m 116E 128i 138s 151i 166s 182x 196s 211a 220m 226u 235e 243m 250a 259u 268e 275f 282I 297i 307s 320e 331i 341s 354a 366u 377s 388i 398s 424x 442m 454I 468s 478e 491m 502A 516s 536x 554e 565m 576a 587i 596s 604e 614i 630s 645i 657s 669U 685o 698s 717x'],
  questDone: [0.6, 0.3, '0x 12e 24s 35e 52i 62s 74E 92s 111i 125u 139o 154o 165m 173s 187e 211x 251s 265U 273m 283e 291s 300e 311m 319o 335s 344m 355I 369s 376f 387o 406e 415f 426i 444i 463o 490x 519f 531o 546E 554f 568e 589x'],
  questHand: [0.9, 0.62, '0x 20O 44s 55s 73E 99s 119x 161e 172s 185e 202i 215s 230i 243s 255u 275O 303s 320x 350a 365s 372f 380o 389u 402E 420i 441x 476s 489e 503i 514s 521i 528u 536o 545o 556m 564s 578e 604x 630e 660E 670f 689i 705i 722o 737m 751u 770f 783s 791f 801A 816s 829e 854x'],
  ready: [0.69, 0.32, '0s 13E 22i 31e 41m 52e 63A 78i 92e 119x 158s 167I 176s 192i 200f 212e 225s 238a 255i 267s 276u 290u 300i 321x 343A 356s 376e 387a 401e 416s 439O 461s 479a 489i 503s 518x 542a 554s 568i 580e 592x 609O 632s 650A 671i 694s 710x'],
  resign: [0.8, 0.47, '0u 12i 26m 34u 46s 54e 61m 69u 81m 92A 104s 115e 139e 157s 172a 186u 199I 219x'],
  rumour: [-0.72, -0.17, '0s 22I 41s 55o 72u 83s 99e 119x 172e 190O 206u 216s 231A 251e 267s 289s 295m 301i 314e 320f 328e 342s 359I 380s 394x 408O 430m 440i 455a 472i 486e 501e 513i 527s 541O 566x 644e 652m 668E 683s 696e 712s 721u 733e 756e 772i 784s 803A 816s 828i 841s 858E 888x'],
  self: [0.54, 0.42, '0x 12a 21i 32E 42m 49a 55m 64e 72f 84a 100i 120O 138u 149e 161s 170e 184a 196f 207i 218s 239u 246i 258e 269m 280o 295u 309m 326E 345s 362x 382f 397O 413i 423u 433i 447e 461s 473e 490o 504x 558a 571s 586i 601a 610f 621e 632m 648E 663s 680x'],
  stones: [0.65, 0.27, '0u 19I 41s 52i 62s 72i 80m 93e 106i 121s 139A 155i 173s 195u 209s 226A 246s 254i 266s 274f 284u 296i 315x'],
  take: [0.68, 0.6, '0x 16a 26i 38I 49m 57s 69a 82u 95a 109f 117o 126m 134a 145i 155e 169E 181s 195e 213x'],
  trade: [0.45, 0.19, '0x 15e 23f 37E 50i 62s 78E 99i 118s 130x 145a 155i 161s 171i 189s 202x'],
  village: [0.5, 0.18, '0u 16O 34e 48a 71o 91u 110x 141s 154m 177O 199s 218x 242s 255a 266m 281e 301x 320e 343O 358e 373s 386a 398i 408s 419u 434s 451x 502m 513O 525s 532e 536f 543i 555s 573o 597u 607s 618u 628e 640s 651a 659m 668i 680E 692s 702m 709i 717f 726o 737e 748u 758e 766u 779O 805s 827x'],
  white: [0.73, 0.45, '0u 15A 27i 34s 41m 53u 69f 78s 84f 96E 117s 139x 186e 196s 216I 224u 234a 242u 251f 257m 266i 284I 300i 319s 334x'],
};

/** Read one take when it starts. The clock can jump or pause without accumulating drift. */
export function performanceOf(line: HollisLine): (seconds: number, energy: number) => SpeechPose {
  const [brow, smile, score] = takes[line];
  const accents: number[] = [];
  const keys = score.split(' ').map(token => {
    const time = Number(token.slice(0, -1)), letter = token.slice(-1);
    if (letter !== letter.toLowerCase()) accents.push(time);
    const shape = shapes[letter.toLowerCase() as keyof typeof shapes];
    return { time, shape };
  });
  let i = 0;
  return (seconds, energy) => {
    const t = seconds * 100;
    if (t < 0 || t >= keys[keys.length - 1].time) return rest;
    while (i && t < keys[i].time) i--;
    while (t >= keys[i + 1].time) i++;
    const a = keys[i], b = keys[i + 1];
    // Hold the lip seal through a plosive. Approach the next syllable over at most 120 ms.
    const start = Math.max(a.time + (a.shape === rest ? 2 : 0), b.time - 12);
    const end = b.time - (b.shape === rest ? 2 : 0);
    const blend = smooth(clamp((t - start) / (end - start), 0, 1));
    // A brow anticipates a word and settles more slowly than the lips, even on a soft consonant.
    let lift = 0;
    for (const beat of accents) {
      const d = t - beat;
      lift = Math.max(lift, smooth(Math.max(0, 1 - Math.abs(d) / (d < 0 ? 21 : 43))));
    }
    lift *= smooth(Math.min(1, t / 9, (keys[keys.length - 1].time - t) / 14));
    const mix = (part: 'open' | 'round' | 'smile') => lerp(a.shape[part], b.shape[part], blend);
    const voiced = smooth(Math.min(1, energy * 6));
    return {
      open: mix('open') * voiced * Math.min(1, 0.64 + energy * 0.54),
      round: mix('round') * voiced,
      smile: clamp(mix('smile') * voiced + smile * lift, -1, 1),
      brow: brow * lift,
    };
  };
}

// A small set of real renders for the card. Match the continuous pose without a new GPU draw per frame.
export const portraitPoses: SpeechPose[] = [
  rest, shapes.s, { ...shapes.e, open: 0.54 }, { ...shapes.a, smile: 0.38, brow: 0.67 },
  shapes.u, { ...shapes.i, smile: 1, brow: 0.54 }, { ...shapes.o, brow: 0.7 },
  { ...shapes.e, smile: -0.35, brow: -0.55 },
];

export function portraitIndex(p: SpeechPose): number {
  if (p.open < 0.08) return 0;
  let best = Infinity, index = 0;
  for (let i = 1; i < portraitPoses.length; i++) {
    const q = portraitPoses[i];
    const distance = 3 * (p.open - q.open) ** 2 + (p.round - q.round) ** 2
      + 0.3 * (p.smile - q.smile) ** 2 + 0.15 * (p.brow - q.brow) ** 2;
    if (distance < best) { best = distance; index = i; }
  }
  return index;
}
