// tools/lab herolooks: each class's looks and the hair colours (data/heroLooks.ts) as the game builds them. Each look is
// made by the workers (`readyLook`, game/looks.ts) and a hero built in it, as the hall builds one when it's picked: his
// head must come whole from the workers (nothing sculpted on the page), its face, hair and beard where the look has
// them, and drawn in the game's frame he must compile no program. Each is pictured in the studio, his head close and
// his figure. Each hair colour must show on the hair's cards, the brows and the beard alike (pictured with the cards
// hidden, the face's own paint compared between two colours above the mouth and below it), and nowhere else; a look
// picked must be kept in the profile and come back as the slot's look. `--canary` plants a hair colour that leaves the
// face's paint alone, the cards' colour unchanged and a look not kept: each must be caught.
import { Box3, LitMaterial, Material, Mesh, Node, PerspectiveCamera, Vec3, World } from './sceneApi.ts';
import { boxOf, type Lab, type Pictured, type Report, type Tile } from './lab';
import { ITEM_GLOW } from '../../../src/core/materials';
import { openPanels, panelsOpen } from '../../../src/ui/menus';
import { RUST } from '../../../src/engine';
import { holdHour } from '../../../src/game/clock';
import { START_SPOTS } from '../../../src/data/village';
import { groundHeight } from '../../../src/world/ground';
import { G } from '../../../src/state';
import { CLASSES, CLASS_IDS } from '../../../src/data/classes/index';
import { HAIR_COLOURS, looksOf, type HeroLook, type HeroLookDef } from '../../../src/data/heroLooks';
import { FACES, LOOKS } from '../../../src/entities/models/face';
import { headFor, headsMadeHere } from '../../../src/entities/models/head';
import { HERO_CLUSTERS } from '../../../src/entities/models/heroClusters';
import { heroDetail } from '../../../src/entities/models/armor';
import { Player } from '../../../src/entities/player';
import { chooseLooks, lookHead, pickLook, profileLook, readyLook } from '../../../src/game/looks';
import { basesFor, gearOf, makeItem } from '../../../src/loot/items';
import { itemIconImage } from '../../../src/ui/itemIcons';
import type { Item } from '../../../src/types';
import { loadProfile } from '../../../src/loot/profile';
import { saveSlot } from '../../../src/loot/saveSlots';
import { lateCompiles, programsCompiledInGame } from '../../../src/core/shaders';
import { pixelsApart } from './changedPixels';
import { STILL_FRAMES, STILL_LEVELS, changeSaid, heldStill, isSeen, stillClose } from './heldStill';
import { heroSettled } from './heroSettled';
import { canvasOf } from './pixels';
import { cameraOn, countsOf, shoot, studio, studioPicture, type Shot } from './studio';

export interface HeroLooksOptions {
  /** the classes to read (every class by default) */
  classes?: string[];
  switches?: boolean;
  headwear?: boolean;
  brims?: boolean;
  regalia?: boolean;
  lantern?: boolean;
  orb?: boolean;
  wardrobe?: boolean;
  jewelry?: boolean;
  /** each hero's face handed to the engine blank and painted after (`faceLate.ts`) */
  late?: boolean;
  /** plant the faults the measure is for: each must be caught */
  canary?: boolean;
}

/** what a head close-up frames round the head's joint (m): across, below it, above it */
const HEAD_FRAME = { across: 0.15, below: 0.12, above: 0.25 };
/** how far a pixel's channel must move between two hair colours to count as changed (0-255) */
const CHANGED = 12;
/** the least share of the face's picture above the mouth (the brows, the scalp's paint) and below it (the beard)
 *  that two hair colours must change; and of the head from behind, the hair's cards */
const LEAST_CHANGED = { brows: 0.01, beard: 0.01, cards: 0.05 };
/** the most share of the face's picture between the eyes and the mouth's sides (the cheeks: bare skin) a hair colour
 *  may change, as only hair may */
const CHEEKS_MOST = 0.02;
/** the two colours compared: the darkest and the lightest */
const DARK = 'black';
const LIGHT = 'white';
/** the colours one hero is pictured in, his own first */
const SHOWN_COLOURS: (string | null)[] = [null, 'black', 'auburn', 'ginger', 'blond', 'grey'];
/** where the hero stands in the game's frame to be drawn by it (beside the lobby's own hero) */
const BESIDE = new Vec3(1.4, 0, 0.6);

/** A hero of class `id` in look `look`, as the hall builds one, posed at rest at `at` facing +z, bareheaded (a hat or a
 *  hood hides the hair: his class's gear but its helm). */
export function heroIn(id: string, look: HeroLook, at: Vec3): Player {
  const { head: _hat, ...bareheaded } = loadProfile(id).equipped;
  const player = new Player(id, bareheaded, false, undefined, look);
  player.quiet = true;
  player.spawn.copy(at);
  player.reset();
  Object.assign(player.remote, { x: at.x, z: at.z, vx: 0, vz: 0, f: 0, ax: at.x, az: at.z + 4 });
  player.place(at, 0);
  for (let step = 0; step < 6; step++) player.update(0.2);
  player.obj.updateMatrixWorld(true);
  return player;
}

/** The box round `player`'s head (his head joint's world place). */
export function headBox(player: Player): Box3 {
  const head = player.model.joints!.head.getWorldPosition(new Vec3());
  return new Box3(
    new Vec3(head.x - HEAD_FRAME.across, head.y - HEAD_FRAME.below, head.z - HEAD_FRAME.across),
    new Vec3(head.x + HEAD_FRAME.across, head.y + HEAD_FRAME.above, head.z + HEAD_FRAME.across),
  );
}

/** what a figure's picture frames round him (m): across, and above his head joint */
const FIGURE_FRAME = { across: 0.55, above: 0.3 };

/** The box round `player`'s figure, from his feet to over his head (by his joints: a box of his meshes took in
 *  what's merged at the scene's origin, and he stood small in its corner). */
function figureBox(player: Player): Box3 {
  const head = player.model.joints!.head.getWorldPosition(new Vec3());
  const feet = player.model.root.getWorldPosition(new Vec3());
  return new Box3(
    new Vec3(head.x - FIGURE_FRAME.across, feet.y, head.z - FIGURE_FRAME.across),
    new Vec3(head.x + FIGURE_FRAME.across, head.y + FIGURE_FRAME.above, head.z + FIGURE_FRAME.across),
  );
}

