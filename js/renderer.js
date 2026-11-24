import { newCanvas } from './canvas-factory.js';
import { BIOMES, PAL, buildBookworm, buildCharacter, buildCoin, buildDecals, buildItemIcons, buildMirror, buildOwl, buildProps, buildSoldier, SOLDIER, SOLDIER_TONES } from './sprites.js';
import { GATEKEEPER_INFO } from './climb.js';
import { tr } from './i18n.js';
import { MAX_PLOTS, plotRect } from './farm.js';
import { alpha, mix, buildSoftCharacter, buildSoftCoin, buildSoftDecals, buildSoftGround, buildSoftItemIcons, buildSoftKeepers, buildSoftProps, roundRect } from './soft-art.js';

/** The world is drawn on a 240-pixel-wide canvas and scaled up without smoothing. */
export const ART_WIDTH = 240;
export const FONT_FAMILY = '"Fusion Pixel 12px Proportional Simplified Chinese"';
const SOFT_FONT = '"PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", "Noto Sans CJK SC", "Helvetica Neue", Arial, sans-serif';
/** Art styles: chunky pixels scaled up, or smooth shapes painted at screen resolution. */
// B 站参赛版只留像素画风。
export const ART_STYLES = Object.freeze(['pixel']);
export const GATE = Object.freeze({ boardHeight: 16, postHeight: 12, height: 28 });
export const FORK = Object.freeze({ boardHeight: 30, postHeight: 10, height: 40 });
export const STALL = Object.freeze({ awning: 7, height: 28 });
export const OWL = Object.freeze({ width: 24, height: 26 });
export const COIN_SIZE = 7;
export const RUNNER = Object.freeze({ width: 16, height: 20, hitbox: { dx: 4, dy: 8, width: 8, height: 9 } });
const TILE = 64;
const SEGMENT = 18;
const BIG_PROPS = new Set(['house', 'tree', 'pine', 'snowpine']);

function makeCanvas(width, height) {
  const canvas = newCanvas();
  canvas.width = width;
  canvas.height = height;
  return canvas;
}

function mulberry32(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const hash = (...values) => values.reduce((acc, value) => Math.imul(acc ^ (value >>> 0), 2654435761) >>> 0, 2166136261);

export function roadFor(width) {
  const left = Math.round(width * 0.13);
  return { left, width: width - left * 2 };
}

/**
 * Breaks a door label into lines for which `fits(line)` holds. Expressions break between words or after a
 * hyphen; a single word wider than the door (a long German compound, a Chinese gloss) is cut into even pieces.
 */
export function wrapLabel(content, fits) {
  const lines = [];
  let line = '';
  const pieces = content.split(/\s+/).filter(Boolean).flatMap((word) => word.split(/(?<=-)(?=.)/).map((part, i) => ({ part, glued: i > 0 })));
  for (const { part, glued } of pieces) {
    const joined = !line ? part : glued ? line + part : `${line} ${part}`;
    if (fits(joined)) {
      line = joined;
      continue;
    }
    if (line) lines.push(line);
    const pieces = cutWord(part, fits);
    lines.push(...pieces.slice(0, -1));
    line = pieces.at(-1);
  }
  if (line) lines.push(line);
  return lines;
}

/**
 * Cuts a word into the fewest even pieces that fit, hyphenated unless it is Chinese. Even pieces read better
 * at speed than a full line followed by a stub ("environme" / "nt").
 */
function cutWord(word, fits) {
  const characters = [...word];
  const mark = /\p{Script=Han}/u.test(word) ? '' : '-';
  for (let count = 1; count <= characters.length; count += 1) {
    const length = Math.ceil(characters.length / count);
    const pieces = [];
    for (let at = 0; at < characters.length; at += length) pieces.push(characters.slice(at, at + length).join(''));
    const lines = pieces.map((piece, index) => (index < pieces.length - 1 ? piece + mark : piece));
    if (lines.every(fits)) return lines;
  }
  return characters;
}

/**
 * Picks a door label's size and lines, given `fitsAt(size)` for one line: a single line while it stays at
 * 10px or more, then the largest size that needs only two lines, and only then as many 8px lines as it takes.
 */
export function layoutLabel(content, fitsAt) {
  for (let size = 12; size >= 10; size -= 1) if (fitsAt(size)(content)) return { size, lines: [content] };
  for (let size = 12; size >= 8; size -= 1) {
    const lines = wrapLabel(content, fitsAt(size));
    if (lines.length <= 2) return { size, lines };
  }
  return { size: 8, lines: wrapLabel(content, fitsAt(8)) };
}

/* ---------- Ground: one seamless strip per biome, scrolled vertically ---------- */

function tuft(ctx, x, y, color) {
  ctx.fillStyle = color;
  for (const offset of [0, -TILE]) {
    ctx.fillRect(x, y + offset, 1, 2);
    ctx.fillRect(x + 2, y + offset, 1, 2);
    ctx.fillRect(x + 1, y + 1 + offset, 1, 2);
  }
}

function speck(ctx, x, y, color, width = 1, height = 1) {
  ctx.fillStyle = color;
  ctx.fillRect(x, y, width, height);
  if (y + height > TILE) ctx.fillRect(x, y - TILE, width, height);
}

function buildGround(biome, width) {
  const road = roadFor(width);
  const canvas = makeCanvas(width, TILE);
  const ctx = canvas.getContext('2d');
  const random = mulberry32(hash(width, biome.label.length, biome.ground[0].charCodeAt(1)));
  const [grass, grassDark, grassLight] = biome.ground;
  const [roadBase, roadMid, roadDark, roadLight] = biome.road;
  ctx.fillStyle = grass;
  ctx.fillRect(0, 0, width, TILE);
  if (biome.groundStyle === 'field') {
    // Ploughed furrows either side of the road.
    for (let y = 0; y < TILE; y += 4) {
      ctx.fillStyle = grassDark;
      ctx.fillRect(0, y, road.left, 1);
      ctx.fillRect(road.left + road.width, y, width - road.left - road.width, 1);
    }
  }
  for (let i = 0; i < (width * TILE) / 30; i += 1) {
    const x = Math.floor(random() * width);
    if (x > road.left - 4 && x < road.left + road.width + 1) continue;
    tuft(ctx, x, Math.floor(random() * TILE), random() < 0.62 ? grassDark : grassLight);
  }

  ctx.fillStyle = roadBase;
  ctx.fillRect(road.left, 0, road.width, TILE);
  if (biome.roadStyle === 'cobble') {
    // Low-contrast joints: the road should read as texture, not compete with the signs.
    for (let row = 0; row < TILE / 4; row += 1) {
      const shift = row % 2 ? 4 : 0;
      ctx.fillStyle = roadMid;
      ctx.fillRect(road.left, row * 4 + 3, road.width, 1);
      for (let x = road.left - shift; x < road.left + road.width; x += 8) {
        const left = Math.max(road.left, x);
        const right = Math.min(road.left + road.width, x + 8);
        if (right - left < 2) continue;
        ctx.fillStyle = roadMid;
        ctx.fillRect(right - 1, row * 4, 1, 3);
        const roll = random();
        if (roll < 0.1) {
          ctx.fillStyle = roadDark;
          ctx.fillRect(left + 1, row * 4 + 1, Math.max(1, right - left - 3), 1);
        } else if (roll < 0.35) {
          ctx.fillStyle = roadLight;
          ctx.fillRect(left, row * 4, 2, 1);
        }
      }
    }
  } else {
    const ruts = [0.3, 0.7].map((share) => Math.round(road.left + road.width * share));
    ruts.forEach((x) => {
      ctx.fillStyle = roadMid;
      ctx.fillRect(x - 2, 0, 5, TILE);
      ctx.fillStyle = roadDark;
      ctx.fillRect(x - 1, 0, 3, TILE);
    });
    for (let i = 0; i < (road.width * TILE) / 22; i += 1) {
      const x = road.left + 1 + Math.floor(random() * (road.width - 2));
      const y = Math.floor(random() * TILE);
      speck(ctx, x, y, random() < 0.5 ? roadLight : roadMid, random() < 0.2 ? 2 : 1, 1);
    }
  }
  // Verge: a darker rim and a ragged grass fringe make the road read as sunken.
  ctx.fillStyle = biome.edge;
  ctx.fillRect(road.left, 0, 1, TILE);
  ctx.fillRect(road.left + road.width - 1, 0, 1, TILE);
  for (let y = 0; y < TILE; y += 3) {
    ctx.fillStyle = grassDark;
    if (random() < 0.5) ctx.fillRect(road.left - 1, y, 2, 2);
    if (random() < 0.5) ctx.fillRect(road.left + road.width - 1, y, 2, 2);
  }
  return canvas;
}

/** One small canvas measures every label, instead of a throwaway canvas per label. */
let measurer = null;
function measureContext() {
  if (!measurer) measurer = makeCanvas(1, 1).getContext('2d');
  return measurer;
}

/* ---------- Text: pixel font rendered once at screen resolution, thresholded so edges stay crisp ---------- */

/**
 * Pixel-style text is drawn at `density` screen pixels per art pixel, so even small or shrunk labels stay
 * legible on phones instead of being upscaled from a 240px-wide canvas. Sizes are in art pixels.
 */
const pixelFont = (size, density) => `${size * density}px ${FONT_FAMILY}, "PingFang SC", "Microsoft YaHei", sans-serif`;
const softFont = (size) => `600 ${size}px ${SOFT_FONT}`;

/** The art-pixel width renderText or renderSoftText would give `text`, without drawing it. */
function textWidth(text, size, density, soft) {
  const measure = measureContext();
  measure.font = soft ? softFont(size) : pixelFont(size, density);
  const width = Math.ceil(measure.measureText(text).width);
  return soft ? Math.ceil((width + 4) * density) / density : (width + Math.ceil(2 * density) * 2) / density;
}

function renderText(text, color, outline, size = 12, density = 1) {
  const font = pixelFont(size, density);
  const measure = measureContext();
  measure.font = font;
  const pad = Math.ceil(2 * density);
  const width = Math.ceil(measure.measureText(text).width) + pad * 2;
  const height = Math.ceil(Math.max(18, size * 1.5) * density);
  const canvas = makeCanvas(width, height);
  const ctx = canvas.getContext('2d');
  ctx.font = font;
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#fff';
  ctx.fillText(text, pad, height / 2);
  const image = ctx.getImageData(0, 0, width, height);
  const hex = (value) => [1, 3, 5].map((start) => parseInt(value.slice(start, start + 2), 16));
  const [r, g, b] = hex(color);
  let top = height;
  let bottom = -1;
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const at = (y * width + x) * 4;
      if (image.data[at + 3] >= 110) {
        [image.data[at], image.data[at + 1], image.data[at + 2], image.data[at + 3]] = [r, g, b, 255];
        top = Math.min(top, y);
        bottom = Math.max(bottom, y);
      } else image.data[at + 3] = 0;
    }
  }
  ctx.putImageData(image, 0, 0);
  let result = canvas;
  if (outline && bottom >= 0) {
    // A one-art-pixel ring: the ink silhouette tinted and stamped around itself, then the ink on top.
    const ring = Math.max(1, Math.round(density));
    const tint = makeCanvas(width, height);
    const tintCtx = tint.getContext('2d');
    tintCtx.drawImage(canvas, 0, 0);
    tintCtx.globalCompositeOperation = 'source-in';
    tintCtx.fillStyle = outline;
    tintCtx.fillRect(0, 0, width, height);
    result = makeCanvas(width, height);
    const out = result.getContext('2d');
    for (let dy = -ring; dy <= ring; dy += 1) for (let dx = -ring; dx <= ring; dx += 1) out.drawImage(tint, dx, dy);
    out.drawImage(canvas, 0, 0);
    top = Math.max(0, top - ring);
    bottom = Math.min(height - 1, bottom + ring);
  }
  if (bottom < 0) { top = 0; bottom = height - 1; }
  // Crop to the ink so every label can be centred on what the eye actually sees.
  const cropped = makeCanvas(width, bottom - top + 1);
  cropped.getContext('2d').drawImage(result, 0, -top);
  return Object.assign(cropped, { aw: width / density, ah: cropped.height / density, ox: 0, oy: 0, cw: width / density, ch: cropped.height / density });
}

