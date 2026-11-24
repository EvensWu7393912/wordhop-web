import { newCanvas } from './canvas-factory.js';
/**
 * Pixel art is authored as text grids so every sprite stays reviewable in a diff.
 * One character = one pixel; '.' is transparent. Colours come from a Sweetie 16 based palette.
 */
export const PAL = Object.freeze({
  ink: '#1a1c2c', plum: '#5d275d', red: '#b13e53', orange: '#ef7d57', yellow: '#ffcd75', lime: '#a7f070',
  green: '#38b764', teal: '#257179', navy: '#29366f', blue: '#3b5dc9', sky: '#41a6f6', cyan: '#73eff7',
  white: '#f4f4f4', silver: '#94b0c2', slate: '#566c86', dusk: '#333c57',
  // Earth tones are not in Sweetie 16 but roads, wood and fur need them.
  bark: '#5a3a2e', wood: '#8a5a3b', sand: '#c98c55', straw: '#e8c170', moss: '#1d4a44', pine: '#1f5f4a',
});

/** Overlays a patch; '.' keeps what is underneath. */
function stamp(base, patch, dx, dy) {
  const out = base.map((row) => [...row]);
  patch.forEach((row, y) => [...row].forEach((ch, x) => {
    const line = out[y + dy];
    if (ch !== '.' && line && x + dx >= 0 && x + dx < line.length) line[x + dx] = ch;
  }));
  return out.map((row) => row.join(''));
}

const flip = (rows) => rows.map((row) => [...row].reverse().join(''));
const blank = (width, height) => Array.from({ length: height }, () => '.'.repeat(width));

export function paint(rows, legend) {
  const width = Math.max(...rows.map((row) => row.length));
  if (rows.some((row) => row.length !== width)) console.warn('Uneven sprite rows', rows);
  const canvas = newCanvas();
  canvas.width = width;
  canvas.height = rows.length;
  const ctx = canvas.getContext('2d');
  rows.forEach((row, y) => [...row].forEach((ch, x) => {
    if (!legend[ch]) return;
    ctx.fillStyle = legend[ch];
    ctx.fillRect(x, y, 1, 1);
  }));
  return canvas;
}

/* ---------- Characters: back view while running, front face for portraits ---------- */

// Heads are drawn in full (not mirrored) so light can fall from the top left.
const HEADS = {
  fox: [
    '...k........k...',
    '..kdk......kdk..',
    '..kdok....kOdk..',
    '.khoookkkkoOOOk.',
    '.khhooooooooOOk.',
    'khhoooooooooooOk',
    'khooooooooooooOk',
    'kooooooooooooOOk',
    'kwoooooooooooOwk',
    '.kwwOOOOOOOOOwk.',
  ],
  shiba: [
    '................',
    '..kk........kk..',
    '.kook......kOok.',
    '.koookkkkkkoOOk.',
    '.khhooooooooOOk.',
    'khhoooooooooooOk',
    'khooooooooooooOk',
    'kooooooooooooOOk',
    'kwoooooooooooOwk',
    '.kwwOOOOOOOOOwk.',
  ],
  cat: [
    '.k............k.',
    '.kk..........kk.',
    '.kok........kOk.',
    '.koookkkkkkoOOk.',
    '.khhooooooooOOk.',
    'khhoooooooooooOk',
    'khooooooooooooOk',
    'kooooooooooooOOk',
    'kOoooooooooooOOk',
    '.kOOOOOOOOOOOOk.',
  ],
};

const TORSO = [
  '..kssssssssssk..',
  '...kSSSSSSSSk...',
  '...koooooooOk...',
  '..kooooooooOOk..',
  '..kOoooooooOOk..',
  '...kOOOOOOOOk...',
];

// Stride, pass, stride, pass. From behind, the leading foot looks shorter and the trailing foot longer.
const LEGS = [
  ['....kdk..kdk....', '....kkk..kdk....', '.........kdk....', '.........kkk....'],
  ['....kdk..kdk....', '....kdk..kdk....', '....kkk..kkk....', '................'],
  ['....kdk..kdk....', '....kdk..kkk....', '....kdk.........', '....kkk.........'],
  ['....kdk..kdk....', '....kdk..kdk....', '....kkk..kkk....', '................'],
];

// Arms swing against the legs: [left, right] top rows.
const ARM_ROWS = [[11, 13], [12, 12], [13, 11], [12, 12]];
const ARM_LEFT = ['.k', 'ko', 'ko', 'kk'];
const ARM_RIGHT = ['k.', 'ok', 'ok', 'kk'];