/** The meshes under `root` named `name` (the head's: `face`, `hair`, `crop`, `beard`). */
export function meshesNamed(root: Node, name: string): Mesh[] {
  const found: Mesh[] = [];
  root.traverse((child) => {
    if ((child as Mesh).isMesh && child.name === name) found.push(child as Mesh);
  });
  return found;
}

/** `scene` drawn by `camera` and read back, the middle of the canvas at a tile's shape as the studio's pictures are
 *  (rows top first, opaque). */
async function pixelsOf(lab: Lab, scene: World, camera: PerspectiveCamera):
  Promise<{ data: Uint8ClampedArray; width: number; height: number }> {
  const picture = await studioPicture(lab, scene, camera);
  return { data: picture.data, width: picture.width, height: picture.height };
}

/** A band of a picture's rows and columns, as shares of its height and width. */
interface Band { top: number; bottom: number; left: number; right: number }

/** The share of `band`'s pixels that differ by more than `CHANGED` between two pictures of one size. */
function changedIn(a: Uint8ClampedArray, b: Uint8ClampedArray, width: number, height: number, band: Band): number {
  let changed = 0;
  let count = 0;
  for (let y = Math.floor(band.top * height); y < band.bottom * height; y++) {
    for (let x = Math.floor(band.left * width); x < band.right * width; x++) {
      const k = (y * width + x) * 4;
      const off = Math.max(Math.abs(a[k] - b[k]), Math.abs(a[k + 1] - b[k + 1]), Math.abs(a[k + 2] - b[k + 2]));
      if (off > CHANGED) changed++;
      count++;
    }
  }
  return count ? changed / count : 0;
}

/** the face's picture from the front cut into the brows' band, the cheeks' under the eyes and the beard's round the
 *  mouth and chin (shares of the picture: the head close-up frames the head, `HEAD_FRAME`, the eyes 0.38 down it, the
 *  mouth 0.52, the chin 0.6) */
const BROWS: Band = { top: 0.3, bottom: 0.37, left: 0.3, right: 0.7 };
const CHEEKS: Band = { top: 0.4, bottom: 0.44, left: 0.33, right: 0.4 };
const BEARD: Band = { top: 0.48, bottom: 0.61, left: 0.33, right: 0.67 };
const WHOLE: Band = { top: 0, bottom: 1, left: 0, right: 1 };

/** How much two hair colours change of the face's paint (the hair's cards hidden) and of the cards from behind. */
interface HairChange { brows: number; cheeks: number; beard: number; cards: number }

/** Hair colours `a` and `b` on `player` compared, his face from the front with his hair hidden, his head from behind;
 *  `breakFace` / `breakCards` plant a colour that leaves the face's paint or the cards' colour as it was. */
async function hairChange(lab: Lab, player: Player, scene: World, a: string, b: string,
  plant: { face: boolean; cards: boolean }): Promise<HairChange> {
  const box = headBox(player);
  const front = cameraOn(box, [0, 0, 1]);
  const behind = cameraOn(box, [0, 0, -1]);
  const cards = [...meshesNamed(player.model.root, 'hair'), ...meshesNamed(player.model.root, 'crop')];
  const beardCards = meshesNamed(player.model.root, 'beard').filter((mesh) => (mesh.material as Material).alphaTest > 0);
  const picture = async (hair: string, camera: PerspectiveCamera, bare: boolean) => {
    player.setHair(hair);
    if (plant.face) faceShift(player).set(0, 0, 0);
    if (plant.cards) for (const mesh of cards) (mesh.material as LitMaterial).color.setRGB(0.3, 0.2, 0.1);
    for (const mesh of [...cards, ...beardCards]) mesh.visible = !bare;
    const pixels = await pixelsOf(lab, scene, camera);
    for (const mesh of [...cards, ...beardCards]) mesh.visible = true;
    return pixels;
  };
  const own = player.heroLook.hair;
  const faceA = await picture(a, front, true);
  const faceB = await picture(b, front, true);
  const backA = await picture(a, behind, false);
  const backB = await picture(b, behind, false);
  player.setHair(own);
  const { width, height } = faceA;
  return {
    brows: changedIn(faceA.data, faceB.data, width, height, BROWS),
    cheeks: changedIn(faceA.data, faceB.data, width, height, CHEEKS),
    beard: changedIn(faceA.data, faceB.data, width, height, BEARD),
    cards: changedIn(backA.data, backB.data, backA.width, backA.height, WHOLE),
  };
}

/** The face material's hair shift (`KitLooks.hair`, core/materials.ts) on `player`'s head. */
function faceShift(player: Player): Vec3 {
  const face = meshesNamed(player.model.root, 'face')[0];
  return (face.material as unknown as { kitLooks: { hair: { value: Vec3 } } }).kitLooks.hair.value;
}

/** A frame of the game run and drawn. */
async function drawnFrame(lab: Lab): Promise<void> {
  const drawing = lab.drawing;
  lab.drawing = true;
  try {
    await lab.step(1);
  } finally {
    lab.drawing = drawing;
  }
}

/** What one look read: its lines, problems, and its pictures. */
interface LookRead { lines: string[]; problems: string[]; tiles: Tile[] }