/** Smooth text for the soft style: drawn at screen resolution, sized in art pixels like every soft sprite. */
function renderSoftText(text, color, outline, size, density) {
  const font = softFont(size);
  const measure = measureContext();
  measure.font = font;
  const width = Math.ceil(measure.measureText(text).width) + 4;
  const height = Math.ceil(size * 1.6);
  const canvas = makeCanvas(Math.ceil(width * density), Math.ceil(height * density));
  const ctx = canvas.getContext('2d');
  ctx.setTransform(density, 0, 0, density, 0, 0);
  ctx.font = font;
  ctx.textBaseline = 'middle';
  if (outline) {
    ctx.lineJoin = 'round';
    ctx.lineWidth = 2;
    ctx.strokeStyle = outline;
    ctx.strokeText(text, 2, height / 2);
  }
  ctx.fillStyle = color;
  ctx.fillText(text, 2, height / 2);
  // Crop to the ink, as the pixel text does, so labels centre on what the eye sees.
  const image = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
  let top = -1;
  let bottom = -1;
  for (let y = 0; y < canvas.height; y += 1) {
    for (let x = 3; x < canvas.width * 4; x += 4) {
      if (image[y * canvas.width * 4 + x] > 40) { if (top < 0) top = y; bottom = y; break; }
    }
  }
  if (top < 0) { top = 0; bottom = canvas.height - 1; }
  const cropped = makeCanvas(canvas.width, bottom - top + 1);
  cropped.getContext('2d').drawImage(canvas, 0, -top);
  return Object.assign(cropped, { aw: canvas.width / density, ah: cropped.height / density, ox: 0, oy: 0, cw: canvas.width / density, ch: cropped.height / density });
}