// Tails sit nearest the camera, so they are drawn over the back. [x, y, mirrored] per frame.
const TAILS = {
  fox: {
    art: ['..kkk...', '.koook..', 'kooooOk.', 'kooooOOk', '.kooOOOk', '..kwwwwk', '...kwwk.', '....kk..'],
    frames: [[8, 12, false], [7, 12, false], [0, 12, true], [1, 12, true]],
  },
  shiba: {
    art: ['.kkk.', 'kwwhk', 'kwkok', 'kwwok', '.kkk.'],
    frames: [[10, 10, false], [10, 11, false], [10, 10, false], [10, 11, false]],
  },
  cat: {
    art: ['.kk..', 'kwwk.', 'kwok.', '.kok.', '.kok.', '.kok.', 'kook.', 'kok..', 'kk...'],
    frames: [[11, 7, false], [11, 8, false], [0, 7, true], [0, 8, true]],
  },
};

// The loose end of the scarf streams toward the camera and flutters.
const SCARF_TAIL = [['.ks', 'kSk', 'kk.'], ['ks.', 'kSk', '.kk']];

export const CHARACTERS = Object.freeze({
  fox: {
    name: '阿橘', species: '狐狸', blurb: '跑得快，认路准',
    colors: { k: PAL.ink, o: '#ef7d57', O: '#c24f33', h: '#ffae70', w: PAL.white, d: '#3d2a33', s: PAL.sky, S: PAL.blue, i: '#ffcfb0' },
  },
  shiba: {
    name: '年糕', species: '柴犬', blurb: '稳稳当当，不慌',
    colors: { k: PAL.ink, o: '#e8a256', O: '#b8733a', h: '#ffcd75', w: '#fbeed8', d: '#fbeed8', s: PAL.red, S: '#7a2745', i: '#ffcfb0' },
  },
  cat: {
    name: '煤球', species: '黑猫', blurb: '眼神好，爱抄近路',
    colors: { k: PAL.ink, o: '#454a6e', O: '#2c3050', h: '#6a7497', w: PAL.white, d: PAL.white, s: PAL.yellow, S: PAL.orange, i: '#ff9aa2' },
  },
});

function runnerRows(species, frame, pose) {
  const tail = TAILS[species];
  const [tx, ty, mirrored] = tail.frames[frame];
  const arms = pose === 'cheer' ? [8, 8] : ARM_ROWS[frame];
  let rows = blank(16, 20);
  rows = stamp(rows, LEGS[pose === 'cheer' ? 1 : frame], 0, 16);
  rows = stamp(rows, HEADS[species], 0, 0);
  rows = stamp(rows, TORSO, 0, 10);
  rows = stamp(rows, ARM_LEFT, 1, arms[0]);
  rows = stamp(rows, ARM_RIGHT, 13, arms[1]);
  if (pose !== 'hurt') rows = stamp(rows, SCARF_TAIL[frame % 2], 10, 11);
  rows = stamp(rows, mirrored ? flip(tail.art) : tail.art, tx, ty);
  return rows;
}

/** Returns canvases: run[0..3], cheer, hurt, portrait { calm, happy, sad }. */
export function buildCharacter(species) {
  const { colors } = CHARACTERS[species];
  const hurtColors = { ...colors, o: colors.h, O: colors.o, d: PAL.red };
  const faceColors = { ...colors, e: PAL.ink, g: PAL.white, n: PAL.ink, m: PAL.plum, p: '#ff9aa2', t: PAL.red, y: PAL.yellow };
  return {
    run: [0, 1, 2, 3].map((frame) => paint(runnerRows(species, frame, 'run'), colors)),
    cheer: paint(runnerRows(species, 1, 'cheer'), colors),
    hurt: paint(runnerRows(species, 0, 'hurt'), hurtColors),
    portrait: Object.fromEntries(['calm', 'happy', 'sad'].map((mood) => [mood, paint(portraitRows(species, mood), faceColors)])),
  };
}

const FACES = {
  fox: [
    '.k............k.',
    '.kdk........kdk.',
    '.kdik......kidk.',
    '.koiokkkkkkoiok.',
    'kooooooooooooook',
    'khhooooooooooOOk',
    'kooooooooooooOOk',
    'kooooooooooooOOk',
    'kwwoooooooooowwk',
    'kwwwwooooooowwwk',
    'kwwwwwwwwwwwwwwk',
    '.kwwwwwwwwwwwwk.',
    '..kwwwwwwwwwwk..',
    '...kkkkkkkkkk...',
    '...kssssssSSk...',
    '....kSSSSSSk....',
  ],
  shiba: [
    '................',
    '.kk..........kk.',
    'kiok........koik',
    'kiookkkkkkkkooik',
    'kooooooooooooook',
    'khhooooooooooOOk',
    'kooooooooooooOOk',
    'kooooooooooooOOk',
    'kwoooooooooooowk',
    'kwwwoowwwwoowwwk',
    'kwwwwwwwwwwwwwwk',
    '.kwwwwwwwwwwwwk.',
    '..kwwwwwwwwwwk..',
    '...kkkkkkkkkk...',
    '...kssssssSSk...',
    '....kSSSSSSk....',
  ],
  cat: [
    'k..............k',
    'kk............kk',
    'kik..........kik',
    'kiokkkkkkkkkkoik',
    'kooooooooooooook',
    'khhooooooooooOOk',
    'kooooooooooooOOk',
    'kooooooooooooOOk',
    'kooooooooooooOOk',
    'kooooohhhhooooOk',
    'koooohhhhhhoooOk',
    '.koooohhhhoooOk.',
    '..koooooooooOk..',
    '...kkkkkkkkkk...',
    '...kssssssSSk...',
    '....kSSSSSSk....',
  ],
};