/** Class `id`'s look `def` made, built, drawn in the game's frame and the studio, and its hair colours compared. */
async function readLook(lab: Lab, id: string, def: HeroLookDef, scene: World, canary: boolean): Promise<LookRead> {
  const look: HeroLook = { preset: def.id, hair: null };
  const name = `${id} ${def.id}`;
  const problems: string[] = [];
  await readyLook(id, look);
  // (a frame drawn first: the lab draws none of its own, and its run's first frame drew what the set-up changed)
  await drawnFrame(lab);
  const sculpted = headsMadeHere();
  const compiled = programsCompiledInGame();
  const player = heroIn(id, look, G.player.pos.clone().add(BESIDE));
  const madeHere = headsMadeHere() - sculpted;
  if (madeHere) problems.push(`${name}: ${madeHere} pieces of his head sculpted on the page, not by the workers`);
  if (player.heroLook.preset !== def.id) problems.push(`${name}: built in look ${player.heroLook.preset}`);
  const head = lookHead(id, look);
  const parts = { face: meshesNamed(player.model.root, 'face').length, hair: meshesNamed(player.model.root, 'hair').length,
    beard: meshesNamed(player.model.root, 'beard').length };
  if (!parts.face) problems.push(`${name}: no face`);
  if (head.hair && !parts.hair) problems.push(`${name}: no hair`);
  if (FACES[head.who].beardFull && !parts.beard) problems.push(`${name}: his look's full beard missing`);
  await drawnFrame(lab);
  const late = programsCompiledInGame() - compiled;
  if (late) problems.push(`${name}: ${late} programs compiled drawing him in the game's frame: ${lateCompiles.slice(-late).join('; ')}`);
  // The batch hangs outside the root that moves into the studio.
  player.heroAsOne.pause();
  const root = player.model.root;
  const home = root.parent;
  scene.add(root);
  root.position.set(0, 0, 0);
  root.updateMatrixWorld(true);
  try {
    const shots: Shot[] = [
      { name: `${def.name}: face`, camera: cameraOn(headBox(player), [0, 0, 1]) },
      { name: `${def.name}: quarter`, camera: cameraOn(headBox(player), [-0.7, 0, 0.7]) },
      { name: `${def.name}: back`, camera: cameraOn(headBox(player), [0, 0, -1]) },
      { name: `${def.name}: figure`, camera: cameraOn(figureBox(player), [-0.35, 0.05, 1]) },
    ];
    const { tiles, least } = await shoot(lab, scene, shots);
    if (least < 0.02) problems.push(`${name}: missing hero in the studio`);
    const change = await hairChange(lab, player, scene, DARK, LIGHT, { face: canary, cards: canary });
    const bearded = LOOKS[head.who].beard > 0;
    const percent = (share: number) => `${(share * 100).toFixed(1)}%`;
    // (the head's triangles at the detail he's built at: Very low's heads coarse, `lod` in models/head.ts)
    const headTriangles = countsOf(player.model.joints!.head).triangles;
    const lines = [`${name}: face ${parts.face}, hair ${parts.hair}, beard ${parts.beard}; head ${headTriangles.toLocaleString('en')} `
      + `triangles at detail ${heroDetail().toFixed(2)}; programs drawing him ${late}, `
      + `head pieces sculpted ${madeHere}; ${DARK} against ${LIGHT}: brows ${percent(change.brows)}, beard `
      + `${bearded ? percent(change.beard) : '(none)'}, cheeks ${percent(change.cheeks)}, hair's cards ${percent(change.cards)}`];
    if (change.brows < LEAST_CHANGED.brows) problems.push(`${name}: the hair colour leaves the brows (${percent(change.brows)})`);
    if (bearded && change.beard < LEAST_CHANGED.beard) problems.push(`${name}: the hair colour leaves the beard (${percent(change.beard)})`);
    if (change.cards < LEAST_CHANGED.cards) problems.push(`${name}: the hair colour leaves the hair (${percent(change.cards)})`);
    // (a full beard grows up over the cheeks: theirs are hair)
    const bareCheeks = !FACES[head.who].beardFull;
    if (bareCheeks && change.cheeks > CHEEKS_MOST) problems.push(`${name}: the hair colour changes the bare cheeks (${percent(change.cheeks)})`);
    return { lines, problems, tiles };
  } finally {
    home?.add(root);
    player.dispose();
  }
}

/** One hero of class `id` in his first look pictured face on in each of `SHOWN_COLOURS`. */
async function readColours(lab: Lab, id: string, def: HeroLookDef, scene: World): Promise<Tile[]> {
  const player = heroIn(id, { preset: def.id, hair: null }, new Vec3());
  // The batch hangs outside the root that moves into the studio.
  player.heroAsOne.pause();
  const root = player.model.root;
  const home = root.parent;
  scene.add(root);
  root.updateMatrixWorld(true);
  try {
    const box = headBox(player);
    const tiles: Tile[] = [];
    for (const hair of SHOWN_COLOURS) {
      player.setHair(hair);
      const label = hair ? HAIR_COLOURS.find((colour) => colour.id === hair)!.name : 'his own';
      const shot = { name: `${def.name}, ${label}`, camera: cameraOn(box, [0.45, 0, 0.9]) };
      tiles.push(...(await shoot(lab, scene, [shot])).tiles);
    }
    return tiles;
  } finally {
    home?.add(root);
    player.dispose();
  }
}

/** A look picked for the lobby's own class kept in his profile and taken as the slot's look again, then put back; the
 *  canary takes it out of the stored profile, which must be caught. */
function readKept(canary: boolean): { line: string; problems: string[] } {
  const id = G.profile.classId;
  const model = CLASSES[id].model;
  const was = profileLook(G.profile);
  const other = looksOf(model).find((def) => def.id !== was.preset)!;
  const wanted: HeroLook = { preset: other.id, hair: 'auburn' };
  const problems: string[] = [];
  try {
    pickLook(G.profile, wanted);
    if (canary) {
      const stored = loadProfile(id);
      delete stored.look;
      localStorage.setItem(`last-stand.profile.${id}.v1`, JSON.stringify(stored));
    }
    const back = profileLook(loadProfile(id));
    chooseLooks(saveSlot(), id);
    const slotHead = headFor(model);
    if (back.preset !== wanted.preset || back.hair !== wanted.hair) {
      problems.push(`${id}: the look picked came back as ${back.preset}, ${back.hair ?? 'his own hair'}`);
    }
    if (slotHead.who !== lookHead(id, wanted).who) problems.push(`${id}: the slot's look built ${slotHead.who}`);
    return { line: `${id}: picked ${wanted.preset}, auburn; read back ${back.preset}, ${back.hair}; the slot builds ${slotHead.who}`, problems };
  } finally {
    pickLook(G.profile, was);
    chooseLooks(saveSlot(), id);
  }
}

/** Real time to the hero actually standing in the requested preset. Exercise the
 * picker itself, including profile writes, workers, and frame-sliced builds. */