/* ---------- Renderer ---------- */

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  // Every gatekeeper shares the owl's size, poses and place at the top of the road.
  const pixel = {
    props: buildProps(), decals: buildDecals(), coins: buildCoin(), itemIcons: buildItemIcons(),
    keepers: { owl: buildOwl(), mirror: buildMirror(), bookworm: buildBookworm() }, characters: new Map(),
  };
  let softArt = null;
  const soldiers = new Map();
  const soldierArt = (tone) => { if (!soldiers.has(tone)) soldiers.set(tone, buildSoldier(tone)); return soldiers.get(tone); };
  const grounds = new Map();
  const texts = new Map();
  const layouts = new Map();
  const view = { width: ART_WIDTH, height: 300, style: 'pixel', density: 1 };
  const isSoft = () => view.style === 'soft';
  // Soft sprites are painted once at a whole-number density and scaled to the screen from there.
  const spriteDensity = () => Math.min(6, Math.max(2, Math.ceil(view.density)));
  function art() {
    if (!isSoft()) return pixel;
    const density = spriteDensity();
    if (softArt?.density !== density) {
      softArt = {
        density, props: buildSoftProps(pixel.props, density), decals: buildSoftDecals(pixel.decals, density), coins: buildSoftCoin(density),
        itemIcons: buildSoftItemIcons(density), keepers: buildSoftKeepers(density), characters: new Map(),
      };
    }
    return softArt;
  }
  // Soft sprites carry their footprint in art pixels (aw/ah) and a margin (ox/oy) for fur that spills over it.
  const W = (image) => image.aw ?? image.width;
  const H = (image) => image.ah ?? image.height;
  const at = (value) => (isSoft() ? value : Math.round(value));
  function blit(image, x, y) {
    if (image.aw === undefined) ctx.drawImage(image, x, y);
    else ctx.drawImage(image, x - image.ox, y - image.oy, image.cw, image.ch);
  }

  function characterArt(species) {
    const set = art();
    if (!set.characters.has(species)) set.characters.set(species, isSoft() ? buildSoftCharacter(species, set.density) : buildCharacter(species));
    return set.characters.get(species);
  }

  function text(label, color = PAL.ink, outline = null, size = 12) {
    const key = `${label}|${color}|${outline}|${size}`;
    if (!texts.has(key)) texts.set(key, isSoft() ? renderSoftText(label, color, outline, size, spriteDensity()) : renderText(label, color, outline, size, view.density));
    return texts.get(key);
  }

  function ground(biomeId) {
    const key = `${biomeId}|${view.width}|${view.style}|${spriteDensity()}`;
    if (!grounds.has(key)) {
      if (grounds.size > 8) grounds.clear();
      grounds.set(key, isSoft()
        ? buildSoftGround(biomeId, BIOMES[biomeId], view.width, roadFor(view.width), spriteDensity())
        : buildGround(BIOMES[biomeId], view.width));
    }
    return grounds.get(key);
  }

  function applySize() {
    // Both styles paint at screen resolution: pixel sprites scale up unsmoothed, text is drawn sharp.
    const density = view.density;
    canvas.width = Math.round(view.width * density);
    canvas.height = Math.round(view.height * density);
    ctx.imageSmoothingEnabled = isSoft();
    if (isSoft()) ctx.imageSmoothingQuality = 'high';
  }

  /** `density` is screen pixels per art pixel. */
  function resize(width, height, density = view.density) {
    const before = view.density;
    view.width = width;
    view.height = height;
    view.density = Math.max(1, Math.min(8, density || 1));
    if (view.density !== before) { texts.clear(); layouts.clear(); }
    applySize();
  }

  function setStyle(style) {
    const next = ART_STYLES.includes(style) ? style : 'pixel';
    if (next === view.style) return;
    view.style = next;
    texts.clear();
    layouts.clear();
    applySize();
  }

  /** Scenery is procedural but deterministic: the same stretch of road always holds the same props. */
  function propsInView(biomeId, distance) {
    const biome = BIOMES[biomeId];
    const road = roadFor(view.width);
    const total = biome.props.reduce((sum, [, weight]) => sum + weight, 0);
    const pick = (random) => {
      let roll = random() * total;
      for (const [id, weight] of biome.props) { roll -= weight; if (roll <= 0) return id; }
      return biome.props[0][0];
    };
    const slot = (segment, side) => {
      const random = mulberry32(hash(segment, side, biomeId.length));
      if (random() > 0.62) return null;
      return { id: pick(random), random };
    };
    const found = [];
    const first = Math.floor((distance - view.height - 40) / SEGMENT);
    const last = Math.ceil((distance + 40) / SEGMENT);
    for (let segment = first; segment <= last; segment += 1) {
      for (const side of [0, 1]) {
        const current = slot(segment, side);
        if (!current) continue;
        const previous = slot(segment - 1, side);
        if (previous && BIG_PROPS.has(previous.id) && BIG_PROPS.has(current.id)) continue;
        const sprite = art().props[current.id];
        const room = road.left - W(sprite) - 2;
        const x = side === 0
          ? Math.round(Math.max(-W(sprite) / 3, current.random() * room))
          : Math.round(road.left + road.width + 2 + current.random() * Math.max(0, room));
        const baseY = at(distance - segment * SEGMENT);
        found.push({ sprite, id: current.id, x, y: baseY - H(sprite), baseY });
      }
    }
    return found;
  }

  function drawDecals(biomeId, distance) {
    const biome = BIOMES[biomeId];
    const road = roadFor(view.width);
    const total = biome.decals.reduce((sum, [, weight]) => sum + weight, 0);
    const spacing = 26;
    const first = Math.floor((distance - view.height - 10) / spacing);
    const last = Math.ceil((distance + 10) / spacing);
    for (let segment = first; segment <= last; segment += 1) {
      const random = mulberry32(hash(segment, 7, biomeId.length));
      if (random() > 0.55) continue;
      let roll = random() * total;
      const id = biome.decals.find(([, weight]) => (roll -= weight) <= 0)?.[0] ?? biome.decals[0][0];
      const sprite = art().decals[id];
      const x = Math.round(road.left + 3 + random() * (road.width - W(sprite) - 6));
      blit(sprite, x, at(distance - segment * spacing - H(sprite)));
    }
  }

  function drawGate(gate, row, time, fogLine, bearer = null) {
    const { width, state } = gate;
    const x = gate.x + (row.offsetX ?? 0);
    const y = row.y;
    // In fog a sign only shows dots until it is close enough to read.
    const hidden = fogLine && y + GATE.boardHeight < fogLine && state === 'idle';
    const content = hidden ? '· · ·' : gate.text;
    const color = state === 'hit-bad' ? PAL.white : hidden ? PAL.slate : PAL.ink;
    // Long compounds and expressions wrap inside their own door, never over a neighbour.
    const key = `${content}|${width}`;
    if (!layouts.has(key)) {
      const density = isSoft() ? spriteDensity() : view.density;
      layouts.set(key, layoutLabel(content, (size) => (line) => textWidth(line, size, density, isSoft()) <= width - 6));
    }
    const { size, lines } = layouts.get(key);
    const labels = lines.map((line) => text(line, color, null, size));
    const textHeight = labels.reduce((sum, item) => sum + H(item), 0) + (labels.length - 1) * 2;
    const boardHeight = Math.max(GATE.boardHeight, textHeight + 6);
    const boardWidth = width;
    const left = at(x);
    const shake = state === 'hit-bad' && gate.stateT < 0.3 ? Math.round(Math.sin(gate.stateT * 90) * 2) : 0;
    const lift = state === 'hit-good' ? at(Math.min(1, gate.stateT / 0.35) * -6) : 0;
    const top = at(y) + lift - (boardHeight - GATE.boardHeight);
    ctx.save();
    ctx.globalAlpha = gate.alpha ?? 1;
    if (isSoft()) {
      drawSoftGate(gate, { x, y: at(y), top, left: left + shake, boardWidth, boardHeight, time });
      let lineY = top + 2 + (boardHeight - 5 - textHeight) / 2;
      for (const line of labels) {
        blit(line, left + boardWidth / 2 - W(line) / 2 + shake, lineY);
        lineY += H(line) + 2;
      }
      ctx.restore();
      return;
    }

    // 狐狸勇士版：牌子是小兵背上的旗，一根旗杆斜着插回他背上；没有门柱和门洞。
    const postTop = Math.round(y) + GATE.boardHeight - 2;
    if (bearer) {
      const fromX = Math.round(x + width / 2);
      const toX = Math.round(bearer.x + Math.sign(fromX - bearer.x) * 7);
      const toY = Math.round(bearer.y + 8);
      const steps = Math.max(1, Math.abs(toX - fromX), Math.abs(toY - postTop));
      for (let i = 0; i <= steps; i += 1) {
        const px = Math.round(fromX + (toX - fromX) * (i / steps));
        const py = Math.round(postTop + (toY - postTop) * (i / steps));
        ctx.fillStyle = PAL.ink;
        ctx.fillRect(px - 1, py, 3, 2);
        ctx.fillStyle = PAL.straw;
        ctx.fillRect(px, py, 1, 1);
      }
    }
    for (const px of bearer ? [] : [x + 1, x + width - 4]) {
      ctx.fillStyle = PAL.ink;
      ctx.fillRect(px - 1, postTop, 5, GATE.postHeight + 2);
      ctx.fillStyle = PAL.wood;
      ctx.fillRect(px, postTop, 3, GATE.postHeight + 1);
      ctx.fillStyle = PAL.sand;
      ctx.fillRect(px, postTop, 1, GATE.postHeight + 1);
    }
    if (!bearer) {
      // The opening shimmers so it reads as a doorway rather than a wall.
      const glow = state === 'hit-good' || state === 'reveal' ? PAL.lime : PAL.cyan;
      ctx.globalAlpha = (gate.alpha ?? 1) * (state === 'reveal' ? 0.55 : 0.2);
      ctx.fillStyle = glow;
      ctx.fillRect(x + 4, postTop + 1, width - 8, GATE.postHeight);
      ctx.globalAlpha = (gate.alpha ?? 1) * 0.35;
      const band = Math.floor((time * 18 + x) % GATE.postHeight);
      ctx.fillStyle = PAL.white;
      ctx.fillRect(x + 4, postTop + 1 + band, width - 8, 1);
      ctx.globalAlpha = gate.alpha ?? 1;
    }

    // Sign board: ink rim, wooden frame, white face.
    const fill = state === 'hit-good' || state === 'reveal' ? PAL.lime : state === 'hit-bad' ? PAL.red : PAL.white;
    const blink = state === 'reveal' && Math.floor(time * 6) % 2 === 0;
    const bx = left + shake;
    ctx.fillStyle = blink ? PAL.lime : PAL.ink;
    ctx.fillRect(bx, top, boardWidth, boardHeight);
    ctx.fillStyle = state === 'reveal' ? PAL.green : bearer ? bearer.colors[1] : PAL.wood;
    ctx.fillRect(bx + 1, top + 1, boardWidth - 2, boardHeight - 2);
    ctx.fillStyle = state === 'reveal' ? PAL.teal : bearer ? bearer.colors[0] : PAL.bark;
    ctx.fillRect(bx + 1, top + boardHeight - 3, boardWidth - 2, 2);
    ctx.fillStyle = fill;
    ctx.fillRect(bx + 2, top + 2, boardWidth - 4, boardHeight - 5);
    let textY = top + 2 + Math.round((boardHeight - 5 - textHeight) / 2);
    for (const line of labels) {
      blit(line, Math.round(left + boardWidth / 2 - W(line) / 2) + shake, textY);
      textY += H(line) + 2;
    }
    ctx.restore();
  }

  function softPost(px, top, height) {
    roundRect(ctx, px, top, 3, height, 1);
    ctx.fillStyle = linearGradient(px, 0, px + 3, 0, [PAL.sand, PAL.wood, PAL.bark]);
    ctx.strokeStyle = alpha(PAL.ink, 0.85);
    ctx.lineWidth = 0.6;
    ctx.stroke();
    ctx.fill();
  }

  function linearGradient(x0, y0, x1, y1, stops) {
    const gradient = ctx.createLinearGradient(x0, y0, x1, y1);
    stops.forEach((color, i) => gradient.addColorStop(i / (stops.length - 1), color));
    return gradient;
  }

  function softShadow(cx, cy, rx, ry, strength = 0.26) {
    ctx.fillStyle = `rgba(26,28,44,${strength})`;
    ctx.beginPath();
    ctx.ellipse(cx, cy, Math.max(0.1, rx), Math.max(0.1, ry), 0, 0, Math.PI * 2);
    ctx.fill();
  }

  /** A rounded wooden board with a light face: shared by doors, crossroads signs and speech bubbles. */
  function softBoard(x, y, width, height, { rim = PAL.ink, frame = [PAL.sand, PAL.wood, PAL.bark], face = PAL.white, inset = 1.5, radius = 2.6 } = {}) {
    roundRect(ctx, x, y, width, height, radius);
    ctx.strokeStyle = rim;
    ctx.lineWidth = 0.9;
    ctx.stroke();
    ctx.fillStyle = linearGradient(0, y, 0, y + height, frame);
    ctx.fill();
    roundRect(ctx, x + inset, y + inset, width - inset * 2, height - inset * 2 - 1, Math.max(0.8, radius - inset * 0.7));
    ctx.fillStyle = linearGradient(0, y + inset, 0, y + height - inset, [face, face, mix(face, PAL.ink, 0.12)]);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,.55)';
    ctx.lineWidth = 0.4;
    ctx.beginPath();
    ctx.moveTo(x + inset + 1.5, y + inset + 0.6);
    ctx.lineTo(x + width - inset - 1.5, y + inset + 0.6);
    ctx.stroke();
  }

  function drawSoftGate(gate, { x, y, top, left, boardWidth, boardHeight, time }) {
    const { width, state } = gate;
    softShadow(x + width / 2 + 1, y + GATE.height, width / 2, 1.8);
    const postTop = y + GATE.boardHeight - 2;
    const glow = state === 'hit-good' || state === 'reveal' ? PAL.lime : PAL.cyan;
    const strength = state === 'reveal' ? 0.6 : 0.3;
    ctx.fillStyle = linearGradient(0, postTop, 0, postTop + GATE.postHeight, [alpha(glow, strength), alpha(glow, strength * 0.25)]);
    ctx.fillRect(x + 3.5, postTop + 1, width - 7, GATE.postHeight);
    const band = (time * 18 + x) % GATE.postHeight;
    ctx.fillStyle = linearGradient(0, postTop + band - 1.5, 0, postTop + band + 1.5, ['rgba(255,255,255,0)', 'rgba(255,255,255,.45)', 'rgba(255,255,255,0)']);
    ctx.fillRect(x + 3.5, postTop + band - 1.5, width - 7, 3);
    for (const px of [x + 0.5, x + width - 3.5]) softPost(px, postTop, GATE.postHeight + 1.5);
    const fill = state === 'hit-good' || state === 'reveal' ? '#c8f7a0' : state === 'hit-bad' ? PAL.red : '#fffaf0';
    const blink = state === 'reveal' && Math.floor(time * 6) % 2 === 0;
    softBoard(left, top, boardWidth, boardHeight, {
      rim: blink ? PAL.lime : alpha(PAL.ink, 0.9),
      frame: state === 'reveal' ? [PAL.lime, PAL.green, PAL.teal] : ['#c48a5c', PAL.wood, PAL.bark],
      face: fill,
    });
  }

  /** The crossroads: two wide signs, one per road. The side the runner is on when they arrive is the choice. */
  function drawForkSign(sign, row) {
    const top = at(row.y);
    const { x, width } = sign;
    ctx.save();
    ctx.globalAlpha = sign.alpha ?? 1;
    if (isSoft()) {
      softShadow(x + width / 2 + 1, top + FORK.height, width / 2, 2);
      for (const px of [x + 2.5, x + width - 5.5]) softPost(px, top + FORK.boardHeight - 3, FORK.postHeight + 2);
      const chosen = sign.state === 'chosen';
      const frame = sign.risky ? ['#d85a6f', PAL.red, PAL.plum] : [PAL.lime, PAL.green, PAL.teal];
      roundRect(ctx, x, top, width, FORK.boardHeight, 3);
      ctx.strokeStyle = chosen ? PAL.lime : alpha(PAL.ink, 0.9);
      ctx.lineWidth = chosen ? 1.4 : 0.9;
      ctx.stroke();
      ctx.fillStyle = linearGradient(0, top, 0, top + FORK.boardHeight, frame);
      ctx.fill();
      roundRect(ctx, x + 2, top + 5, width - 4, FORK.boardHeight - 7.5, 2);
      ctx.fillStyle = chosen ? '#ecffd8' : '#fffaf0';
      ctx.fill();
      const head = text(sign.side === 0 ? '◀' : '▶', PAL.white);
      const title = text(sign.title, PAL.ink);
      const subtitle = text(sign.subtitle, sign.risky ? PAL.red : PAL.teal);
      blit(head, sign.side === 0 ? x + 3 : x + width - W(head) - 3, top + 0.8);
      blit(title, x + width / 2 - W(title) / 2, top + 7);
      blit(subtitle, x + width / 2 - W(subtitle) / 2, top + 7 + 11);
      ctx.restore();
      return;
    }
    ctx.fillStyle = 'rgba(26,28,44,.28)';
    ctx.fillRect(x + 3, top + FORK.height - 1, width - 2, 3);
    for (const px of [x + 3, x + width - 6]) {
      ctx.fillStyle = PAL.ink;
      ctx.fillRect(px - 1, top + FORK.boardHeight - 2, 5, FORK.postHeight + 2);
      ctx.fillStyle = PAL.wood;
      ctx.fillRect(px, top + FORK.boardHeight - 2, 3, FORK.postHeight + 1);
    }
    const chosen = sign.state === 'chosen';
    ctx.fillStyle = chosen ? PAL.lime : PAL.ink;
    ctx.fillRect(x, top, width, FORK.boardHeight);
    ctx.fillStyle = sign.risky ? PAL.red : PAL.green;
    ctx.fillRect(x + 1, top + 1, width - 2, FORK.boardHeight - 2);
    ctx.fillStyle = chosen ? '#e9ffd0' : PAL.white;
    ctx.fillRect(x + 2, top + 5, width - 4, FORK.boardHeight - 8);
    const arrow = sign.side === 0 ? '◀' : '▶';
    const title = text(sign.title, PAL.ink);
    const subtitle = text(sign.subtitle, sign.risky ? PAL.red : PAL.teal);
    const head = text(arrow, PAL.white);
    blit(head, sign.side === 0 ? x + 3 : x + width - W(head) - 3, top + 1);
    blit(title, Math.round(x + width / 2 - W(title) / 2), top + 6);
    blit(subtitle, Math.round(x + width / 2 - W(subtitle) / 2), top + 6 + 12);
    ctx.restore();
  }

  /** A market stall: striped awning, two poles and a counter showing the item and its price in coins. */
  function drawStall(stall, row, time) {
    const { x, width, state } = stall;
    const top = at(row.y);
    const counterTop = top + STALL.height - 14;
    ctx.save();
    ctx.globalAlpha = stall.alpha ?? 1;
    if (isSoft()) {
      drawSoftStall(stall, top, counterTop, time);
      ctx.restore();
      return;
    }
    ctx.fillStyle = 'rgba(26,28,44,.28)';
    ctx.fillRect(x + 3, top + STALL.height - 1, width - 2, 3);
    // Poles.
    ctx.fillStyle = PAL.ink;
    ctx.fillRect(x + 2, top + 4, 3, STALL.height - 10);
    ctx.fillRect(x + width - 5, top + 4, 3, STALL.height - 10);
    // Awning with a scalloped edge.
    const [stripe, light] = stall.itemId === 'shield' ? [PAL.blue, PAL.white] : [PAL.red, PAL.white];
    ctx.fillStyle = PAL.ink;
    ctx.fillRect(x, top, width, STALL.awning);
    for (let i = 0; i < width - 2; i += 1) {
      ctx.fillStyle = Math.floor(i / 4) % 2 ? light : stripe;
      ctx.fillRect(x + 1 + i, top + 1, 1, STALL.awning - 2);
      if (i % 4 === 1) ctx.fillRect(x + 1 + i, top + STALL.awning - 1, 2, 1);
    }
    // Counter.
    const flash = (state === 'bought' || state === 'poor' || state === 'full') && Math.floor(time * 8) % 2 === 0;
    const face = state === 'bought' ? PAL.lime : state === 'poor' && flash ? PAL.red : state === 'full' ? PAL.silver : PAL.straw;
    ctx.fillStyle = PAL.ink;
    ctx.fillRect(x, counterTop, width, 14);
    ctx.fillStyle = face;
    ctx.fillRect(x + 1, counterTop + 1, width - 2, 11);
    ctx.fillStyle = PAL.wood;
    ctx.fillRect(x + 1, counterTop + 12, width - 2, 1);
    const icon = pixel.itemIcons[stall.itemId];
    const coin = pixel.coins[0];
    const price = text(state === 'bought' ? '✓' : state === 'full' ? tr('满') : String(stall.price), stall.affordable || state === 'bought' ? PAL.ink : PAL.red);
    const contentWidth = icon.width + 3 + coin.width + 1 + W(price);
    let cx = Math.round(x + width / 2 - contentWidth / 2);
    ctx.drawImage(icon, cx, counterTop - Math.floor(icon.height / 2) + 1);
    cx += icon.width + 3;
    ctx.drawImage(coin, cx, counterTop + 3);
    cx += coin.width + 1;
    blit(price, cx, counterTop + 1 + Math.round((11 - H(price)) / 2));
    ctx.restore();
  }

  function drawSoftStall(stall, top, counterTop, time) {
    const { x, width, state } = stall;
    softShadow(x + width / 2 + 1, top + STALL.height, width / 2, 1.8);
    for (const px of [x + 1.5, x + width - 4.5]) softPost(px, top + 3, STALL.height - 9);
    // Awning: stripes clipped to a scalloped canopy.
    const [stripe, light] = stall.itemId === 'shield' ? [PAL.blue, PAL.white] : [PAL.red, PAL.white];
    const scallops = Math.max(3, Math.round(width / 6));
    const canopy = () => {
      ctx.beginPath();
      ctx.moveTo(x + 1, top + 1.2);
      ctx.quadraticCurveTo(x + width / 2, top - 1.2, x + width - 1, top + 1.2);
      ctx.lineTo(x + width, top + STALL.awning - 1);
      for (let i = scallops; i > 0; i -= 1) {
        const x1 = x + (width * (i - 1)) / scallops;
        ctx.quadraticCurveTo(x + (width * (i - 0.5)) / scallops, top + STALL.awning + 2, x1, top + STALL.awning - 1);
      }
      ctx.closePath();
    };
    canopy();
    ctx.strokeStyle = alpha(PAL.ink, 0.9);
    ctx.lineWidth = 0.9;
    ctx.stroke();
    ctx.fillStyle = light;
    ctx.fill();
    ctx.save();
    ctx.clip();
    for (let i = 0; i < width; i += 8) {
      ctx.fillStyle = stripe;
      ctx.fillRect(x + i, top - 2, 4, STALL.awning + 6);
    }
    ctx.fillStyle = linearGradient(0, top - 1, 0, top + STALL.awning + 2, ['rgba(255,255,255,.25)', 'rgba(255,255,255,0)', 'rgba(26,28,44,.18)']);
    ctx.fillRect(x - 1, top - 2, width + 2, STALL.awning + 6);
    ctx.restore();
    const flash = (state === 'bought' || state === 'poor' || state === 'full') && Math.floor(time * 8) % 2 === 0;
    const face = state === 'bought' ? '#c8f7a0' : state === 'poor' && flash ? '#ff9aa2' : state === 'full' ? PAL.silver : '#fff3d6';
    softBoard(x, counterTop, width, 14, { face, inset: 1.2, radius: 2.2 });
    const icon = art().itemIcons[stall.itemId];
    const coin = art().coins[0];
    const price = text(state === 'bought' ? '✓' : state === 'full' ? tr('满') : String(stall.price), stall.affordable || state === 'bought' ? PAL.ink : PAL.red);
    const contentWidth = W(icon) + 3 + W(coin) + 1 + W(price);
    let cx = x + width / 2 - contentWidth / 2;
    blit(icon, cx, counterTop - Math.floor(H(icon) / 2) + 1);
    cx += W(icon) + 3;
    blit(coin, cx, counterTop + 3);
    cx += W(coin) + 1;
    blit(price, cx, counterTop + 1 + (11 - H(price)) / 2);
  }

  function drawCoin(coin, time) {
    const { coins } = art();
    const frame = coins[Math.floor(time * 8 + coin.phase) % coins.length];
    const hover = Math.abs(Math.sin(time * 4 + coin.phase)) * 2;
    if (isSoft()) {
      softShadow(coin.x, coin.y + COIN_SIZE + 0.4, 2.6 - hover * 0.3, 0.8, 0.22);
      blit(frame, coin.x - COIN_SIZE / 2, coin.y - hover);
      return;
    }
    ctx.fillStyle = 'rgba(26,28,44,.22)';
    ctx.fillRect(Math.round(coin.x) - 2, Math.round(coin.y) + COIN_SIZE, 5, 1);
    ctx.drawImage(frame, Math.round(coin.x - COIN_SIZE / 2), Math.round(coin.y - hover));
  }

  /** 背旗的小兵：站在这一排旗子中间。砍对了倒下，砍错了他往前顶一下。 */
  function drawSoldier(bearer, time) {
    const hit = bearer.gates.find((gate) => gate.state === 'hit-good');
    const bad = bearer.gates.find((gate) => gate.state === 'hit-bad');
    const frames = soldierArt(bearer.tone);
    const scale = 2;
    const put = (image, px, py) => ctx.drawImage(image, px, py, SOLDIER.width * scale, SOLDIER.height * scale);
    const x = Math.round(bearer.x - (SOLDIER.width * scale) / 2);
    let y = Math.round(bearer.y) - 6;
    ctx.save();
    ctx.globalAlpha = bearer.alpha;
    if (hit) {
      ctx.globalAlpha = bearer.alpha * Math.max(0, 1 - hit.stateT / 0.6);
      put(hit.stateT < 0.12 ? frames.idle : frames.down, x, y + (hit.stateT < 0.12 ? 0 : 3));
      if (hit.stateT < 0.2) {
        // 一道刀光。
        ctx.globalAlpha = 1 - hit.stateT / 0.2;
        ctx.fillStyle = PAL.white;
        for (let i = 0; i < 32; i += 1) ctx.fillRect(x - 3 + i, y + 24 - Math.round(i * 0.8), 2, i > 6 && i < 26 ? 3 : 1);
      }
      ctx.restore();
      return;
    }
    if (bad) y += bad.stateT < 0.25 ? Math.round(Math.sin((bad.stateT / 0.25) * Math.PI) * 5) : 0;
    ctx.fillStyle = 'rgba(26,28,44,.28)';
    ctx.fillRect(x + 4, y + SOLDIER.height * scale - 2, SOLDIER.width * scale - 8, 3);
    put(Math.floor(time * 4 + bearer.x) % 2 ? frames.step : frames.idle, x, y);
    ctx.restore();
  }

  /** 大将的名号：一个超长单词，下面一条血槽。 */
  function drawBossName(boss, top) {
    if (!boss.word) return;
    const size = [16, 12, 10, 8].find((value) => textWidth(boss.word, value, view.density, false) <= view.width - 10) ?? 8;
    const label = text(boss.word, boss.hitT > 0 ? PAL.red : PAL.yellow, PAL.ink, size);
    const shake = boss.hitT > 0 ? Math.round(Math.sin(boss.hitT * 60) * 2) : 0;
    const y = top + OWL.height + 3;
    blit(label, Math.round(view.width / 2 - W(label) / 2) + shake, y);
    const barWidth = Math.min(view.width - 40, 140);
    const bx = Math.round(view.width / 2 - barWidth / 2);
    const by = y + H(label) + 2;
    ctx.fillStyle = PAL.ink;
    ctx.fillRect(bx - 1, by - 1, barWidth + 2, 6);
    ctx.fillStyle = PAL.dusk;
    ctx.fillRect(bx, by, barWidth, 4);
    ctx.fillStyle = PAL.red;
    ctx.fillRect(bx, by, Math.round(barWidth * (boss.hp / Math.max(1, boss.total))), 4);
    ctx.fillStyle = PAL.ink;
    for (let i = 1; i < boss.total; i += 1) ctx.fillRect(bx + Math.round((barWidth * i) / boss.total), by, 1, 4);
  }

  function drawOwl(boss, top, time) {
    const pose = boss.hitT > 0 ? 'hit' : boss.laughT > 0 ? 'laugh' : Math.floor(time * 1.3) % 5 === 4 ? 'blink' : 'idle';
    const shake = boss.hitT > 0 ? Math.round(Math.sin(boss.hitT * 60) * 2) : 0;
    const bob = boss.laughT > 0 ? -Math.round(Math.abs(Math.sin(boss.laughT * 18)) * 3) : Math.round(Math.sin(time * 2.4));
    const x = Math.round(view.width / 2 - OWL.width / 2) + shake;
    const y = top + bob - at((1 - Math.min(1, boss.enterT / 0.6)) * (OWL.height + 8));
    if (isSoft()) softShadow(x + OWL.width / 2, top + OWL.height + 0.5, OWL.width / 2 - 2, 1.8, 0.3);
    else {
      ctx.fillStyle = 'rgba(26,28,44,.3)';
      ctx.fillRect(x + 3, top + OWL.height - 1, OWL.width - 6, 3);
    }
    if (boss.defeatedT > 0) ctx.globalAlpha = Math.max(0, 1 - boss.defeatedT / 0.8);
    const { keepers } = art();
    blit((keepers[boss.kind] ?? keepers.owl)[pose], x, y);
    ctx.globalAlpha = 1;
    // A short line of dialogue gives the gatekeeper some character.
    const { lines } = GATEKEEPER_INFO[boss.kind] ?? GATEKEEPER_INFO.owl;
    const line = boss.defeatedT > 0 ? tr(lines.defeated) : boss.hitT > 0 ? tr(lines.hit) : boss.laughT > 0 ? tr(lines.laugh) : '';
    if (!line) return;
    const label = text(line, PAL.ink);
    const bx = x + OWL.width + 3;
    const by = y + 2;
    if (isSoft()) {
      roundRect(ctx, bx - 1, by - 1, W(label) + 6, H(label) + 6, 3);
      ctx.strokeStyle = alpha(PAL.ink, 0.9);
      ctx.lineWidth = 0.9;
      ctx.stroke();
      ctx.fillStyle = '#fffaf0';
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(bx - 0.6, by + 4.5);
      ctx.lineTo(bx - 4, by + 7);
      ctx.lineTo(bx - 0.6, by + 8);
      ctx.fill();
      blit(label, bx + 2, by + 2);
      return;
    }
    ctx.fillStyle = PAL.ink;
    ctx.fillRect(bx - 1, by - 1, Math.ceil(W(label)) + 6, Math.ceil(H(label)) + 6);
    ctx.fillStyle = PAL.white;
    ctx.fillRect(bx, by, Math.ceil(W(label)) + 4, Math.ceil(H(label)) + 4);
    ctx.fillRect(bx - 3, by + 6, 3, 2);
    blit(label, bx + 2, by + 2);
  }

  function drawFog(top, line, time) {
    // A dithered band that thins out toward the readable part of the road.
    const height = line - top;
    if (isSoft()) {
      ctx.fillStyle = linearGradient(0, top, 0, line + 6, ['rgba(244,246,250,.62)', 'rgba(244,246,250,.36)', 'rgba(244,246,250,0)']);
      ctx.fillRect(-4, top, view.width + 8, height + 6);
      for (let i = 0; i < 6; i += 1) {
        const cx = ((i * 53 + time * (6 + i)) % (view.width + 60)) - 30;
        const cy = top + height * (0.2 + (i % 3) * 0.25);
        const r = 26 + (i % 2) * 12;
        const puff = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
        puff.addColorStop(0, 'rgba(255,255,255,.28)');
        puff.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = puff;
        ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
      }
      return;
    }
    for (let y = 0; y < height; y += 1) {
      const density = 1 - y / height;
      ctx.fillStyle = `rgba(244,244,244,${0.18 + density * 0.32})`;
      const phase = Math.floor(time * 3 + y) % 2;
      for (let x = phase; x < view.width; x += 2) ctx.fillRect(x, top + y, 1, 1);
    }
  }

  function drawRunner(runner, time) {
    const look = characterArt(runner.species);
    const hop = runner.cheerT > 0 ? at(Math.sin((1 - runner.cheerT / 0.45) * Math.PI) * 7) : 0;
    const frameIndex = (Math.floor(runner.stride) % 4 + 4) % 4 || 0;
    const sprite = runner.hurtT > 0 ? look.hurt : runner.cheerT > 0 ? look.cheer : look.run[frameIndex];
    const bob = runner.cheerT > 0 || runner.hurtT > 0 ? 0 : frameIndex % 2;
    const x = at(runner.x - RUNNER.width / 2);
    const y = at(runner.y);
    if (isSoft()) {
      softShadow(x + RUNNER.width / 2, y + RUNNER.height - 0.2, 5.4 - hop * 0.25, 1.7, 0.3);
      if (runner.hurtT > 0 && Math.floor(time * 20) % 2 === 0) return;
      blit(sprite, x, y - bob * 0.8 - hop);
      return;
    }
    ctx.fillStyle = 'rgba(26,28,44,.3)';
    ctx.fillRect(x + 3, y + RUNNER.height - 1, RUNNER.width - 6, 2);
    ctx.fillRect(x + 4, y + RUNNER.height - 2, RUNNER.width - 8, 4);
    if (runner.hurtT > 0 && Math.floor(time * 20) % 2 === 0) return;
    ctx.drawImage(sprite, x, y - bob - hop);
  }

  function drawProp(prop) {
    if (H(prop.sprite) > 6) {
      const width = Math.round(W(prop.sprite) * 0.7);
      if (isSoft()) softShadow(prop.x + W(prop.sprite) / 2 + 1, prop.baseY - 0.5, width / 2 + 0.5, 1.6, 0.2);
      else {
        ctx.fillStyle = 'rgba(26,28,44,.22)';
        ctx.fillRect(Math.round(prop.x + W(prop.sprite) / 2 - width / 2) + 1, prop.baseY - 2, width, 3);
      }
    }
    blit(prop.sprite, prop.x, prop.y);
  }

  function drawGlow(prop, time) {
    // Stepped glow keeps the pixel look instead of a smooth gradient.
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const cx = prop.x + Math.floor(W(prop.sprite) / 2);
    const cy = prop.y + 3;
    const flicker = Math.sin(time * 7 + prop.baseY) > 0.9 ? 1 : 0;
    if (isSoft()) {
      const radius = 16 + flicker * 1.5 + Math.sin(time * 3 + prop.baseY) * 0.6;
      const light = ctx.createRadialGradient(cx + 0.5, cy, 0, cx + 0.5, cy, radius);
      light.addColorStop(0, 'rgba(255,214,130,.55)');
      light.addColorStop(0.35, 'rgba(255,205,117,.2)');
      light.addColorStop(1, 'rgba(255,205,117,0)');
      ctx.fillStyle = light;
      ctx.fillRect(cx - radius, cy - radius, radius * 2 + 1, radius * 2);
      ctx.restore();
      return;
    }
    [[14 + flicker, 0.06], [9, 0.08], [5, 0.12]].forEach(([radius, alpha]) => {
      ctx.globalAlpha = alpha;
      ctx.fillStyle = PAL.yellow;
      for (let dy = -radius; dy <= radius; dy += 1) {
        const span = Math.floor(Math.sqrt(radius * radius - dy * dy));
        ctx.fillRect(cx - span, cy + dy, span * 2 + 1, 1);
      }
    });
    ctx.restore();
  }

  function drawParticles(particles) {
    for (const particle of particles) {
      ctx.globalAlpha = Math.max(0, Math.min(1, particle.life / particle.max * 1.6));
      ctx.fillStyle = particle.color;
      if (isSoft()) {
        const r = particle.size * 0.62;
        ctx.beginPath();
        ctx.arc(particle.x + particle.size / 2, particle.y + particle.size / 2, r, 0, Math.PI * 2);
        ctx.fill();
        continue;
      }
      ctx.fillRect(Math.round(particle.x), Math.round(particle.y), particle.size, particle.size);
    }
    ctx.globalAlpha = 1;
  }

  function drawFloaters(floaters) {
    for (const floater of floaters) {
      const sprite = text(floater.text, floater.color, PAL.ink);
      const rise = (1 - floater.life / floater.max) * 14;
      ctx.globalAlpha = Math.min(1, floater.life / floater.max * 2.5);
      blit(sprite, at(floater.x - W(sprite) / 2), at(floater.y - rise));
    }
    ctx.globalAlpha = 1;
  }

  /** Ground, scenery and colour grade for one biome, clipped to a horizontal band of the screen. */
  function drawBackdrop(biomeId, distance, time, top, bottom) {
    const biome = BIOMES[biomeId];
    ctx.save();
    ctx.beginPath();
    ctx.rect(-4, top, view.width + 8, bottom - top);
    ctx.clip();
    const strip = ground(biomeId);
    const offset = ((distance % TILE) + TILE) % TILE;
    for (let y = offset - TILE; y < view.height + TILE; y += TILE) blit(strip, 0, at(y));
    drawDecals(biomeId, distance);
    const scenery = propsInView(biomeId, distance).sort((a, b) => a.baseY - b.baseY);
    scenery.forEach(drawProp);
    if (biome.night) {
      ctx.fillStyle = 'rgba(20,24,64,.24)';
      ctx.fillRect(-4, -4, view.width + 8, view.height + 8);
      scenery.filter((prop) => prop.id === 'lantern' || prop.id === 'lamp').forEach((prop) => drawGlow(prop, time));
    } else if (biomeId === 'dusk') {
      ctx.fillStyle = 'rgba(255,140,70,.08)';
      ctx.fillRect(-4, -4, view.width + 8, view.height + 8);
    }
    ctx.restore();
  }

  /* ---------- The word farm: a still field of plots instead of the scrolling road ---------- */

  const CROP_COLORS = { carrot: ['#ef7d57', '#c24f33'], sunflower: ['#ffcd75', '#e0a43a'], pumpkin: ['#f08a3c', '#b85a24'] };
  const LEAF = ['#38b764', '#257179'];
  const WILT = ['#b9a35c', '#8a7442'];
  // Grass blades at fixed places, so the field does not shimmer from frame to frame.
  const blades = Array.from({ length: 140 }, (_, i) => [(i * 73.7) % 1, (i * 37.3 + i * i * 0.013) % 1, i % 3]);

  function oval(cx, cy, rx, ry, rotation = 0) {
    ctx.beginPath();
    ctx.ellipse(cx, cy, Math.max(0.1, rx), Math.max(0.1, ry), rotation, 0, Math.PI * 2);
  }

  function box(x, y, w, h, fill, radius = 1.5) {
    ctx.fillStyle = fill;
    if (isSoft()) {
      roundRect(ctx, x, y, w, h, radius);
      ctx.fill();
    } else ctx.fillRect(at(x), at(y), Math.round(w), Math.round(h));
  }

  function drawFarmField(playTop) {
    const biome = BIOMES.town;
    ctx.fillStyle = biome.ground[0];
    ctx.fillRect(-4, -4, view.width + 8, view.height + 8);
    for (const [fx, fy, shade] of blades) {
      ctx.fillStyle = shade ? biome.ground[shade] : biome.ground[1];
      ctx.fillRect(at(fx * view.width), at(playTop + fy * (view.height - playTop)), 1, shade === 2 ? 1 : 2);
    }
  }

  function drawSoil(rect, focused) {
    if (focused) box(rect.x - 2, rect.y - 2, rect.width + 4, rect.height + 4, PAL.yellow, 3);
    box(rect.x, rect.y, rect.width, rect.height, PAL.bark, 2);
    box(rect.x + 1, rect.y + 1, rect.width - 2, rect.height - 3, PAL.wood, 1.5);
    // Furrows.
    ctx.fillStyle = alpha(PAL.bark, 0.6);
    for (let y = rect.y + 6; y < rect.y + rect.height - 3; y += 6) ctx.fillRect(at(rect.x + 3), at(y), Math.round(rect.width - 6), 1);
  }

  function drawLeaf(x, y, w, h, colors, lean) {
    ctx.fillStyle = colors[0];
    if (isSoft()) {
      oval(x, y, w, h, lean);
      ctx.fill();
    } else ctx.fillRect(at(x - w), at(y - h), Math.round(w * 2), Math.round(h * 2));
  }

  // Crops are drawn at twice their art size around their root, so they read on a phone; whole pixels stay whole.
  function drawCrop(plot, rect, time) {
    const rootX = Math.round(rect.x + rect.width / 2);
    const rootY = Math.round(rect.y + rect.height - 5);
    ctx.save();
    ctx.translate(rootX, rootY);
    ctx.scale(2, 2);
    ctx.translate(-rootX, -rootY);
    drawCropShape(plot, rootX, rootY + 1, time);
    ctx.restore();
  }

  function drawCropShape(plot, cx, base, time) {
    const leaves = plot.wilted ? WILT : LEAF;
    if (plot.stage === 0) {
      box(cx - 5, base - 2, 10, 3, PAL.bark, 1.5);
      ctx.fillStyle = PAL.straw;
      ctx.fillRect(at(cx - 2), at(base - 2), 1, 1);
      ctx.fillRect(at(cx + 1), at(base - 1), 1, 1);
    } else if (plot.stage === 1) {
      ctx.fillStyle = leaves[1];
      ctx.fillRect(at(cx), at(base - 5), 1, 5);
      drawLeaf(cx - 2, base - 5, 2, 1.2, leaves, -0.5);
      drawLeaf(cx + 3, base - 6, 2, 1.2, leaves, 0.5);
    } else if (plot.stage === 2) {
      ctx.fillStyle = leaves[1];
      ctx.fillRect(at(cx), at(base - 10), 1, 10);
      drawLeaf(cx - 3, base - 4, 3, 1.5, leaves, -0.4);
      drawLeaf(cx + 4, base - 6, 3, 1.5, leaves, 0.4);
      drawLeaf(cx - 2, base - 9, 2.5, 1.3, leaves, -0.6);
      drawLeaf(cx + 3, base - 11, 2.5, 1.3, leaves, 0.6);
    } else {
      const [main, dark] = CROP_COLORS[plot.look] ?? CROP_COLORS.carrot;
      const bob = Math.sin(time * 3 + plot.slot) * 0.6;
      if (plot.look === 'sunflower') {
        ctx.fillStyle = LEAF[1];
        ctx.fillRect(at(cx), at(base - 14), 1, 14);
        drawLeaf(cx - 3, base - 6, 3, 1.5, LEAF, -0.4);
        for (let i = 0; i < 8; i += 1) drawLeaf(cx + Math.cos(i * Math.PI / 4) * 3.5, base - 16 + bob + Math.sin(i * Math.PI / 4) * 3.5, 1.6, 1.6, [main], 0);
        drawLeaf(cx, base - 16 + bob, 2.2, 2.2, [PAL.bark], 0);
      } else if (plot.look === 'pumpkin') {
        drawLeaf(cx - 6, base - 3, 3, 1.5, LEAF, -0.3);
        drawLeaf(cx, base - 4 + bob * 0.3, 6, 4.2, [dark], 0);
        drawLeaf(cx, base - 4 + bob * 0.3, 4.6, 3.6, [main], 0);
        ctx.fillStyle = LEAF[1];
        ctx.fillRect(at(cx), at(base - 9), 1, 2);
      } else {
        // A carrot shows its orange shoulders under a tuft of leaves.
        box(cx - 3, base - 4, 6, 4, main, 2);
        ctx.fillStyle = dark;
        ctx.fillRect(at(cx - 1), at(base - 2), 2, 1);
        drawLeaf(cx - 2, base - 8 + bob, 1.6, 3, LEAF, -0.4);
        drawLeaf(cx + 2, base - 8 + bob, 1.6, 3, LEAF, 0.4);
        drawLeaf(cx, base - 9 + bob, 1.4, 3.4, LEAF, 0);
      }
    }
  }

  function drawDrop(x, y) {
    ctx.fillStyle = PAL.ink;
    if (isSoft()) {
      ctx.beginPath();
      ctx.moveTo(x, y - 4.6);
      ctx.quadraticCurveTo(x + 3.4, y, x, y + 2.4);
      ctx.quadraticCurveTo(x - 3.4, y, x, y - 4.6);
      ctx.fill();
      ctx.fillStyle = PAL.sky;
      ctx.beginPath();
      ctx.moveTo(x, y - 3.4);
      ctx.quadraticCurveTo(x + 2.4, y, x, y + 1.6);
      ctx.quadraticCurveTo(x - 2.4, y, x, y - 3.4);
      ctx.fill();
    } else {
      ctx.fillRect(at(x - 2), at(y - 3), 4, 6);
      ctx.fillStyle = PAL.sky;
      ctx.fillRect(at(x - 1), at(y - 2), 2, 4);
      ctx.fillStyle = PAL.cyan;
      ctx.fillRect(at(x - 1), at(y - 2), 1, 1);
    }
  }

  function drawPlot(plot, rect, focused, time) {
    if (plot.state === 'locked') {
      ctx.fillStyle = alpha(PAL.ink, plot.price ? 0.25 : 0.12);
      for (let x = rect.x; x < rect.x + rect.width; x += 4) {
        ctx.fillRect(at(x), at(rect.y), 2, 1);
        ctx.fillRect(at(x), at(rect.y + rect.height - 1), 2, 1);
      }
      for (let y = rect.y; y < rect.y + rect.height; y += 4) {
        ctx.fillRect(at(rect.x), at(y), 1, 2);
        ctx.fillRect(at(rect.x + rect.width - 1), at(y), 1, 2);
      }
      if (plot.price) {
        const label = text(String(plot.price), PAL.yellow, PAL.ink);
        const coin = art().coins[0];
        const width = W(label) + W(coin) + 2;
        blit(coin, at(rect.x + rect.width / 2 - width / 2), at(rect.y + rect.height / 2 - H(coin) / 2));
        blit(label, at(rect.x + rect.width / 2 - width / 2 + W(coin) + 2), at(rect.y + rect.height / 2 - H(label) / 2));
      }
      if (focused) box(rect.x - 1, rect.y - 1, rect.width + 2, 1, PAL.yellow);
      return;
    }
    drawSoil(rect, focused);
    if (plot.stage === undefined) return;
    drawCrop(plot, rect, time);
    const bob = Math.sin(time * 4 + plot.slot) * 1.2;
    if (plot.state === 'thirsty') drawDrop(rect.x + rect.width - 6, rect.y - 4 + bob);
    if (plot.state === 'ripe' && Math.floor(time * 3 + plot.slot) % 2 === 0) {
      ctx.fillStyle = PAL.white;
      ctx.fillRect(at(rect.x + rect.width - 7), at(rect.y - 2), 1, 3);
      ctx.fillRect(at(rect.x + rect.width - 8), at(rect.y - 1), 3, 1);
    }
    if (plot.label) {
      const label = text(plot.label, PAL.ink, null, 8);
      const tagWidth = Math.min(rect.width + 6, W(label) + 6);
      box(rect.x + rect.width / 2 - tagWidth / 2, rect.y + rect.height + 1, tagWidth, H(label) + 3, PAL.white, 1.5);
      blit(label, at(rect.x + rect.width / 2 - W(label) / 2), at(rect.y + rect.height + 2.5));
    }
  }

  function drawScarecrow(x, y) {
    ctx.fillStyle = PAL.wood;
    ctx.fillRect(at(x), at(y - 18), 2, 18);
    ctx.fillRect(at(x - 7), at(y - 13), 16, 2);
    box(x - 4, y - 14, 10, 8, PAL.red, 1.5);
    box(x - 3, y - 22, 8, 7, PAL.straw, 3);
    box(x - 5, y - 24, 12, 3, PAL.bark, 1);
    ctx.fillStyle = PAL.ink;
    ctx.fillRect(at(x - 1), at(y - 19), 1, 1);
    ctx.fillRect(at(x + 2), at(y - 19), 1, 1);
  }

  function drawBench(x, y) {
    box(x, y - 8, 24, 3, PAL.wood, 1);
    box(x, y - 13, 24, 3, PAL.wood, 1);
    ctx.fillStyle = PAL.bark;
    for (const dx of [2, 20]) ctx.fillRect(at(x + dx), at(y - 5), 2, 5);
  }

  function drawPond(x, y, time) {
    ctx.fillStyle = PAL.teal;
    if (isSoft()) { oval(x, y, 20, 8); ctx.fill(); } else ctx.fillRect(at(x - 19), at(y - 7), 38, 14);
    ctx.fillStyle = PAL.sky;
    if (isSoft()) { oval(x, y - 0.5, 17.5, 6.2); ctx.fill(); } else ctx.fillRect(at(x - 16), at(y - 5), 32, 10);
    ctx.fillStyle = alpha(PAL.white, 0.7);
    ctx.fillRect(at(x - 8 + Math.sin(time) * 3), at(y - 2), 6, 1);
    ctx.fillRect(at(x + 4 + Math.cos(time * 0.8) * 2), at(y + 2), 4, 1);
  }

  /** Field, plots and decorations; the runner is depth-sorted in with them. */
  function farmDrawables(farm, playTop, time) {
    const items = [];
    const { props } = art();
    items.push({ base: playTop + 24, draw: () => blit(props.house, 2, playTop + 24 - H(props.house)) });
    for (const x of [view.width - 22, view.width - 36]) items.push({ base: playTop + 26, draw: () => blit(props.tree, x, playTop + 26 - H(props.tree)) });
    if (farm.decorations.includes('fence')) {
      for (let x = W(props.house) + 6; x < view.width - 40; x += W(props.fence)) items.push({ base: playTop + 22, draw: () => blit(props.fence, x, playTop + 22 - H(props.fence)) });
    }
    const groundY = plotRect(MAX_PLOTS - 1, playTop).y + 52;
    if (farm.decorations.includes('scarecrow')) items.push({ base: groundY, draw: () => drawScarecrow(26, groundY) });
    if (farm.decorations.includes('lamp')) items.push({ base: groundY, draw: () => blit(props.lamp, 60, groundY - H(props.lamp)) });
    if (farm.decorations.includes('bench')) items.push({ base: groundY, draw: () => drawBench(90, groundY) });
    if (farm.decorations.includes('pond')) items.push({ base: groundY + 4, draw: () => drawPond(170, groundY - 2, time) });
    farm.plots.forEach((plot) => {
      const rect = plotRect(plot.slot, playTop);
      items.push({ base: rect.y + rect.height, draw: () => drawPlot(plot, rect, plot.slot === farm.focus, time) });
    });
    return items;
  }

  /**
   * Draws one frame: the backdrop (split in two while travelling into a new place), then coins, gates and
   * the runner sorted by their base line, the gatekeeper on top, and effects last. Interactive things are
   * drawn after the colour grade so they always stay at full brightness.
   */
  function render(scene) {
    const { biomeId, distance, time } = scene;
    const shakeX = scene.shake > 0 ? Math.round((Math.random() - 0.5) * 4 * Math.min(1, scene.shake * 5)) : 0;
    const shakeY = scene.shake > 0 ? Math.round((Math.random() - 0.5) * 3 * Math.min(1, scene.shake * 5)) : 0;
    const density = canvas.width / view.width;
    ctx.setTransform(density, 0, 0, density, shakeX * density, shakeY * density);

    if (scene.farm) drawFarmField(scene.playTop);
    else if (scene.transition) {
      const boundary = Math.round(Math.min(view.height + 4, Math.max(-4, scene.transition.boundary)));
      drawBackdrop(scene.transition.to, distance, time, -4, boundary);
      drawBackdrop(biomeId, distance, time, boundary, view.height + 4);
    } else drawBackdrop(biomeId, distance, time, -4, view.height + 4);
    if (scene.fogLine) drawFog(scene.playTop, scene.fogLine, time);

    const drawables = scene.farm ? farmDrawables(scene.farm, scene.playTop, time) : [];
    for (const coin of scene.coins ?? []) drawables.push({ base: coin.y + COIN_SIZE, draw: () => drawCoin(coin, time) });
    for (const row of scene.rows) {
      if (row.kind === 'fork') {
        row.signs.forEach((sign) => drawables.push({ base: row.y + FORK.height, draw: () => drawForkSign(sign, row) }));
        continue;
      }
      if (row.kind === 'shop') {
        row.stalls.forEach((stall) => { if (stall.state !== 'gone') drawables.push({ base: row.y + STALL.height, draw: () => drawStall(stall, row, time) }); });
        continue;
      }
      // 狐狸勇士版：每一排旗子由一个小兵背着；大将战里是他放出来的分身。
      const live = row.gates.filter((gate) => gate.state !== 'gone');
      const tone = scene.boss ? 'clone' : (SOLDIER_TONES[biomeId] ? biomeId : 'town');
      const bearer = live.length && !isSoft() ? {
        x: row.gates.reduce((sum, gate) => sum + gate.x + gate.width / 2, 0) / row.gates.length + (row.offsetX ?? 0),
        y: row.y + GATE.boardHeight + 5, tone, colors: SOLDIER_TONES[tone], gates: live,
        alpha: Math.min(...live.map((gate) => gate.alpha ?? 1)) * (scene.boss ? 0.85 : 1),
      } : null;
      for (const gate of live) drawables.push({ base: row.y + GATE.height, draw: () => drawGate(gate, row, time, scene.fogLine, bearer) });
      if (bearer) drawables.push({ base: row.y + GATE.height + 2, draw: () => drawSoldier(bearer, time) });
    }
    if (scene.runner) drawables.push({ base: scene.runner.y + RUNNER.height, draw: () => drawRunner(scene.runner, time) });
    drawables.sort((a, b) => a.base - b.base).forEach((item) => item.draw());
    if (scene.boss) { drawOwl(scene.boss, scene.playTop + 1, time); drawBossName(scene.boss, scene.playTop + 1); }

    drawParticles(scene.particles);
    drawFloaters(scene.floaters);
    if (scene.slow > 0) {
      ctx.fillStyle = 'rgba(65,166,246,.12)';
      ctx.fillRect(-4, -4, view.width + 8, view.height + 8);
      ctx.fillStyle = 'rgba(41,54,111,.35)';
      ctx.fillRect(-4, -4, 7, view.height + 8);
      ctx.fillRect(view.width - 3, -4, 7, view.height + 8);
    }
    if (scene.flash > 0) {
      ctx.fillStyle = `rgba(177,62,83,${Math.min(0.28, scene.flash)})`;
      ctx.fillRect(-4, -4, view.width + 8, view.height + 8);
    }
    ctx.setTransform(1, 0, 0, 1, 0, 0);
  }

  return { view, resize, setStyle, render, characterArt, clearText: () => { texts.clear(); layouts.clear(); } };
}