// Eye patches are placed at columns 3 and 11; the mouth patch is centred under them.
const EYES = {
  calm: ['ge', 'ee'],
  happy: ['.e.', 'e.e'],
  sad: ['ee.', '.ee'],
};
// A black cat needs light irises or its eyes vanish into the fur.
const CAT_EYES = {
  calm: ['yk', 'yy'],
  happy: ['.y.', 'y.y'],
  sad: ['yy.', '.yk'],
};
const MOUTHS = {
  calm: ['.nn.', 'm..m', '.mm.'],
  happy: ['.nn.', 'mmmm', 'mttm', '.mm.'],
  sad: ['.nn.', '....', '.mm.', 'm..m'],
};
const CAT_MOUTHS = {
  calm: ['.pp.', '.mm.', 'm..m'],
  happy: ['.pp.', 'mmmm', 'mttm', '.mm.'],
  sad: ['.pp.', '....', '.mm.', 'm..m'],
};

function portraitRows(species, mood) {
  const eyes = (species === 'cat' ? CAT_EYES : EYES)[mood];
  let rows = FACES[species];
  rows = stamp(rows, eyes, 3, 6);
  rows = stamp(rows, mood === 'calm' ? eyes : flip(eyes), mood === 'happy' ? 10 : 11, 6);
  if (mood === 'happy') rows = stamp(rows, ['pp........pp'], 2, 8);
  rows = stamp(rows, (species === 'cat' ? CAT_MOUTHS : MOUTHS)[mood], 6, 8);
  return rows;
}

/* ---------- Props: top-down three-quarter view, drawn with their base at the bottom row ---------- */

const PROP_ART = {
  bush: {
    rows: ['..kkkk...', '.khggGk..', 'khggggGkk', 'kgggGGGGk', '.kkkkkkk.'],
    colors: { k: PAL.moss, g: PAL.green, G: PAL.teal, h: PAL.lime },
  },
  flowers: {
    rows: ['.r...y.', 'rwr.yly', '.r.g.y.', '..gg...'],
    colors: { r: PAL.red, w: PAL.yellow, y: PAL.white, l: PAL.yellow, g: PAL.teal },
  },
  rock: {
    rows: ['..kkkk..', '.khhssk.', 'khsssSSk', 'kssSSSSk', '.kkkkkk.'],
    colors: { k: PAL.ink, h: PAL.white, s: PAL.silver, S: PAL.slate },
  },
  mushroom: {
    rows: ['.kkkk.', 'krwrrk', 'krrrwk', '.kwwk.', '..kk..'],
    colors: { k: PAL.ink, r: PAL.red, w: PAL.white },
  },
  log: {
    rows: ['.kkkkkkkk.', 'kywbbbbbBk', 'kybbbbbBBk', '.kkkkkkkk.'],
    colors: { k: PAL.ink, y: PAL.straw, w: PAL.sand, b: PAL.wood, B: PAL.bark },
  },
  lamp: {
    rows: ['.kkk.', 'kyyyk', 'kyYyk', '.kkk.', '..k..', '..s..', '..s..', '..s..', '..s..', '..s..', '..s..', '.kkk.'],
    colors: { k: PAL.ink, y: PAL.yellow, Y: PAL.white, s: PAL.dusk },
  },
  lantern: {
    rows: ['..k..', '.kkk.', 'krrrk', 'kryrk', 'krrrk', '.kkk.', '..s..', '..s..', '..s..', '..s..', '.kkk.'],
    colors: { k: PAL.ink, r: PAL.red, y: PAL.yellow, s: PAL.bark },
  },
  fence: {
    rows: ['.k...k...k...', 'kwk.kwk.kwk..', 'kwkkkwkkkwkkk', 'kwbbbwbbbwbbk', 'kwkkkwkkkwkkk', 'kwk.kwk.kwk..', 'kkk.kkk.kkk..'],
    colors: { k: PAL.bark, w: PAL.straw, b: PAL.sand },
  },
  signpost: {
    rows: ['.kkkkkkk..', '.kwwwwwwk.', '.kwkkkwwwk', '.kwwwwwwk.', '.kkkkkkk..', '....kbk...', '....kbk...', '....kbk...', '....kbk...', '...kkkkk..'],
    colors: { k: PAL.ink, w: PAL.straw, b: PAL.wood },
  },
  wheat: {
    rows: ['.y...y..', 'yYy.yYy.', '.y.y.yy.', '.g.yYy.y', '.g..y.yY', 'gg.g.g.y', '.gggggg.'],
    colors: { y: PAL.yellow, Y: PAL.white, g: '#a8664a' },
  },
  snowman: {
    rows: ['..kkk..', '..kkk..', '.kkkkk.', '.kwwwk.', '.kpwpk.', '.kwowk.', 'b.krk.b', '.bkwkb.', 'kwwwwwk', 'kwwpwwk', 'kwwwwwk', '.kkkkk.'],
    colors: { k: PAL.ink, w: PAL.white, p: PAL.ink, o: PAL.orange, r: PAL.red, b: PAL.wood },
  },
  haystack: {
    rows: ['....kkkk....', '..kkyYyykk..', '.kyyyyyYyyk.', '.kyYyyyyyyk.', 'kyyyyyYyyysk', 'kyYyyyyyysSk', 'kyyyyyyysSSk', '.kkkkkkkkkk.'],
    colors: { k: PAL.bark, y: PAL.straw, Y: PAL.yellow, s: PAL.sand, S: '#a8664a' },
  },
};