async function timeSwitches(lab: Lab, ids: string[]): Promise<Report> {
  const { openHeroSelect, closeHeroSelect } = await import('../../../src/ui/heroSelect');
  const { hallFocus, hallHeroes, hallHeroRestyling } = await import('../../../src/game/hall');
  const lines: string[] = [], problems: string[] = [];
  const clock = window.__labClock;
  await lab.abandonRun();
  const drawing = lab.drawing;
  lab.drawing = true;
  for (const id of ids) {
    openHeroSelect(id);
    try {
      document.querySelector<HTMLElement>('#heroes .hs-pagetabs [data-page="look"]')!.click();
      const hero = hallHeroes()[hallFocus()];
      const original = hero.player.heroLook.preset;
      const choices = looksOf(CLASSES[id].model).map(def => def.id).filter(p => p !== original);
      if (hero.id !== id || !choices.length) throw new Error(`no looks for ${id}`);
      // A short look at the choices before clicking. Report it separately.
      const opened = clock.realNow();
      while (clock.realNow() - opened < 1000) { await clock.realFrame(); await lab.step(1); }
      // All presets have been warmed by the repeat round. Exchange one during
      // an actual cast, without advancing game time between the two poses.
      let checkedCast = false;
      for (const round of ['first', 'repeat']) for (const preset of [...choices, original]) {
        const casting = round === 'repeat' && !checkedCast;
        if (casting) {
          hero.due = G.time;
          await lab.step(10);
          if (!hero.cast) throw new Error(id + ': showcase did not start');
        }
        const before = hero.player, joints = before.model.joints!, head = joints.head;
        const pose = () => [joints.chest, head, joints.handL, joints.handR].map(node =>
          [node.position.x, node.position.y, node.position.z, node.rotation.x, node.rotation.y, node.rotation.z].join(',')).join('/');
        const cast = hero.cast, held = pose();
        const merged = hero.player.heroAsOne.merged;
        const face = meshesNamed(head, 'face')[0];
        const status = document.querySelector<HTMLElement>('#heroes .hl-status')!;
        const start = clock.realNow();
        const controls = [...document.querySelectorAll<HTMLElement>('#heroes .hl-preset, #heroes .hl-swatch')];
        const boxes = controls.map(boxOf);
        const button = controls.find((control) => control.dataset.look === preset)!;
        if (!boxes.length || boxes.some((box) => !box.width || !box.height)) throw new Error('Look controls missing');
        let shift = 0;
        const check = (): void => {
          for (const [i, control] of controls.entries()) {
            if (!control.isConnected) { shift = Infinity; return; }
            const box = boxOf(control);
            for (const key of ['top', 'left', 'width', 'height'] as const)
              shift = Math.max(shift, Math.abs(box[key] - boxes[i][key]));
          }
        };
        button.click();
        if (!status.textContent?.includes('Loading') || button.getAttribute('aria-busy') !== 'true')
          problems.push(id + ': no loading feedback for ' + preset);
        check();
        if (casting) {
          while (hallHeroRestyling(id) && clock.realNow() - start < 2000) await clock.realFrame();
          if (hallHeroRestyling(id) || hero.cast !== cast || held !== pose())
            problems.push(id + ': the active cast or pose changed on a warm switch');
          checkedCast = true;
        }
        let frames = 0;
        while (hallHeroRestyling(id) && clock.realNow() - start < 12000) {
          await clock.realFrame();
          await lab.step(1);
          check();
          frames++;
        }
        check();
        if (shift > 0.5) problems.push(`${id} ${preset}: Look controls moved ${shift} px or were replaced`);
        if (!status.textContent?.includes('Loaded') || button.getAttribute('aria-busy') !== 'false')
          problems.push(id + ': no completion feedback for ' + preset);
        const faces = meshesNamed(head, 'face');
        if (hero.player !== before || hero.player.model.joints!.head !== head || hero.due !== Infinity)
          problems.push(id + ': a skin change replaced the rig or restarted the showcase');
        if (faces.length !== 1 || faces[0] === face || hero.player.heroLook.preset !== preset || hallHeroRestyling(id))
          problems.push(`${id}: failed to show ${preset}`);
        await lab.step(1);
        if (!merged || !hero.player.heroAsOne.merged)
          problems.push(id + ': changed the gear rendering path during ' + preset);
        lines.push(`${id} ${round} ${preset}: ${Math.round(clock.realNow() - start)} ms, ${frames} frames, ${shift.toFixed(2)} px shift`);
      }
    } finally { closeHeroSelect(); }
  }
  lab.drawing = drawing;
  return { text: lines.join('\n'), problems };
}

/** All the head bases on each preset. Go through gearOf as the inventory does,
 * so a lost base shows up as identical pictures even when the meshes exist. */
async function headwear(lab: Lab, ids: string[]): Promise<Report> {
  const lines: string[] = [], problems: string[] = [], moments: Pictured[] = [];
  const scene = studio(true);
  for (const id of ids) for (const def of looksOf(CLASSES[id].model)) {
    const look = { preset: def.id, hair: null };
    await readyLook(id, look);
    const player = heroIn(id, look, new Vec3());
    player.heroAsOne.pause();
    const root = player.model.root, home = root.parent;
    scene.add(root);
    const fronts = new Set<string>();
    try {
      for (const base of ['', ...basesFor('head', player.cls)]) {
        const label = `${def.name} · ${base || 'Bare'}`;
        const gear = gearOf(player.cls, base ? { head: makeItem({ cls: player.cls, slot: 'head', base }) } : {});
        player.gear = { ...gear, chest: true };
        player.model.setGear?.(player.gear);
        // Let the hood's cloth settle after putting it on.
        for (let n = 0; n < 8; n++) player.update(1 / 30);
        root.updateMatrixWorld(true);
        const { triangles, meshes } = countsOf(root);
        const counts = `${triangles.toLocaleString('en')} triangles in ${meshes} meshes`;
        lines.push(`${label}: ${counts}`);
        const box = headBox(player);
        const { tiles, least } = await shoot(lab, scene, [
          { name: 'Face', camera: cameraOn(box, [0, 0, 1]) },
          { name: 'Profile', camera: cameraOn(box, [-1, 0, 0]) },
          { name: 'Quarter', camera: cameraOn(box, [0.7, 0, 0.7]) },
          { name: 'Back', camera: cameraOn(box, [0, 0, -1]) },
        ]);
        if (least < 0.02) problems.push(`${label}: missing head`);
        if (id === 'mage' && fronts.has(tiles[0].png)) problems.push(`${label}: duplicate front view`);
        fronts.add(tiles[0].png);
        moments.push({ label, tiles, notes: [counts] });
      }
    } finally {
      home?.add(root);
      player.dispose();
    }
  }
  return { text: lines.join('\n'), problems, moments };
}