/* ---------- Effects: tiny particle system shared by hits, dust and weather ---------- */

const BURSTS = {
  good: { colors: [PAL.yellow, PAL.white, PAL.lime], count: 18, speed: 70, gravity: 120, size: [1, 2], life: 0.6 },
  bad: { colors: [PAL.red, PAL.plum, PAL.orange], count: 14, speed: 60, gravity: 200, size: [1, 2], life: 0.55 },
  dust: { colors: ['rgba(244,244,244,.7)'], count: 1, speed: 6, gravity: 0, size: [2, 2], life: 0.45 },
  star: { colors: [PAL.yellow, PAL.white], count: 8, speed: 36, gravity: 40, size: [1, 1], life: 0.7 },
  coin: { colors: [PAL.yellow, PAL.white], count: 5, speed: 28, gravity: 30, size: [1, 1], life: 0.35 },
  poof: { colors: [PAL.white, PAL.silver, PAL.straw], count: 26, speed: 55, gravity: 20, size: [1, 3], life: 0.9 },
};

export function burst(particles, x, y, kind, scrollVelocity = 0) {
  const config = BURSTS[kind];
  for (let i = 0; i < config.count; i += 1) {
    const angle = Math.random() * Math.PI * 2;
    const speed = config.speed * (0.4 + Math.random() * 0.6);
    const [minSize, maxSize] = config.size;
    particles.push({
      x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed - (kind === 'good' ? 30 : 0) + scrollVelocity * (kind === 'dust' ? 1 : 0),
      gravity: config.gravity, color: config.colors[i % config.colors.length],
      size: minSize + Math.round(Math.random() * (maxSize - minSize)), life: config.life, max: config.life,
    });
  }
}

