// `lab ui`'s `villageMapSwap` state, his arms' part (`uiMapSwap.ts` reads what he held): how much of the map's sheet
// his own arms are drawn over, frame by frame, as it comes into his hands and as it goes. From play, of the mage and
// the ranger: "ensure no slop like this, just for few frames but annoying": for some nine frames of the unfolding
// both forearms lay across the frame's foot over the sheet's lower third, his elbows risen in before his chest, where
// held still only his thumbs and the heels of his hands lie on it. Read off three frames drawn in plain colours at
// one moment: as it is, with his body hidden, and with the sheet hidden too. His pixels are what hiding him changes,
// the sheet's what hiding it then changes, and those that are both are his arms over the sheet.
import { G } from '../../../src/state';
import { setVillageMap } from '../../../src/ui/villageMap';
import { LitMaterial, Mesh, Node, shapes } from './sceneApi.ts';
import type { Lab, Pictured } from './lab';
import { meshesOf } from './looks';
import { handPixels, plainFrame } from './uiSkinDark';
import { picturedAt, SWING_FRAMES } from './uiMapSwap';

/** the canary's problem, and what it plants */
export const MAP_ARMS_CANARY = {
  name: 'his arms over the sheet',
  what: 'a slab of him hung across the foot of the sheet for eight frames of the unfolding',
};

/** frames for the map to come out or go away in his hands whole (as `uiMapSwap.ts`'s) */
const ARMS_FRAMES = SWING_FRAMES + 80;
/** the name the sheet's node goes by in his model (`buildSheet` in `ui/villageMapLeaves.ts`) */
const SHEET_NODE = 'village map leaves';
/** the most his arms may be drawn over the sheet on any frame, past what they are once the hold stands (a share of
 *  the frame's pixels): his thumbs and the heels of his hands lie on it, a fighter's wrapped ones over 3.4% of the
 *  frame and the others' over 1.2%, and 0.5 to 1.6% more as they bring the packet up; his forearms never (the
 *  mage's across its foot were 4.6% more) */
const OVER_MORE = 0.02;
/** the frames pictured as the map comes: his hands bringing the sheet up and drawing it apart, every third */
const PICTURED = [18, 21, 24, 27, 30, 33, 36, 39].map((frame) => SWING_FRAMES + frame);
/** the canary's slab, a part of his model for its frames: how far ahead of his eyes (the sheet is at 0.3 or more) and
 *  under his line of sight, its size (m), and the frames of the map's coming it's shown in. (Each elbow's own place
 *  drawn in before his chest, `mapHold.elbow`, was tried as the plant: the fighter's arms are within half a percent
 *  of their reach as he holds it, his elbows have nowhere else to be, and his read went unchanged) */
const SLAB = { ahead: 0.24, down: 0.07, wide: 0.3, tall: 0.05, thick: 0.01, from: SWING_FRAMES + 26, frames: 8 };

/** his arms in one frame: his pixels drawn over the sheet, a share of the frame */
export interface ArmsSeen {
  frame: number;
  over: number;
}

/** The sheet's nodes in his model, shown now. */
function sheetsShown(): Node[] {
  const sheets: Node[] = [];
  G.player.model.root.traverseVisible((node) => {
    if (node.name === SHEET_NODE) sheets.push(node);
  });
  return sheets;
}

/** What hangs from his wrists but his hands. */
function heldThings(): Node[] {
  const { joints, hands } = G.player.model;
  if (!joints || !hands) return [];
  const own: Node[] = [hands.L.vis, hands.R.vis];
  return [...joints.handL.children, ...joints.handR.children].filter((thing) => !own.includes(thing));
}

/** His body's meshes that are shown: his model's, but the sheets' and what he held. */
function bodyMeshes(sheets: Node[]): Mesh[] {
  const others = [...sheets, ...heldThings()].flatMap((other) => meshesOf(other));
  return meshesOf(G.player.model.root).filter((mesh) => !others.includes(mesh));
}

/** His arms in the frame drawn now; none of them over the sheet where no sheet is shown. */
function armsNow(lab: Lab, frame: number): ArmsSeen {
  const sheets = sheetsShown();
  if (!sheets.length) return { frame, over: 0 };
  const body = bodyMeshes(sheets);
  const whole = plainFrame(lab);
  for (const mesh of body) mesh.visible = false;
  const bodiless = plainFrame(lab);
  for (const sheet of sheets) sheet.visible = false;
  const bare = plainFrame(lab);
  for (const sheet of sheets) sheet.visible = true;
  for (const mesh of body) mesh.visible = true;
  const his = handPixels(whole, bodiless);
  const sheet = handPixels(bodiless, bare);
  let over = 0;
  his.forEach((pixel, at) => {
    if (pixel && sheet[at]) over += 1;
  });
  return { frame, over: over / his.length };
}

/** what a read plants: called with each frame's number before the frame is read */
type Plant = (frame: number) => void;

/** His arms read each frame as the map is stepped toward `open`. */
async function armsRead(lab: Lab, open: boolean, plant?: Plant): Promise<ArmsSeen[]> {
  setVillageMap(open);
  const read: ArmsSeen[] = [];
  for (let frame = 1; frame <= ARMS_FRAMES; frame++) {
    await lab.step(1);
    plant?.(frame);
    read.push(armsNow(lab, frame));
  }
  return read;
}