/** Inset the icon drawn from the very same item, including its rarity. */
async function iconOn(tile: Tile, item: Item): Promise<void> {
  const canvas = document.createElement('canvas');
  canvas.width = tile.width;
  canvas.height = tile.height;
  const ctx = canvas.getContext('2d')!, shot = new Image(), icon = new Image();
  shot.src = tile.png;
  icon.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(itemIconImage(item, 144));
  await Promise.all([shot.decode(), icon.decode()]);
  ctx.drawImage(shot, 0, 0);
  const size = Math.round(canvas.width * 0.26);
  ctx.fillStyle = '#151219';
  ctx.fillRect(6, canvas.height - size - 6, size, size);
  ctx.drawImage(icon, 6, canvas.height - size - 6, size, size);
  tile.png = canvas.toDataURL('image/png');
}

/** Measure the contents in the mount's frame so idle sway cannot pass the check. */
function watchOrb(root: Node, canary: boolean, problems: string[]) {
  const sky = root.getObjectByName('orb sky');
  const core = root.getObjectByName('orb core'), shell = root.getObjectByName('orb glass');
  if (!(sky instanceof Mesh) || !(core instanceof Mesh) || !(shell instanceof Mesh)
    || !sky.parent?.parent?.visible || sky.parent !== core.parent || sky.parent !== shell.parent)
    throw new Error('missing worn Orb or its contents');
  const glass = shell.material;
  if (!(glass instanceof LitMaterial) || !glass.transparent || glass.depthWrite || !(glass.opacity > 0 && glass.opacity < 1))
    throw new Error('Orb glass must be translucent');
  const initial = sky.rotation.y, coreInitial = core.rotation.y;
  let error = 0, radius = 0;
  const vertex = new Vec3();
  return (i: number) => {
    if (canary) sky.rotation.y = initial;
    for (const layer of [sky, core]) {
      const phase = i * Math.PI / 30;
      const delta = layer.rotation.y - (layer === sky ? initial + phase : coreInitial - phase);
      error = Math.max(error, Math.abs(Math.atan2(Math.sin(delta), Math.cos(delta))));
      // Both layers move in the glass's frame. Leave room for the shell's flat facets.
      layer.updateMatrix();
      const positions = layer.geometry.getAttribute('position');
      for (let j = 0; j < positions.count; j++)
        radius = Math.max(radius, vertex.fromBufferAttribute(positions, j).applyMatrix4(layer.matrix).length());
    }
    if (i < 60) return '';
    if (canary ? error < 3 : error > 0.03) problems.push(canary ? 'missed frozen Orb' : 'irregular Orb turn');
    if (!(radius > 0 && radius < 0.064)) problems.push('Orb contents outside glass');
    return `maximum phase error ${error.toFixed(4)} rad, contents within ${(radius * 1000).toFixed(1)} mm`;
  };
}

function watchLantern(mount: Node, canary: boolean, problems: string[]) {
  const panes = mount.getObjectByName('lantern glass'), fire = mount.getObjectByName('lantern flame');
  if (!(fire instanceof Mesh) || !(panes instanceof Mesh) || !fire.visible || !panes.visible || fire.parent !== panes.parent)
    throw new Error('missing Lantern flame or glass');
  const glass = panes.material;
  if (!(glass instanceof LitMaterial) || !glass.transparent || glass.depthWrite || !(glass.opacity > 0 && glass.opacity < 1))
    throw new Error('Lantern glass must be translucent');
  const live = fire.geometry.getAttribute('position');
  const initialVersion = live.version;
  const points = canary ? live.clone() : live;
  const vertex = new Vec3();
  let low = Infinity, high = -Infinity, radius = 0;
  return (i: number) => {
    let tip = -Infinity;
    fire.updateMatrix();
    for (let j = 0; j < points.count; j++) {
      vertex.fromBufferAttribute(points, j).applyMatrix4(fire.matrix);
      radius = Math.max(radius, Math.hypot(vertex.x, vertex.z));
      tip = Math.max(tip, vertex.y);
      if (!(vertex.y > -0.174 && vertex.y < -0.079)) throw new Error('Lantern flame touches the frame');
    }
    low = Math.min(low, tip);
    high = Math.max(high, tip);
    if (i < 60) return '';
    // Even the narrowest end of the hexagon has a 41.5 mm inscribed radius.
    if (!(radius > 0 && radius < 0.041)) problems.push('Lantern flame reaches glass');
    const moving = high - low > 0.008 && live.version !== initialVersion;
    if (moving === canary) problems.push(canary ? 'missed frozen flame' : 'Lantern flame is still');
    return `tip travel ${((high - low) * 1000).toFixed(1)} mm, maximum radius ${(radius * 1000).toFixed(1)} mm`;
  };
}

