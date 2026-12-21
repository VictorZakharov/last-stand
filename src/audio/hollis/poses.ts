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
export type Take = [number, number, string];
const takes: Record<HollisLine, Take> = {
  again: [0.9, 0.65, '0x 15E 30f 38o 50e 60a 73e 82u 91A 104u 116s 128x'],
  black: [0.55, 0.62, '0x 15a 28O 39m 50e 67s 80e 99x 140e 159O 183u 198f 212e 222f 234i 248e 253f 258m 268A 282i 301x'],
  brilliant: [1, 0.85, '0m 24E 48i 65s 79x 98m 113I 130e 146s 158x 173s 182a 194s 206e 221x 231u 241o 251m 270U 291u 304f 320x'],
  castle: [0.85, 0.25, '0m 15i 32a 49i 60s 78O 96u 108s 114u 129o 150s 165x 179E 195i 208x'],
  challengeHand: [0.52, 0.39, '0x 13o 25u 37a 43u 54o 75A 98s 121x 175f 190I 198s 212a 232s 253x 294s 305e 312f 322e 338s 351O 375u 398m 409i 421s 433e 449i 466e 478f 492a 505s 518e 529s 537e 550u 567A 591s 616x 664s 678E 701x 759i 773s 785i 792m 803i 810s 820a 830i 837m 844u 849i 860u 880A 894u 914x'],
  challenges: [0.57, 0.34, '0s 12e 31m 42A 54s 63e 75e 81m 90s 96e 103m 116e 127m 138o 147f 158o 172e 182f 197i 205m 218a 232s 241e 249s 262i 285s 298O 316s 342x 363u 373a 385u 399i 416e 430u 440i 455m 465e 479i 491e 499m 510o 534a 544u 555o 567e 577u 587O 599s 609e 625m 640o 662x 696a 710i 721u 734a 750s 766U 803x 862u 874I 887u 898a 909s 922a 937i 946s 956a 973o 998m 1020e 1041a 1056i 1070i 1076f 1087u 1103e 1110m 1121e 1136A 1150i 1161e 1179x'],
  check: [0.6, 0.18, '0s 17E 30x 38s 49x'],
  checked: [1, -0.35, '0x 15O 36u 43m 52a 64i 72x 86I 110i 127s 145x 173a 183i 191u 199a 210f 219o 233a 245e 250m 261A 274u 285s 298i 307m 322x'],
  chess: [0.83, 0.74, '0m 14e 28s 41e 50m 55u 65a 76m 85a 92i 109A 130s 148s 158e 173s 187e 198s 205o 211f 216m 224i 231u 242a 255s 273x 321i 338m 351o 366s 373i 382m 393A 404s 414e 433e 442s 448m 460o 481i 495x 509E 522x 540e 558x 568s 578e 591s 598e 610O 622s 634i 645s 653e 661m 672s 686e 699i 714u 729u 740o 752s 762i 770m 785s 795I 811m 837x 872s 887a 900u 910i 920s 933i 944u 954i 963s 969u 980E 995e 1009s 1017u 1030a 1040s 1050U 1076x'],
  accept: [0.55, 0.63, '0x 11a 39o 62E 96x 136A 153f 161a 168m 177O 187i 193a 202m 218I 244s 257x'],
  decline: [0.83, 0.24, '0O 47x 68o 98O 122a 143s 162E 204x 241I 256u 264a 275u 288s 299i 312a 321u 329i 338s 351E 389s 409x'],
  goodbye: [0.62, 0.76, '0x 24A 51u 64f 71o 79e 96E 119m 142x 195A 219u 245x 256u 268e 281u 294a 301s 311I 333x'],
  draw: [0.48, 0.42, '0x 9e 20s 32O 58o 81x 129s 142u 165u 184s 201a 211m 224e 242O 259u 273x 286i 304s 335x'],
  full: [0.39, -0.17, '0x 19u 32u 47o 57u 64a 75a 83i 88m 103I 127s 154x 190s 201e 217s 234I 246s 264x 275i 292s 310o 330u 336m 348e 360u 369e 380u 397i 414i 428s 449x 488a 505i 519e 529m 537s 547A 559u 570s 578f 585e 591m 599i 606s 610f 621e 634i 642s 660E 685e 710x 759a 770s 783e 793i 806a 816m 823f 830o 838e 857A 870s 880u 890a 903s 911x'],
  fullHand: [1, 0.72, '0x 14E 27f 42i 58s 78O 102u 126s 147x 154u 168e 183s 190m 198a 208m 225E 243s 264x 290a 300i 308m 319o 329m 340i 349s 360e 372m 383A 393s 400e 410a 420i 432a 442i 451a 461u 473e 484e 491m 500e 504f 513e 520f 530E 544s 550m 559e 569s 578e 595u 611a 620i 628e 636m 653O 671s 686x'],
  arrive1: [0.46, 0.55, '0x 14A 24f 31u 48a 60O 72m 80i 101i 112m 124A 145i 164x'],
  arrive2: [0.46, 0.55, '0x 13s 24A 38u 47E 57m 64u 80a 97E 114i 131E 149u 171e 190E 210s 228x'],
  arrive3: [0.46, 0.55, '0x 12a 24u 32A 47i 58e 68E 85m 91m 99i 109f 117O 131e 143E 154s 164s 172A 190m 198e 215x'],
  hold1: [0.62, 0.53, '0x 9f 22A 32u 43E 60e 68x'],
  hold2: [0.72, 0.5, '0x 12E 19x 30A 43a 55s 67x'],
  hunt: [0.58, 0.47, '0x 11a 24i 36A 49s 55m 68e 83s 97e 105m 117i 122f 133i 149s 157i 172e 180m 196E 209i 226s 247x 291i 311i 316f 329e 345i 352s 358m 371A 388s 401u 414s 430E 448s 468x 521u 540s 554i 572O 590s 600a 610u 622e 640x 681u 690a 700m 715U 740s 757e 768s 775m 785a 798i 808u 814m 822a 834O 844u 856a 865m 876e 893i 914x'],
  leave1: [0.62, 0.53, '0x 15O 33u 44o 55E 70e 93x'],
  leave2: [0.72, 0.5, '0x 9a 25i 44E 60s 76A 90i 99m 108x'],
  leave3: [0.7, 0.63, '0x 14E 28i 46O 62m 73a 86i 98f 110E 130x'],
  lost: [0.85, 0.55, '0s 19e 35m 47E 58i 72s 93x 134u 149e 167m 183E 199i 217m 226a 237i 246f 263E 282s 297x'],
  mate: [0.75, 0.52, '0x 10s 20e 31m 36m 45E 57i 67s 80x'],
  none: [0.68, 0.48, '0m 14A 28i 39e 47s 61A 83e 102s 120x 159a 179s 195a 204i 213m 222e 230s 246I 260f 273o 287s 295f 309A 325i 339e 354u 365i 388o 402s 416s 429i 446s 460i 480s 490e 514a 527f 540e 555A 568i 579e 590s 601i 613x 628e 639A 651x 681e 703x 728s 736I 746s 752u 762e 777f 787s 803E 820s 841x 864e 884a 896i 910s 923a 929s 937u 947u 953i 963e 978i 989e 995u 1008E 1020s 1032x'],
  promote: [0.55, 0.58, '0x 10e 32O 53u 64u 79o 95f 106o 126e 143i 158e 171m 190O 212s 228x'],
  queen: [1, -0.48, '0m 12a 21i 33s 43u 60I 83i 108s 125x 160e 178s 190i 202u 213a 227s 240u 253i 272s 286o 301u 322E 342s 360x'],
  quest: [0.72, 0.33, '0s 11e 21u 35i 57s 80o 98s 112e 133s 141m 155E 169i 184s 192i 198f 206o 214m 226a 237u 251O 269s 280s 303a 330e 351x 395a 406s 417o 430s 438u 454A 472s 490x 526e 545a 579x 597s 607e 619e 634s 647O 659u 674u 689s 700a 710m 721a 732i 750A 770s 798x 829m 842i 855s 866e 873m 889A 911s 929a 948e 960s 972e 985i 1000s 1019u 1030O 1048s 1064x'],
  questDone: [0.58, 0.86, '0x 12e 33i 43e 58e 84s 98e 108m 119i 134u 156a 174s 185i 190f 196s 207i 220m 231e 241i 253i 263u 277e 294i 303s 312e 323i 335e 341f 349u 363O 381e 394a 412o 430u 451x 487a 499s 514o 531e 547s 555e 561m 575U 584s 588m 597i 606s 617i 636e 645f 652s 661o 673e 684s 696A 719e 740x 786s 799i 808s 821A 842i 863i 877s 899x'],
  questHand: [0.99, 0.7, '0x 17O 35s 55E 73s 95x 118e 136x 164O 183u 211u 230s 252x 298e 312i 329e 336m 352U 369s 376m 393i 409s 429x 445a 456i 467e 481o 497s 511e 517f 526A 539u 552i 564e 570f 576u 588o 605e 618a 638o 654x 676e 691E 708x 749a 760s 772i 785a 796i 811i 831f 845i 854s 886I 907e 926s 935e 954e 960s 975e 988i 1002s 1013x'],
  ready: [0.77, 0.49, '0s 16a 36s 53I 67s 79i 94e 102m 110s 115m 123i 137a 148m 163o 186s 202A 219i 238s 255x 285a 306u 315s 327u 345s 361O 378s 388e 396m 404a 416m 425i 431f 440o 452a 459i 468o 484u 494s 503e 511s 522e 530m 542e 557A 570i 589e 606x 621E 634x 664e 683x 702m 720I 743s 765e 779i 792i 803s 823x 844a 852i 869a 878s 887e 899m 908s 925I 943m 966x'],
  resign: [0.8, 0.47, '0u 12i 26m 34u 46s 54e 61m 69u 81m 92A 104s 115e 139e 157s 172a 186u 199I 219x'],
  rumour: [-0.76, -0.25, '0x 12s 23e 42o 58u 70s 88A 108e 120m 131e 143s 153e 162s 175e 183s 198i 215s 241O 260m 270i 284a 296i 303e 318e 335i 344s 357o 378e 398x 450a 466s 479O 492s 502o 518i 526u 537a 552s 570x 611s 628I 640u 648i 660s 674A 685m 699s 720x 746s 756u 768s 783O 806u 822x 891s 907a 919s 935A 956i 973a 985e 1003s 1011e 1024f 1037e 1051i 1061s 1072e 1087m 1102O 1121s 1143x 1180f 1193e 1200m 1210i 1227s 1242A 1252i 1266s 1275i 1286s 1299e 1313m 1326o 1344x'],
  self: [0.8, 0.63, '0x 13O 37u 51x 61e 77A 95x 122e 145x 159f 172O 186i 202u 214i 233e 246s 255a 269o 284x 331a 354i 366u 374o 385s 394a 406A 415f 425i 435s 446e 463x 517s 532i 540s 556O 580a 599m 608e 616i 632u 640e 652s 660e 675A 694s 705u 714i 725e 732m 744O 754u 765e 776u 788I 812x 870a 880s 896o 906m 917s 926m 937E 951s 958i 966s 985x 1005O 1015m 1027i 1043e 1053m 1064u 1078s 1094a 1110s 1124x 1139E 1157x 1191e 1202u 1219E 1241x 1262e 1274u 1284I 1304s 1322i 1333m 1348O 1364u 1379e 1395x'],
  stones: [0.61, 0.58, '0x 8a 21i 32u 45s 57u 74a 84m 91s 102e 121s 132A 145s 158o 176u 186o 192m 202a 218s 235I 252f 270o 286A 305s 328x 375u 387o 405e 426O 443u 460I 481s 493u 505e 521e 543m 557o 574u 593x 623a 634i 645e 664U 680s 698a 713i 725s 732a 745e 751u 766O 781s 790e 799m 810o 839x 851i 860s 872e 891x'],
  take: [0.68, 0.6, '0x 16a 26i 38I 49m 57s 69a 82u 95a 109f 117o 126m 134a 145i 155e 169E 181s 195e 213x'],
  trade: [0.45, 0.19, '0x 15e 23f 37E 50i 62s 78E 99i 118s 130x 145a 155i 161s 171i 189s 202x'],
  village: [-0.63, -0.24, '0u 9e 17s 21e 32O 48u 57u 71o 89s 96f 113E 135s 155x 191u 199i 212i 221m 237i 250s 263i 273u 282s 299E 310s 330o 345u 362s 384x 430u 443i 466e 487s 493e 509e 524m 533s 548i 559u 572e 594s 620x 634s 645o 658e 675s 688E 704s 720u 741i 748m 758e 773a 790o 805a 820s 841x 895m 905a 916i 923m 933A 946s 954m 962a 974e 986e 1003i 1018s 1044x 1084a 1098e 1114e 1127s 1131e 1145u 1159s 1170o 1179m 1184a 1202u 1211e 1224O 1245m 1260x'],
  white: [0.73, 0.45, '0u 15A 27i 34s 41m 53u 69f 78s 84f 96E 117s 139x 186e 196s 216I 224u 234a 242u 251f 257m 266i 284I 300i 319s 334x'],
};

/** Read one take when it starts. The clock can jump or pause without accumulating drift. */
export function performanceOf(line: HollisLine): (seconds: number, energy: number) => SpeechPose {
  return timedPose(takes[line]);
}

export function timedPose([brow, smile, score]: Take): (seconds: number, energy: number) => SpeechPose {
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
    // Two adjacent silences can be only a few hundredths apart. Leave room for the blend.
    const pad = Math.min(2, (b.time - a.time) / 3);
    const start = Math.max(a.time + (a.shape === rest ? pad : 0), b.time - 12);
    const end = b.time - (b.shape === rest ? pad : 0);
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