// Flat details painted onto the road surface; they never block movement.
const DECAL_ART = {
  manhole: { rows: ['.kkkk.', 'kssSsk', 'kSssSk', '.kkkk.'], colors: { k: PAL.dusk, s: PAL.slate, S: '#4a5d75' } },
  puddle: { rows: ['..cccc...', '.cwccccc.', 'ccccccccc', '.ccccccc.'], colors: { c: '#8fc3d9', w: PAL.white } },
  crack: { rows: ['k....', '.k...', '.kk..', '...k.', '....k'], colors: { k: '#7d8ea3' } },
  leaf: { rows: ['.o', 'oy', 'o.'], colors: { o: PAL.orange, y: PAL.yellow } },
  pebbles: { rows: ['s..', '..s', '.s.'], colors: { s: PAL.silver } },
  ice: { rows: ['..cccccc..', '.cwwcccccc', 'cccccccc..'], colors: { c: '#b7e3f0', w: PAL.white } },
  prints: { rows: ['k..', '...', '..k', '...', 'k..'], colors: { k: '#8a9bb0' } },
  straw: { rows: ['y..', '.y.', '..y'], colors: { y: PAL.straw } },
};

export function buildDecals() {
  return Object.fromEntries(Object.entries(DECAL_ART).map(([id, { rows, colors }]) => [id, paint(rows, colors)]));
}

/* Trees are generated from shapes so they can be much bigger than the characters without
   hand-placing hundreds of pixels. The lighting rule is fixed: light from the top left. */

function seeded(seed) {
  let state = seed >>> 0;
  return () => {
    state = (Math.imul(state ^ (state >>> 15), 2246822507) + 0x9e3779b9) >>> 0;
    return state / 4294967296;
  };
}

function canvasOf(width, height) {
  const canvas = newCanvas();
  canvas.width = width;
  canvas.height = height;
  return canvas;
}

function outline(ctx, width, height, color) {
  const image = ctx.getImageData(0, 0, width, height);
  const solid = (x, y) => x >= 0 && y >= 0 && x < width && y < height && image.data[(y * width + x) * 4 + 3] > 0;
  const edge = [];
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      if (solid(x, y) && (!solid(x - 1, y) || !solid(x + 1, y) || !solid(x, y - 1) || !solid(x, y + 1))) edge.push([x, y]);
    }
  }
  ctx.fillStyle = color;
  edge.forEach(([x, y]) => ctx.fillRect(x, y, 1, 1));
}