async function beltFilm(lab: Lab, base: 'Orb' | 'Lantern', canary: boolean): Promise<Report> {
  const player = lab.player;
  if (player.cls.id !== 'mage') throw new Error(`${base} needs --class mage`);
  const root = player.model.root, home = root.parent, original = player.gear;
  const scene = studio(true), moments: Pictured[] = [], problems: string[] = [];
  const cls = CLASSES.mage;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 320;
  const ctx = canvas.getContext('2d')!;
  const start = new Vec3(), half = new Vec3(0.129, 0.129, 0.129);
  try {
    player.gear = gearOf(cls, {
      offhand: makeItem({ cls, slot: 'offhand', base, rarity: 'common' }),
      chest: makeItem({ cls, slot: 'chest', base: 'Vestments', rarity: 'common' }),
    });
    player.model.setGear?.(player.gear);
    await lab.step(12);
    const mount = root.getObjectByName(base);
    if (!mount?.visible) throw new Error(`missing worn ${base}`);
    const sample = base === 'Orb' ? watchOrb(mount, canary, problems) : watchLantern(mount, canary, problems);
    let summary = '', triangles = 0;
    for (let i = 0; i <= 60; i++) {
      if (i) await lab.step(4);
      summary = sample(i);
      if (i === 60) break;
      player.heroAsOne.pause();
      scene.add(root);
      root.updateMatrixWorld(true);
      if (!i) triangles = countsOf(mount).triangles;
      mount.localToWorld(start.set(0, -0.112, base === 'Orb' ? 0.036 : 0.028));
      const camera = cameraOn(new Box3(start.clone().sub(half), start.clone().add(half)), [0.72, 0.05, -1]);
      const { tiles, least } = await shoot(lab, scene, [{ name: base, camera }]);
      if (least < 0.02) throw new Error(`empty ${base} view`);
      const image = new Image();
      image.src = tiles[0].png;
      await image.decode();
      const w = image.width;
      ctx.drawImage(image, 0, (image.height - w) / 2, w, w, 0, 0, 320, 320);
      const tile = { view: base, width: 320, height: 320, png: canvas.toDataURL() };
      moments.push({ label: String(i).padStart(2, '0'), tiles: [tile], notes: [] });
      home?.add(root);
      player.heroAsOne.resume();
    }
    return { text: `${base}, ${triangles} triangles, 60 pictures at 15 fps, ${summary}`, problems, moments };
  } finally {
    home?.add(root);
    player.heroAsOne.resume();
    player.gear = original;
    player.model.setGear?.(original);
  }
}

/** Render the same mounts from the same angles on both sides of an A/B.
 * Walk every base, going through inventory data even for jewellery. */
async function wardrobe(lab: Lab, jewelry: boolean, regalia = false): Promise<Report> {
  const scene = studio(true), player = lab.player;
  const id = player.cls.id, cls = CLASSES[id];
  const ranger = id === 'ranger' && !jewelry;
  if (regalia && id !== 'mage') throw new Error('regalia needs --class mage');
  const tiered = regalia || ranger;
  const coats = regalia ? ['Runed Robes', 'Scholarly Vestments', 'Warded Mantle', 'Keen Raiment of Devastation',
    'Starfall Covenant', 'Lastlight Robes', 'Raiment of the Crimson Eclipse'] : ['Runed Trailcoat', 'Fleet Trailcoat', 'Savage Trailcoat', 'Keen Trailcoat of Devastation',
    'Starfall Covenant', 'Lastlight Trailcoat', 'Trailcoat of the Crimson Eclipse'];
  const tiers = ['common', 'magic', 'rare', 'epic', 'legendary', 'ascendant', 'ultimate'] as const;
  const glow = ITEM_GLOW.strength;
  const root = player.model.root, home = root.parent, j = player.model.joints!, original = player.gear;
  const lines: string[] = [], problems: string[] = [], moments: Pictured[] = [];
  const slots = ['weapon', 'offhand', 'head', 'chest', 'hands', 'amulet', 'ring'] as const;
  const rarities = ['legendary', 'ascendant', 'ultimate', 'epic', 'rare', 'magic'] as const;
  const sets = tiered ? coats.length : jewelry ? rarities.length : Math.max(...slots.map(slot => basesFor(slot, cls).length));
  const frame = (joint: Node, x: number, y: number, z: number, size: number) => {
    const centre = joint.getWorldPosition(new Vec3()).add(new Vec3(x, y, z));
    const half = new Vec3(size, size, size);
    return new Box3(centre.clone().sub(half), centre.clone().add(half));
  };
  try {
    if (tiered) ITEM_GLOW.strength = 0;
    for (let i = 0; i < sets; i++) {
      const entries = slots.map(slot => {
        const bases = basesFor(slot, cls);
        const base = regalia && i === 6 && slot === 'chest' ? 'Raiment' : jewelry && id === 'mage' && slot === 'chest' ? 'Robes' : jewelry && id === 'mage' && slot === 'head' ? (i < 4 ? 'Mask' : 'Hood') : bases[i % bases.length];
        const rarity = tiered ? tiers[i] : jewelry && (slot === 'amulet' || slot === 'ring') ? rarities[i] : 'common';
        return [slot, makeItem({ cls, slot, base, rarity, school: id === 'mage' && slot === 'weapon' ? 'arcane' : undefined })] as const;
      });
      const names = entries.map(([, item]) => item.base);
      const equipped = Object.fromEntries(entries);
      if (tiered) {
        equipped.chest.name = names[3] = coats[i];
        if (ranger) delete equipped.offhand;
        names[1] = tiers[i];
      }
      if (id === 'warrior' && gearOf(cls, equipped).twoHanded) { delete equipped.offhand; names[1] = 'Two-handed'; }
      if (jewelry) { delete equipped.weapon; delete equipped.offhand; }
      player.gear = gearOf(cls, equipped);
      player.model.setGear?.(player.gear);
      await lab.step(12);
      player.heroAsOne.pause();
      scene.add(root);
      root.updateMatrixWorld(true);
      const { triangles, meshes } = countsOf(root);
      const counts = `${triangles.toLocaleString('en')} triangles in ${meshes} meshes`;
      lines.push((jewelry ? [rarities[i], names[2], names[5], names[6]] : names).join(' / ') + ': ' + counts);
      const { tiles, least } = await shoot(lab, scene, regalia ? [
        { name: tiers[i], camera: cameraOn(figureBox(player).expandByScalar(0.09), [0.16, 0.04, 1]) },
        { name: names[2], camera: cameraOn(frame(j.chest, 0, 0.18, 0.08, 0.34), [0.29, 0.06, 1]) },
        { name: names[3], camera: cameraOn(frame(j.hips, 0, -0.29, 0, 0.41), [-0.22, 0.08, 1]) },
        { name: 'Back', camera: cameraOn(figureBox(player), [-0.33, 0.08, -1]) },
      ] : jewelry ? [
        { name: names[5], camera: cameraOn(frame(j.chest, 0, 0.193, 0.13, 0.179), [0, 0, 1]) },
        { name: 'Collar', camera: cameraOn(frame(j.chest, 0, 0.198, 0.11, 0.184), [-0.86, 0.39, 0.68]) },
        { name: names[6], camera: cameraOn(frame(j.handL, 0, -0.104, 0, 0.089), [1, -0.1, 0.18]) },
      ] : [
        { name: names[0], camera: cameraOn(figureBox(player).expandByScalar(0.17), [0.16, 0.06, 1]) },
        { name: names[5], camera: cameraOn(frame(j.chest, 0, 0.11, 0.13, 0.22), [0, 0, 1]) },
        ...(ranger ? [{ name: tiers[i], camera: cameraOn(frame(j.hips, 0, -0.065, 0.15, 0.342), [0.12, 0.08, 1]) }] : []),
        ...(id === 'warrior' ? [{ name: 'Waist and tassets', camera: cameraOn(frame(j.hips, 0, -0.02, 0.15, 0.31), [-0.25, 0.1, 1]) }] : []),
        { name: names[6], camera: cameraOn(frame(j.handL, 0, -0.096, 0, 0.105), player.gear.shield ? [-0.55, 0.18, -1] : [1, -0.1, 0.18]) },
        ranger ? { name: names[2], camera: cameraOn(frame(j.head, 0, 0.13, 0, 0.246), [0.48, 0.1, 1]) } :
        id === 'warrior' ? { name: names[1], camera: cameraOn(frame(j.chest, 0, 0.14, 0, 0.35), [0, 0.08, -1]) } :
        { name: names[1], camera: cameraOn(frame(j.hips, 0.155, -0.12, -0.09, 0.263), [0.72, 0.05, -1]) },
      ]);
      if (jewelry) {
        await iconOn(tiles[0], equipped.amulet);
        await iconOn(tiles[2], equipped.ring);
      }
      if (least < 0.02) problems.push(names[0] + ': empty view');
      moments.push({ label: jewelry ? names[5] : names[3], tiles, notes: jewelry ? [counts, rarities[i], names[2], names[6]] : [counts, ...names] });
      home?.add(root);
      player.heroAsOne.resume();
    }
  } finally {
    home?.add(root);
    player.heroAsOne.resume();
    ITEM_GLOW.strength = glow;
    player.gear = original;
    player.model.setGear?.(original);
  }
  return { text: lines.join('\n'), problems, moments };
}