export function updateParticles(particles, dt) {
  for (let i = particles.length - 1; i >= 0; i -= 1) {
    const particle = particles[i];
    particle.life -= dt;
    if (particle.life <= 0) { particles.splice(i, 1); continue; }
    particle.vy += particle.gravity * dt;
    particle.x += particle.vx * dt;
    particle.y += particle.vy * dt;
  }
}

export function weather(particles, biomeId, view, dt, scrollVelocity) {
  if (biomeId === 'snow' && Math.random() < dt * 22) {
    particles.push({ x: Math.random() * view.width, y: -2, vx: (Math.random() - 0.5) * 8, vy: 14 + scrollVelocity * 0.6, gravity: 0, color: PAL.white, size: Math.random() < 0.3 ? 2 : 1, life: 9, max: 9 });
  }
  if ((biomeId === 'forest' || biomeId === 'dusk') && Math.random() < dt * 1.6) {
    const colors = biomeId === 'forest' ? [PAL.orange, PAL.yellow] : [PAL.straw, PAL.yellow];
    particles.push({ x: Math.random() * view.width, y: -2, vx: 10 + Math.random() * 10, vy: 12 + scrollVelocity * 0.7, gravity: 0, color: colors[Math.floor(Math.random() * 2)], size: 1, life: 10, max: 10 });
  }
}