function paintRoundTree({ radius, colors, seed }) {
  const [ink, dark, base, light, trunk, trunkDark] = colors;
  const trunkHeight = Math.round(radius * 0.6);
  const width = radius * 2 + 3;
  const height = radius * 2 + trunkHeight;
  const canvas = canvasOf(width, height);
  const ctx = canvas.getContext('2d');
  const random = seeded(seed);
  const cx = radius + 1;
  const cy = radius;
  ctx.fillStyle = trunk;
  ctx.fillRect(cx - 2, cy + radius - 4, 4, trunkHeight + 4);
  ctx.fillStyle = trunkDark;
  ctx.fillRect(cx + 1, cy + radius - 4, 1, trunkHeight + 4);
  // Foliage is a pile of clumps, drawn back (top) to front (bottom); each clump is lit from the top left.
  const r = radius;
  const clumps = [[0, -0.5, 0.58], [-0.5, -0.2, 0.52], [0.5, -0.2, 0.52], [0, 0.05, 0.62], [-0.42, 0.4, 0.5], [0.42, 0.4, 0.5]]
    .map(([x, y, size]) => [cx + x * r, cy + y * r, size * r]);
  const clumpAt = (x, y) => {
    for (let i = clumps.length - 1; i >= 0; i -= 1) {
      const [bx, by, br] = clumps[i];
      if ((x - bx) ** 2 + (y - by) ** 2 <= br * br) return i;
    }
    return -1;
  };
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const index = clumpAt(x + 0.5, y + 0.5);
      if (index < 0) continue;
      const [bx, by, br] = clumps[index];
      const rel = ((x + 0.5 - bx) * 0.6 + (y + 0.5 - by) * 0.8) / br;
      const behind = clumpAt(x + 0.5, y - 0.5);
      let color = base;
      if (behind !== -1 && behind < index) color = dark;
      else if (rel > 0.35 + random() * 0.15) color = dark;
      else if (rel < -0.55 + random() * 0.1) color = light;
      ctx.fillStyle = color;
      ctx.fillRect(x, y, 1, 1);
    }
  }
  outline(ctx, width, height, ink);
  return canvas;
}

function paintPine({ height, colors, snow, seed }) {
  const [ink, dark, base, snowLight, trunk] = colors;
  const width = Math.round(height * 0.62) | 1;
  const canvas = canvasOf(width, height);
  const ctx = canvas.getContext('2d');
  const random = seeded(seed);
  const cx = (width - 1) / 2;
  const trunkTop = height - 4;
  ctx.fillStyle = trunk;
  ctx.fillRect(Math.floor(cx) - 1, trunkTop - 1, 3, 5);
  // Three stacked tiers, each wider at the bottom.
  const tiers = [[0, 0.42, 0.45], [0.22, 0.68, 0.72], [0.45, 0.9, 1]];
  tiers.forEach(([top, bottom, spread]) => {
    const y0 = Math.round(top * trunkTop);
    const y1 = Math.round(bottom * trunkTop);
    for (let y = y0; y <= y1; y += 1) {
      const half = ((y - y0) / Math.max(1, y1 - y0)) * spread * (width / 2 - 0.5);
      for (let x = Math.round(cx - half); x <= Math.round(cx + half); x += 1) {
        const onLeft = x < cx - half * 0.25;
        let color = x > cx + half * 0.35 ? dark : base;
        if (snow && (y - y0 < 3 || (y === y1 && random() < 0.5) || (onLeft && random() < 0.3))) color = snowLight;
        else if (!snow && onLeft && random() < 0.18) color = dark;
        ctx.fillStyle = color;
        ctx.fillRect(x, y, 1, 1);
      }
    }
  });
  outline(ctx, width, height, ink);
  return canvas;
}

const HOUSE = {
  rows: [
    '.......kkkkkkkkkkkkk......',
    '......krrrrrrrrrrrrrk.....',
    '.....krrRrrrrrRrrrrrrk....',
    '....krrrrrrRrrrrrrRrrrk...',
    '...krrRrrrrrrrrrRrrrrrrk..',
    '..krrrrrrrRrrrrrrrrrRrrrk.',
    '.kRRRRRRRRRRRRRRRRRRRRRRRk',
    'kkkkkkkkkkkkkkkkkkkkkkkkkk',
    '.kwwwwwwwwwwwwwwwwwwwwwwk.',
    '.kwwkkkkwwwwwwwwwkkkkwwwk.',
    '.kwwkcckwwwkkkkwwkcckwwwk.',
    '.kwwkcckwwkddddkwkcckwwwk.',
    '.kwwkkkkwwkddddkwkkkkwwwk.',
    '.kwwwwwwwwkddydkwwwwwwwwk.',
    '.kWWWWWWWWkddddkWWWWWWWWk.',
    '.kkkkkkkkkkkkkkkkkkkkkkkk.',
  ],
  colors: { k: PAL.ink, r: PAL.red, R: PAL.plum, w: PAL.straw, W: PAL.sand, c: PAL.cyan, d: PAL.wood, y: PAL.yellow },
};