/** At the fountain a grazing light used to put a hard jagged band through the cheeks.
 *  Keep the world, including its shadows, in the pictures. The studio has no village sun. */
/** how many times what he flickers by held still, where that's seen, a panel must change of him to be its doing */
const FLICKER_ROOM = 4;
/** how far off he's taken to be, once, so his pieces are shown at another rung and the pool asked of each again (m) */
const FAR_OFF = 100;

/** The canary's: `beard` drawn by the pool, as it was, his pieces' kept answers of the pool let go. */
function letIntoPool(lab: Lab, beard: Node): void {
  beard.userData.crossesItsLook = false;
  HERO_CLUSTERS.pieces = 0;
  lab.player.farDetail.update(FAR_OFF);
  HERO_CLUSTERS.pieces = 1;
}

/** `image` as a sheet's tile. */
function tileFrom(image: ImageData, view: string): Tile {
  const png = canvasOf(image).toDataURL('image/png');
  return { view, png, width: image.width, height: image.height };
}

async function brims(lab: Lab, canary: boolean): Promise<Report> {
  if (lab.player.cls.id !== 'ranger') throw new Error('brims needs --class ranger');
  await lab.abandonRun();
  const player = lab.player, cls = CLASSES.ranger, original = player.gear;
  const [x, z] = START_SPOTS[0].at;
  const moments: Pictured[] = [], problems: string[] = [];
  const root = player.model.root, hat = root.getObjectByName('cap');
  if (!hat) throw new Error('missing Ranger cap');
  const chest = makeItem({ cls, slot: 'chest', base: basesFor('chest', cls)[0], rarity: 'ascendant' });
  chest.name = 'Lastlight Trailcoat';
  const turns = RUST.tune.shadowTurns;
  RUST.tune.shadowTurns = 0;
  let matches = 0;
  let stillMost = { pixels: 0, said: 'none', close: [] as Tile[] };
  // (what each canary's plant must show as: his beard's edge in the pool, him in pieces, a brim's shadow)
  const flickers: string[] = [], changes: string[] = [], casts: string[] = [];
  const beard = root.getObjectByName('beard');
  if (!beard?.userData.crossesItsLook) throw new Error('brims: no beard kept out of the pool');
  if (canary) letIntoPool(lab, beard);
  try {
    for (const rarity of ['common', 'rare', 'legendary', 'ultimate', null] as const) {
      const head = rarity && makeItem({ cls, slot: 'head', base: basesFor('head', cls)[0], rarity });
      player.gear = gearOf(cls, head ? { head, chest } : { chest });
      player.model.setGear?.(player.gear);
      player.heroAsOne.invalidate(false);
      const tiles: Tile[] = [];
      for (const [hour, facing] of [[12, 0], [18, -0.9], [0, 0]]) {
        holdHour(hour);
        player.place(new Vec3(x, groundHeight(x, z), z), facing);
        await lab.step(24);
        root.updateMatrixWorld(true);
        const centre = player.model.joints!.head.getWorldPosition(new Vec3()).add(new Vec3(0, 0.1, 0));
        const half = new Vec3(0.21, 0.21, 0.21);
        const box = new Box3(centre.clone().sub(half), centre.clone().add(half));
        const a = facing + 0.32;
        const camera = cameraOn(box, [Math.sin(a), 0.04, Math.cos(a)]);
        // Keep the camera, pose, glow phase and light identical. Only the panel
        // changes. shoot draws the actual village without the UI over it.
        const capture = (): Promise<ImageData> => studioPicture(lab, G.scene, camera);
        const where = (rarity ?? 'bare') + ' at ' + hour + 'h';
        // The first draws after turning to the sun can still use the lighting of the view before, and he can still be
        // drawn by his rungs till his clusters are cut: he settles by this camera, then held still he must stay so.
        await heroSettled(lab, capture, camera.position.distanceTo(centre));
        const before = await capture();
        const still = await heldStill(before, capture);
        const { apart } = still;
        const said = apart.at.length ? where + ': ' + await changeSaid(lab, apart, before, capture) : '';
        if (isSeen(apart)) flickers.push(said);
        if (apart.at.length > stillMost.pixels) {
          stillMost = { pixels: apart.at.length, said, close: stillClose(before, still) };
        }
        if (!player.heroAsOne.merged) throw new Error('expected merged hero before opening inventory');
        tiles.push(tileFrom(before, hour + 'h'));
        for (const state of ['inventory', null, 'chest', null] as const) {
          const action = state ?? 'closing ' + panelsOpen();
          openPanels(state);
          if (canary && state) player.heroAsOne.pause();
          if (canary && !state) player.heroAsOne.resume();
          if (panelsOpen() !== state) throw new Error('failed to toggle ' + action);
          const after = await capture();
          if (state === 'inventory') tiles.push(tileFrom(after, action));
          const changed = pixelsApart(before, after, STILL_LEVELS);
          const room = isSeen(apart) ? apart.at.length * FLICKER_ROOM : 0;
          if ((isSeen(changed) && changed.at.length > room) || !player.heroAsOne.merged) {
            const what = await changeSaid(lab, changed, before, capture);
            changes.push(where + ': hero changed on ' + action + ', ' + what);
          } else matches++;
        }
      }
      // Check the original pieces, including casters normally merged by HeroAsOne.
      player.heroAsOne.pause();
      const face = root.getObjectByName('face') as Mesh;
      const depth = (face.material as Material).userData.shade.value.x;
      if ((head ? !(depth > 0) : depth !== 0) || !face.receiveShadow) problems.push('face shade for ' + rarity);
      let pieces = 0;
      hat.traverseVisible(o => {
        if (!(o instanceof Mesh)) return;
        pieces++;
        if (canary && pieces === 1) o.castShadow = true;
        if (o.castShadow) casts.push('brim casts on face for ' + rarity);
      });
      if (!!pieces !== !!head) problems.push('missing or stale hat pieces for ' + rarity);
      player.heroAsOne.resume();
      if (hat.visible !== !!head) problems.push('wrong hat state for ' + rarity);
      moments.push({ label: rarity ?? 'Bare', tiles, notes: [] });
    }
  } finally {
    openPanels(null);
    RUST.tune.shadowTurns = turns;
    player.heroAsOne.resume();
    holdHour(null);
    player.gear = original;
    player.model.setGear?.(original);
    beard.userData.crossesItsLook = true;
    player.heroAsOne.invalidate();
  }
  const text = 'Ranger at the fountain, noon / dusk / midnight, held still ' + STILL_FRAMES + ' frames, the most over '
    + STILL_LEVELS + ' levels: ' + stillMost.said + '; identical panel toggles: ' + matches;
  if (stillMost.pixels) moments.push({ label: 'Held still, the most he flickers', tiles: stillMost.close, notes: [] });
  if (!canary) return { text, moments, problems: [...problems, ...flickers, ...changes, ...casts] };
  const planted = Object.entries({
    'his beard in the pool': flickers,
    'him in pieces as a panel opens': changes,
    'a brim that casts': casts,
  });
  const readOf = (found: string[]): string => {
    return found.length ? `caught ${found.length} times, first ${found[0]}` : 'missed';
  };
  const read = planted.map(([fault, found]) => `canary, ${fault}: ${readOf(found)}`);
  const missed = planted.filter(([, found]) => !found.length).map(([fault]) => `canary missed: ${fault}`);
  return { text: [text, ...read].join('\n'), moments, problems: missed };
}