/** his arms read both ways, and what of the frame they're over the sheet in once the hold stands */
export interface ArmsRead {
  coming: ArmsSeen[];
  going: ArmsSeen[];
  stands: number;
}

/** His arms read as the map comes (with `plant`, if any) and as it goes, the map put away first. */
export async function mapArmsRead(lab: Lab, plant?: Plant): Promise<ArmsRead> {
  setVillageMap(false);
  await lab.step(ARMS_FRAMES);
  const coming = await armsRead(lab, true, plant);
  const going = await armsRead(lab, false);
  return { coming, going, stands: coming[coming.length - 1].over };
}

/** The frame of `read` his arms are over the sheet the most in. */
function mostOf(read: ArmsSeen[]): ArmsSeen {
  return read.reduce((most, seen) => (seen.over > most.over ? seen : most), read[0]);
}

/** A share of the frame in percent, to a tenth. */
const percent = (share: number): string => `${(share * 100).toFixed(1)}%`;

/** A series in words: each frame's share in tenths of a percent of the frame. */
const inWords = (read: ArmsSeen[]): string => read.map((seen) => Math.round(seen.over * 1000)).join(' ');

/** The read's lines. */
export function mapArmsLines(read: ArmsRead): string[] {
  const coming = mostOf(read.coming);
  const going = mostOf(read.going);
  return [
    `  his arms over the sheet: ${percent(read.stands)} of the frame once the hold stands; ${percent(coming.over)} `
      + `at the most as the map comes (frame ${coming.frame}), ${percent(going.over)} as it goes (frame `
      + `${going.frame}) (${percent(OVER_MORE)} more than once it stands at the most)`,
    `    frame by frame as it comes (tenths of a percent): ${inWords(read.coming)}`,
    `    and as it goes: ${inWords(read.going)}`,
  ];
}

/** The read's problems. */
export function mapArmsProblems(read: ArmsRead): string[] {
  const problems: string[] = [];
  const ways = [[mostOf(read.coming), 'comes'], [mostOf(read.going), 'goes']] as const;
  for (const [most, word] of ways) {
    if (most.over <= read.stands + OVER_MORE) continue;
    problems.push(`${MAP_ARMS_CANARY.name}: his arms were drawn over the sheet in ${percent(most.over)} of the `
      + `frame at frame ${most.frame} as the map ${word}, ${percent(read.stands)} once the hold stands `
      + `(${percent(OVER_MORE)} more at the most)`);
  }
  return problems;
}

/** His arms read as the map comes and goes, its problems led by the state's name. */
export async function mapArmsCheck(lab: Lab): Promise<{ lines: string[]; problems: string[] }> {
  const read = await mapArmsRead(lab);
  const problems = mapArmsProblems(read).map((problem) => `villageMapSwap: ${problem}`);
  return { lines: mapArmsLines(read), problems };
}

/** The canary's slab, a mesh of his model stood in the sheet's own space (the eyes' view: x right, y up, looking down
 *  -z) and drawn on the sheet's own layer, hidden till it's `stoodWith` a sheet. In the world's layer, before the
 *  game's camera, the fighter's read never saw it: his arms and the sheet are drawn after the world by a camera of
 *  their own. */
function slabMade(): Node {
  const holder = new Node();
  holder.name = 'lab canary slab';
  holder.visible = false;
  const slab = new Mesh(shapes.box(SLAB.wide, SLAB.tall, SLAB.thick), new LitMaterial({ color: 0xb08060 }));
  slab.position.set(0, -SLAB.down, -SLAB.ahead);
  holder.add(slab);
  G.player.model.root.add(holder);
  return holder;
}

/** The slab shown where `sheet` stands now, on its layer. */
function stoodWith(holder: Node, sheet: Node): void {
  holder.position.copy(sheet.position);
  holder.quaternion.copy(sheet.quaternion);
  holder.scale.copy(sheet.scale);
  const layers = meshesOf(sheet)[0].layers.mask;
  for (const mesh of meshesOf(holder)) mesh.layers.mask = layers;
  holder.visible = true;
}

/** His arms read again with the slab hung across the sheet for its frames (the canary), then taken down. */
export async function mapArmsPlanted(lab: Lab): Promise<string[]> {
  const holder = slabMade();
  const shownAt: Plant = (frame) => {
    const sheet = sheetsShown()[0];
    const shown = frame >= SLAB.from && frame < SLAB.from + SLAB.frames;
    if (shown && sheet) stoodWith(holder, sheet);
    else holder.visible = false;
  };
  try {
    return mapArmsProblems(await mapArmsRead(lab, shownAt));
  } finally {
    holder.removeFromParent();
  }
}

/** His arms pictured as the map comes into his hands, the map put away first. */
export async function mapArmsPictures(lab: Lab): Promise<Pictured[]> {
  setVillageMap(false);
  await lab.step(ARMS_FRAMES);
  setVillageMap(true);
  const coming = await picturedAt(lab, PICTURED, 'his arms as the map comes');
  await lab.step(ARMS_FRAMES);
  return coming;
}