export function buildProps() {
  const props = Object.fromEntries(Object.entries(PROP_ART).map(([id, { rows, colors }]) => [id, paint(rows, colors)]));
  props.tree = paintRoundTree({ radius: 10, seed: 7, colors: [PAL.ink, PAL.teal, PAL.green, PAL.lime, PAL.wood, PAL.bark] });
  props.pine = paintPine({ height: 30, seed: 3, colors: [PAL.ink, PAL.moss, PAL.pine, PAL.white, PAL.bark] });
  props.snowpine = paintPine({ height: 30, seed: 5, snow: true, colors: [PAL.ink, PAL.moss, PAL.pine, PAL.white, PAL.bark] });
  props.house = paint(HOUSE.rows, HOUSE.colors);
  return props;
}

/* ---------- Pickups and the gatekeeper ---------- */

// A spinning coin: face, turning, edge, turning.
const COIN_FRAMES = [
  ['..kkk..', '.kYyyk.', 'kYyyyyk', 'kyyyyyk', 'kyyyysk', '.kyssk.', '..kkk..'],
  ['..kkk..', '.kYyyk.', '.kyyyk.', '.kyyyk.', '.kyysk.', '.kyssk.', '..kkk..'],
  ['...k...', '..kYk..', '..kyk..', '..kyk..', '..kyk..', '..ksk..', '...k...'],
  ['..kkk..', '.kYyyk.', '.kyyyk.', '.kyyyk.', '.kyysk.', '.kyssk.', '..kkk..'],
];

export function buildCoin() {
  return COIN_FRAMES.map((rows) => paint(rows, { k: '#8a4b2a', y: PAL.yellow, Y: PAL.white, s: PAL.orange }));
}

// Items as they appear on the supply stalls.
const ITEM_ART = {
  shield: {
    rows: ['kkkkkkkkk', 'kwcccccbk', 'kwcccccbk', 'kccccccbk', '.kccccbk.', '.kccccbk.', '..kccbk..', '...kbk...', '....k....'],
    colors: { k: PAL.ink, c: PAL.cyan, b: PAL.sky, w: PAL.white },
  },
  hourglass: {
    rows: ['kkkkkkkkk', '.kwwwwwk.', '..kyyyk..', '...kyk...', '...kwk...', '..kwywk..', '.kwyyywk.', 'kkkkkkkkk'],
    colors: { k: PAL.bark, w: PAL.silver, y: PAL.yellow },
  },
};

export function buildItemIcons() {
  return Object.fromEntries(Object.entries(ITEM_ART).map(([id, { rows, colors }]) => [id, paint(rows, colors)]));
}

// Doctor Owl wears a mortarboard and sits on a book. Left halves are mirrored; details are stamped after.
// 狐狸勇士版：背旗的小兵。正面朝下迎着玩家，旗杆由渲染器另画。
const SOLDIER_ROWS = {
  idle: [
    '....kkkkkk....',
    '...khhhhhhk...',
    '..khhHHHHhhk..',
    '..khffffffhk..',
    '..kfkffffkfk..',
    '..kffffffffk..',
    '.kkaaaaaaaakk.',
    'kfkaAAAAAAakfk',
    'kfkaAAAAAAakfk',
    '.kkaaaaaaaakk.',
    '..kaakkkkaak..',
    '..kbbk..kbbk..',
    '..kkkk..kkkk..',
  ],
  step: [
    '....kkkkkk....',
    '...khhhhhhk...',
    '..khhHHHHhhk..',
    '..khffffffhk..',
    '..kfkffffkfk..',
    '..kffffffffk..',
    '.kkaaaaaaaakk.',
    'kfkaAAAAAAakfk',
    'kfkaAAAAAAakfk',
    '.kkaaaaaaaakk.',
    '..kaakkkkaak..',
    '.kbbk....kbbk.',
    '.kkkk....kkkk.',
  ],
  down: [
    '..............',
    '..............',
    '..............',
    '..............',
    '..............',
    '..............',
    '.kkkkkkkkkkkk.',
    'khhhffxfxaaaak',
    'khHhffffaAAabk',
    'khhhffxfxaaaak',
    '.kkkkkkkkkkkk.',
    '..............',
    '..............',
  ],
};
export const SOLDIER = Object.freeze({ width: 14, height: 13 });
export const SOLDIER_TONES = Object.freeze({
  town: [PAL.blue, PAL.sky], snow: [PAL.teal, PAL.cyan], dusk: [PAL.plum, PAL.red], forest: [PAL.pine, PAL.green],
  clone: [PAL.dusk, PAL.plum],
});
export function buildSoldier(tone) {
  const [dark, light] = SOLDIER_TONES[tone] ?? SOLDIER_TONES.town;
  const legend = { k: PAL.ink, h: PAL.slate, H: PAL.silver, f: PAL.sand, a: dark, A: light, b: PAL.bark, x: PAL.red };
  return Object.fromEntries(Object.entries(SOLDIER_ROWS).map(([pose, rows]) => [pose, paint(rows, legend)]));
}