/** Every look of each class read, a moment each, the hair colours on one hero of each, and a pick kept. */
export async function heroLooks(lab: Lab, options: HeroLooksOptions): Promise<Report> {
  const jewelry = !!options.jewelry;
  await lab.setup(options.orb || options.lantern || options.brims || options.regalia || options.wardrobe || jewelry ? { view: 'third' } : {});
  if (options.orb || options.lantern) return beltFilm(lab, options.orb ? 'Orb' : 'Lantern', !!options.canary);
  if (options.brims) return brims(lab, !!options.canary);
  if (options.late) {
    const { facesPaintedLate } = await import('./faceLate');
    return facesPaintedLate(lab, options.classes ?? [...CLASS_IDS], !!options.canary);
  }
  if (options.wardrobe || options.regalia || jewelry) return wardrobe(lab, jewelry, options.regalia);
  if (options.headwear) return headwear(lab, options.classes ?? [...CLASS_IDS]);
  if (options.switches) return timeSwitches(lab, options.classes ?? [...CLASS_IDS]);
  const scene = studio(true);
  const lines: string[] = [];
  const problems: string[] = [];
  const moments: Pictured[] = [];
  for (const id of options.classes ?? CLASS_IDS) {
    const looks = looksOf(CLASSES[id].model);
    const tiles: Tile[] = [];
    for (const def of looks) {
      const read = await readLook(lab, id, def, scene, Boolean(options.canary));
      lines.push(...read.lines);
      problems.push(...read.problems);
      tiles.push(...read.tiles);
    }
    for (let k = 0; k < tiles.length; k += 4) moments.push({ label: `${id}: ${looks[k / 4].name}`, tiles: tiles.slice(k, k + 4), notes: [looks[k / 4].blurb] });
    moments.push({ label: `${id}: hair colours`, tiles: await readColours(lab, id, looks[0], scene), notes: [] });
  }
  const kept = readKept(Boolean(options.canary));
  lines.push(kept.line);
  problems.push(...kept.problems);
  if (options.canary) {
    const missed = ['the face', 'the cards', 'kept'].filter((what) => !problems.some((problem) => problem.includes(
      what === 'the face' ? 'brows' : what === 'the cards' ? 'leaves the hair' : 'came back')));
    const caught = problems.length;
    problems.length = 0;
    if (missed.length) problems.push(`the canary went unseen: ${missed.join(', ')}`);
    else lines.push(`the canary was caught (${caught} problems)`);
  }
  return { text: lines.join('\n'), problems, moments };
}