const OWL_HALF = [
  '....kkkkkkkk',
  '..kkmmmmmmmm',
  'kkmmmmmmmmmm',
  '..kkmmmmmmmm',
  '....kkkMMMMM',
  '...kkbbbbbbb',
  '..kbbbbbbbbb',
  '.kbbbbbbbbbb',
  '.kbbkkkkkbbb',
  'kbbkwwwwwkkk',
  'kbbkwwyyykbb',
  'kbbkwyypykbb',
  'kbbkwyyyykbb',
  'kbbbkkkkkbbb',
  'kBbbbbbbbbbo',
  'kBbbbccccccc',
  'kBBbccCccccc',
  'kBBbcccccCcc',
  'kBBbccCccccc',
  '.kBbcccccCcc',
  '.kBBbccccccc',
  '..kBBbbbbbbb',
  '...kkkoookkk',
  '..krrrrrrrrr',
  '..krssssssss',
  '..kkkkkkkkkk',
];
const OWL_COLORS = {
  k: PAL.ink, b: PAL.wood, B: PAL.bark, c: PAL.straw, C: PAL.sand, w: PAL.white, y: PAL.yellow, p: PAL.ink,
  o: PAL.orange, m: PAL.dusk, M: PAL.navy, r: PAL.red, s: PAL.white, t: PAL.yellow, x: PAL.red,
};

function owlRows(pose) {
  let rows = OWL_HALF.map((half) => half + [...half].reverse().join(''));
  // Tassel hangs off the right corner of the board.
  rows = stamp(rows, ['t', 't', 't', 'tt'], 21, 3);
  if (pose === 'blink') rows = stamp(rows, ['kkkkk', 'bbbbb', 'kkkkk'], 4, 10).map((row) => row);
  if (pose === 'blink') rows = stamp(rows, ['kkkkk', 'bbbbb', 'kkkkk'], 15, 10);
  if (pose === 'hit') {
    rows = stamp(rows, ['x...x', '.x.x.', '..x..', '.x.x.', 'x...x'], 4, 9);
    rows = stamp(rows, ['x...x', '.x.x.', '..x..', '.x.x.', 'x...x'], 15, 9);
  }
  if (pose === 'laugh') {
    rows = stamp(rows, ['.....', 'wwwww', 'k...k', '.kkk.', '.....'], 4, 9);
    rows = stamp(rows, ['.....', 'wwwww', 'k...k', '.kkk.', '.....'], 15, 9);
    rows = stamp(rows, ['oooo', 'orro', '.oo.'], 10, 13);
  }
  return rows;
}

export function buildOwl() {
  return Object.fromEntries(['idle', 'blink', 'hit', 'laugh'].map((pose) => [pose, paint(owlRows(pose), OWL_COLORS)]));
}

// The Mirror Imp is a hand mirror on a little stand with a face in the glass. Left halves are mirrored.
const MIRROR_HALF = [
  '.......kkkkk',
  '.....kkyyyyy',
  '....kyyGGGGG',
  '...kyGkkkkkk',
  '..kyGksSssss',
  '..kyksSsssss',
  '.kyksSssssss',
  '.kyksSssssss',
  '.kykssssssss',
  '.kyksssskkks',
  '.kyksssskwks',
  '.kyksssskkks',
  '.kykssssssss',
  '.kykssssssss',
  '.kyksssssskk',
  '.kykssssssss',
  '.kykssssssss',
  '..kyksssssss',
  '..kyksssssss',
  '...kykkkkkkk',
  '....kyyyyyyy',
  '.....kkkkkyy',
  '.........kBB',
  '.........kBB',
  '......kkkBBB',
  '.....kkkkkkk',
];
const MIRROR_COLORS = { k: PAL.ink, y: PAL.yellow, G: PAL.straw, s: PAL.sky, S: PAL.cyan, w: PAL.white, B: PAL.bark, x: PAL.white, r: PAL.red };

function mirrorRows(pose) {
  let rows = MIRROR_HALF.map((half) => half + [...half].reverse().join(''));
  if (pose === 'blink') rows = stamp(stamp(rows, ['sss', 'kkk', 'sss'], 8, 9), ['sss', 'kkk', 'sss'], 13, 9);
  if (pose === 'hit') rows = stamp(rows, ['....x', '...x.', '..x..', '.xx..', 'x..x.', '....x'], 14, 4);
  if (pose === 'laugh') {
    rows = stamp(stamp(rows, ['.k.', 'k.k', 'sss'], 8, 9), ['.k.', 'k.k', 'sss'], 13, 9);
    rows = stamp(rows, ['kkkk', 'krrk', '.kk.'], 10, 14);
  }
  return rows;
}

export function buildMirror() {
  return Object.fromEntries(['idle', 'blink', 'hit', 'laugh'].map((pose) => [pose, paint(mirrorRows(pose), MIRROR_COLORS)]));
}

// The Bookworm wears round glasses and pokes out of an open book.
const BOOKWORM_HALF = [
  '............',
  '........kkkk',
  '......kkgggg',
  '.....kggggGG',
  '....kggggggg',
  '....kggkkkkk',
  '...kgggkwwek',
  '...kgggkwwwk',
  '...kggggkkkk',
  '...kgggggggg',
  '...kggggggrr',
  '....kggggggg',
  '.....kgggggg',
  '......kGgggg',
  '.....kgggggg',
  '....kggggGgg',
  '...kgggggggg',
  '.kkkkkkkkkkk',
  'kwwwwwwwwwkB',
  'kwmmmmmmwwkB',
  'kwwwwwwwwwkB',
  'kwmmmmmwwwkB',
  'kwwwwwwwwwkB',
  'kkkkkkkkkkkB',
  '.krrrrrrrrrr',
  '.kkkkkkkkkkk',
];
const BOOKWORM_COLORS = { k: PAL.ink, g: PAL.green, G: PAL.lime, w: PAL.white, e: PAL.ink, r: PAL.red, m: PAL.silver, B: PAL.bark, x: PAL.red };

function bookwormRows(pose) {
  let rows = BOOKWORM_HALF.map((half) => half + [...half].reverse().join(''));
  if (pose === 'blink') rows = stamp(stamp(rows, ['www', 'kkk'], 8, 6), ['www', 'kkk'], 13, 6);
  if (pose === 'hit') rows = stamp(stamp(rows, ['x.x', '.x.'], 8, 6), ['x.x', '.x.'], 13, 6);
  if (pose === 'laugh') {
    rows = stamp(stamp(rows, ['.k.', 'k.k'], 8, 6), ['.k.', 'k.k'], 13, 6);
    rows = stamp(rows, ['krrk', '.kk.'], 10, 10);
  }
  return rows;
}

export function buildBookworm() {
  return Object.fromEntries(['idle', 'blink', 'hit', 'laugh'].map((pose) => [pose, paint(bookwormRows(pose), BOOKWORM_COLORS)]));
}

/** Pixel rows for tests and the sprite preview page. */
export const GATEKEEPER_ROWS = { owl: owlRows, mirror: mirrorRows, bookworm: bookwormRows };

/* ---------- Biomes: each word bank travels through its own place ---------- */

export const BIOMES = Object.freeze({
  town: {
    label: '小镇清晨', ground: ['#38b764', '#2f9e58', '#a7f070'], road: ['#a3b3c2', '#91a2b4', '#7d8ea3', '#bccad6'],
    roadStyle: 'cobble', edge: PAL.slate, night: false, decals: [['manhole', 1], ['puddle', 2], ['crack', 3], ['leaf', 1]],
    props: [['tree', 4], ['house', 2], ['lamp', 2], ['fence', 2], ['flowers', 4], ['bush', 3], ['signpost', 1]],
  },
  forest: {
    label: '林间小路', ground: ['#257179', '#1f6470', '#38b764'], road: ['#b07a4f', '#8a5a3b', '#6b4430', '#d9a066'],
    roadStyle: 'dirt', edge: PAL.bark, night: false, decals: [['leaf', 4], ['pebbles', 3], ['puddle', 1]],
    props: [['pine', 6], ['tree', 2], ['rock', 2], ['mushroom', 2], ['log', 1], ['bush', 2], ['flowers', 1]],
  },
  snow: {
    label: '雪夜山道', ground: ['#dfe8f0', '#c3d3e2', '#f4f4f4'], road: ['#7c8fa8', '#667a94', '#566c86', '#94b0c2'],
    roadStyle: 'snow', edge: PAL.dusk, night: true, decals: [['ice', 3], ['prints', 3], ['pebbles', 1]],
    props: [['snowpine', 6], ['lantern', 3], ['rock', 2], ['snowman', 1], ['fence', 1]],
  },
  dusk: {
    label: '黄昏麦田', groundStyle: 'field', ground: ['#e0a458', '#c98c55', '#ffcd75'], road: ['#a8664a', '#8a5a3b', '#6b4430', '#e8c170'],
    roadStyle: 'dirt', edge: PAL.bark, night: false, decals: [['straw', 4], ['pebbles', 2], ['leaf', 1]],
    props: [['wheat', 7], ['haystack', 2], ['tree', 2], ['fence', 2], ['signpost', 1], ['bush', 1]],
  },
});

export const BANK_BIOME = Object.freeze({
  everyday: 'town', travel: 'forest', challenge: 'snow',
  kaoyan: 'town', cet4: 'town', cet6: 'snow', ielts: 'dusk', toefl: 'forest', mixed: 'dusk',
});
