import { newCanvas } from './canvas-factory.js';
import { CHARACTERS, PAL } from './sprites.js';
/**
 * The "soft" art style: the same world as the pixel sprites, painted with smooth vector shapes at screen
 * resolution. Every sprite keeps the pixel sprite's footprint (in art pixels) so layout and hit boxes are
 * unchanged; `aw`/`ah` give that footprint and `ox`/`oy` the extra margin fur and shadows may spill into.
 * Light falls from the top left, as in the pixel art.
 */

const TAU = Math.PI * 2;
const TILE = 64;

function seeded(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const hashText = (text) => [...text].reduce((acc, ch) => Math.imul(acc ^ ch.charCodeAt(0), 16777619) >>> 0, 2166136261);

const rgb = (hex) => { const v = parseInt(hex.slice(1, 7), 16); return [(v >> 16) & 255, (v >> 8) & 255, v & 255]; };
export function mix(a, b, t) {
  const A = rgb(a);
  const B = rgb(b);
  return `#${A.map((c, i) => Math.round(c + (B[i] - c) * t).toString(16).padStart(2, '0')).join('')}`;
}
export const alpha = (hex, a) => `rgba(${rgb(hex).join(',')},${a})`;
const INK = PAL.ink;
const LINE = alpha(PAL.ink, 0.88);

/** A canvas measured in art pixels: drawing happens in art units, the backing store is `density` times larger. */
export function surface(width, height, density, pad = 0) {
  const canvas = newCanvas();
  canvas.width = Math.max(1, Math.ceil((width + pad * 2) * density));
  canvas.height = Math.max(1, Math.ceil((height + pad * 2) * density));
  const ctx = canvas.getContext('2d');
  ctx.setTransform(density, 0, 0, density, pad * density, pad * density);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  Object.assign(canvas, { aw: width, ah: height, ox: pad, oy: pad, cw: canvas.width / density, ch: canvas.height / density });
  return { canvas, ctx };
}

/* ---------- Shape helpers ---------- */

function lit(ctx, cx, cy, rx, ry, [light, base, dark]) {
  const gradient = ctx.createRadialGradient(cx - rx * 0.35, cy - ry * 0.5, 0, cx, cy, Math.max(rx, ry) * 1.25);
  gradient.addColorStop(0, light);
  gradient.addColorStop(0.5, base);
  gradient.addColorStop(1, dark);
  return gradient;
}

function linear(ctx, x0, y0, x1, y1, stops) {
  const gradient = ctx.createLinearGradient(x0, y0, x1, y1);
  stops.forEach((color, i) => gradient.addColorStop(i / (stops.length - 1), color));
  return gradient;
}

/** An ellipse whose rim is made of small swept tufts, which is what makes a silhouette read as fur. */
function furPath(ctx, cx, cy, rx, ry, rand, { tufts = 18, depth = 0.14, rotation = 0 } = {}) {
  const cos = Math.cos(rotation);
  const sin = Math.sin(rotation);
  const at = (angle, scale) => {
    const x = Math.cos(angle) * rx * scale;
    const y = Math.sin(angle) * ry * scale;
    return [cx + x * cos - y * sin, cy + x * sin + y * cos];
  };
  const step = TAU / tufts;
  const phase = rand() * step;
  ctx.beginPath();
  ctx.moveTo(...at(phase, 1 - depth * 0.35));
  for (let i = 0; i < tufts; i += 1) {
    const a0 = phase + i * step;
    const tip = at(a0 + step * (0.55 + rand() * 0.15), 1 + depth * (0.55 + rand() * 0.6));
    ctx.quadraticCurveTo(...at(a0 + step * 0.2, 1 + depth * 0.3), ...tip);
    ctx.quadraticCurveTo(...at(a0 + step * 0.95, 1 + depth * 0.05), ...at(a0 + step, 1 - depth * 0.35));
  }
  ctx.closePath();
}

/** Short strands inside a clipped shape: light ones toward the light, darker ones in the shade. */
function strands(ctx, rand, cx, cy, rx, ry, [light, , dark], count, width = 0.2) {
  ctx.lineCap = 'round';
  ctx.lineWidth = width;
  for (let i = 0; i < count; i += 1) {
    const angle = rand() * TAU;
    const r = Math.sqrt(rand()) * 0.92;
    const x = cx + Math.cos(angle) * rx * r;
    const y = cy + Math.sin(angle) * ry * r;
    const shade = ((x - cx) / rx) * 0.6 + ((y - cy) / ry) * 0.8;
    const dir = Math.atan2(Math.sin(angle) * 0.6 + 0.45, Math.cos(angle));
    const length = 0.45 + rand() * 0.7;
    ctx.strokeStyle = shade < -0.05 ? alpha(light, 0.75) : alpha(dark, 0.4);
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + Math.cos(dir + 0.7) * length * 0.5, y + Math.sin(dir + 0.7) * length * 0.5, x + Math.cos(dir) * length, y + Math.sin(dir) * length);
    ctx.stroke();
  }
}

function furBlob(ctx, rand, { cx, cy, rx, ry, colors, tufts, depth, rotation = 0, outline = LINE, line = 0.65, count = 0 }) {
  furPath(ctx, cx, cy, rx, ry, rand, { tufts, depth, rotation });
  if (outline) {
    ctx.strokeStyle = outline;
    ctx.lineWidth = line;
    ctx.stroke();
  }
  ctx.fillStyle = lit(ctx, cx, cy, rx, ry, colors);
  ctx.fill();
  if (count) {
    ctx.save();
    ctx.clip();
    strands(ctx, rand, cx, cy, rx, ry, colors, count);
    ctx.restore();
  }
}

function ellipse(ctx, cx, cy, rx, ry, rotation = 0) {
  ctx.beginPath();
  ctx.ellipse(cx, cy, Math.max(0.01, rx), Math.max(0.01, ry), rotation, 0, TAU);
}

function roundRect(ctx, x, y, w, h, r) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}
export { roundRect };

function outlined(ctx, fill, line = 0.6, stroke = LINE) {
  ctx.strokeStyle = stroke;
  ctx.lineWidth = line;
  ctx.stroke();
  ctx.fillStyle = fill;
  ctx.fill();
}

/** A triangle whose sides bow outward, so ears and tufts are soft rather than geometric. */
function earPath(ctx, a, tip, b, bulge) {
  const cx = (a[0] + tip[0] + b[0]) / 3;
  const cy = (a[1] + tip[1] + b[1]) / 3;
  const control = (p, q) => {
    const mx = (p[0] + q[0]) / 2;
    const my = (p[1] + q[1]) / 2;
    const length = Math.hypot(mx - cx, my - cy) || 1;
    return [mx + ((mx - cx) / length) * bulge, my + ((my - cy) / length) * bulge];
  };
  ctx.beginPath();
  ctx.moveTo(...a);
  ctx.quadraticCurveTo(...control(a, tip), ...tip);
  ctx.quadraticCurveTo(...control(tip, b), ...b);
  ctx.closePath();
}

function sparkle(ctx, x, y, r, color = '#ffffff') {
  ctx.fillStyle = color;
  ellipse(ctx, x, y, r, r);
  ctx.fill();
}

/* ---------- Characters ---------- */

const EARS = {
  fox: { a: [1.4, 4.4], tip: [2.3, -2.2], b: [6.4, 1.1], bulge: 0.45, tipped: true },
  shiba: { a: [1.6, 3.8], tip: [2.9, -0.9], b: [6.5, 0.9], bulge: 0.7, tipped: false },
  cat: { a: [1.5, 3.6], tip: [1.8, -1.6], b: [6.1, 0.8], bulge: 0.35, tipped: false },
};
const mirrorX = ([x, y]) => [16 - x, y];

function palette(species) {
  const c = CHARACTERS[species].colors;
  return {
    ...c,
    fur: [c.h, c.o, c.O],
    belly: [mix(c.w, '#ffffff', 0.5), c.w, mix(c.w, c.O, 0.35)],
    sock: [mix(c.d, '#ffffff', 0.3), c.d, mix(c.d, '#000000', 0.3)],
    scarf: [mix(c.s, '#ffffff', 0.35), c.s, c.S],
  };
}

function drawEars(ctx, rand, species, p, front) {
  const ear = EARS[species];
  for (const side of [0, 1]) {
    const pts = side ? [mirrorX(ear.b), mirrorX(ear.tip), mirrorX(ear.a)] : [ear.a, ear.tip, ear.b];
    earPath(ctx, ...pts, ear.bulge);
    outlined(ctx, lit(ctx, 8, 2, 7, 4, p.fur), 0.65);
    ctx.save();
    ctx.clip();
    if (ear.tipped) {
      ctx.fillStyle = p.d;
      ellipse(ctx, pts[1][0], pts[1][1] + 0.4, 2.2, 2.4);
      ctx.fill();
    }
    if (front) {
      // Inner ear: a pale fluffy triangle set inside the outer one.
      const [a, tip, b] = pts;
      const toward = (q, t) => [q[0] + (a[0] * 0.35 + b[0] * 0.35 + tip[0] * 0.3 - q[0]) * t, q[1] + (a[1] * 0.35 + b[1] * 0.35 + tip[1] * 0.3 - q[1]) * t];
      earPath(ctx, toward(a, 0.3), toward(tip, 0.35), toward(b, 0.3), ear.bulge * 0.6);
      ctx.fillStyle = species === 'cat' ? alpha(p.i, 0.9) : alpha(mix(p.i, p.w, 0.3), 0.95);
      ctx.fill();
      strands(ctx, rand, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2 - 0.6, 1.4, 1.2, [p.w, p.w, p.w], 6, 0.18);
    }
    ctx.restore();
  }
}

function drawScarfBand(ctx, y, p, sag = 1.2) {
  const band = () => {
    ctx.beginPath();
    ctx.moveTo(3.4, y);
    ctx.quadraticCurveTo(8, y + sag * 2, 12.6, y);
  };
  band();
  ctx.strokeStyle = LINE;
  ctx.lineWidth = 2.5;
  ctx.stroke();
  band();
  ctx.strokeStyle = linear(ctx, 0, y - 1, 0, y + 1.6, [p.scarf[0], p.scarf[1], p.scarf[2]]);
  ctx.lineWidth = 1.75;
  ctx.stroke();
  // Knitted ribs.
  ctx.strokeStyle = alpha(p.S, 0.5);
  ctx.lineWidth = 0.18;
  for (let x = 4.2; x < 12.2; x += 0.9) {
    const t = (x - 3.4) / 9.2;
    const cy = y + sag * 2 * t * (1 - t) * 2 * 0.5 + 0.1;
    ctx.beginPath();
    ctx.moveTo(x, cy - 0.7);
    ctx.lineTo(x + 0.15, cy + 0.6);
    ctx.stroke();
  }
}

function drawScarfTail(ctx, p, frame) {
  const wave = frame % 2 ? -0.5 : 0.5;
  ctx.beginPath();
  ctx.moveTo(10.2, 10.6);
  ctx.quadraticCurveTo(11.6 + wave, 12, 11.4 - wave * 0.6, 14.3);
  ctx.lineTo(13, 14.1);
  ctx.quadraticCurveTo(13.2 + wave, 12, 11.8, 10.4);
  ctx.closePath();
  outlined(ctx, linear(ctx, 10, 10, 13, 14, [p.scarf[0], p.s, p.S]), 0.6);
  ctx.strokeStyle = alpha(p.S, 0.9);
  ctx.lineWidth = 0.22;
  for (const x of [11.7, 12.2, 12.7]) {
    ctx.beginPath();
    ctx.moveTo(x - 0.1, 14.2);
    ctx.lineTo(x - 0.1 - wave * 0.3, 15);
    ctx.stroke();
  }
}

function drawLeg(ctx, x, length, p, showPad) {
  const top = 15;
  const bottom = 15.6 + length;
  roundRect(ctx, x - 1.35, top, 2.7, bottom - top, 1.3);
  outlined(ctx, linear(ctx, x - 1.3, 0, x + 1.3, 0, p.sock), 0.6);
  ellipse(ctx, x, bottom - 0.4, 1.55, 0.95);
  outlined(ctx, lit(ctx, x, bottom - 0.4, 1.5, 1, p.sock), 0.55);
  if (showPad) {
    ctx.fillStyle = alpha(p.i, 0.95);
    ellipse(ctx, x, bottom - 0.3, 0.75, 0.45);
    ctx.fill();
    for (const dx of [-0.8, 0, 0.8]) {
      ellipse(ctx, x + dx, bottom - 1.05, 0.28, 0.24);
      ctx.fill();
    }
  }
}

function drawArm(ctx, rand, x, y, p, raised, side) {
  furBlob(ctx, rand, { cx: x, cy: y, rx: 1.25, ry: raised ? 1.9 : 1.75, rotation: raised ? side * 0.5 : side * -0.15, colors: p.fur, tufts: 8, depth: 0.12, line: 0.55 });
  ctx.fillStyle = alpha(p.w, 0.9);
  ellipse(ctx, x + side * 0.1, y + (raised ? -1.3 : 1.25), 0.8, 0.55);
  ctx.fill();
}

const LEG_LENGTHS = [[2, 4], [3, 3], [4, 2], [3, 3]];
const ARM_TOPS = [[11, 13], [12, 12], [13, 11], [12, 12]];

function drawTail(ctx, rand, species, p, frame) {
  if (species === 'fox') {
    const side = frame < 2 ? 1 : -1;
    const sway = frame % 2 ? 0.75 : 1;
    const cx = 8 + side * 3.9 * sway;
    const cy = 14.4;
    const rotation = side * (0.75 + (1 - sway) * 0.5);
    const rx = 2.6;
    const ry = 4.6;
    furPath(ctx, cx, cy, rx, ry, rand, { tufts: 16, depth: 0.16, rotation });
    ctx.strokeStyle = LINE;
    ctx.lineWidth = 0.65;
    ctx.stroke();
    ctx.fillStyle = lit(ctx, cx, cy, rx, ry, p.fur);
    ctx.fill();
    ctx.save();
    ctx.clip();
    // White brush tip at the far end of the tail.
    const tipX = cx + Math.sin(rotation) * ry * 0.95;
    const tipY = cy - Math.cos(rotation) * ry * 0.95;
    furPath(ctx, tipX, tipY, 2.6, 2.2, rand, { tufts: 10, depth: 0.2, rotation });
    ctx.fillStyle = lit(ctx, tipX, tipY, 2.6, 2.2, p.belly);
    ctx.fill();
    strands(ctx, rand, cx, cy, rx, ry, p.fur, 18);
    ctx.restore();
  } else if (species === 'shiba') {
    const cx = 12.3;
    const cy = 12.4 + (frame % 2) * 0.5;
    furBlob(ctx, rand, { cx, cy, rx: 2.3, ry: 2.2, colors: p.belly, tufts: 9, depth: 0.08, count: 6 });
    // The orange curl on top of the cream underside.
    ctx.strokeStyle = p.o;
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.arc(cx, cy, 1.1, Math.PI * 0.9, Math.PI * 2.4);
    ctx.stroke();
    sparkle(ctx, cx - 0.5, cy - 0.9, 0.35, alpha('#ffffff', 0.8));
  } else {
    const side = frame < 2 ? 1 : -1;
    const lift = frame % 2 ? 0.6 : 0;
    const path = () => {
      ctx.beginPath();
      ctx.moveTo(8.4, 16.2);
      ctx.bezierCurveTo(8 + side * 6, 16.5, 8 + side * 6.2, 11 + lift, 8 + side * 4.6, 7.8 + lift);
      ctx.quadraticCurveTo(8 + side * 3.8, 6.8 + lift, 8 + side * 3.4, 7.6 + lift);
    };
    path();
    ctx.strokeStyle = LINE;
    ctx.lineWidth = 2.3;
    ctx.stroke();
    path();
    ctx.strokeStyle = p.o;
    ctx.lineWidth = 1.5;
    ctx.stroke();
    path();
    ctx.strokeStyle = alpha(p.h, 0.8);
    ctx.lineWidth = 0.4;
    ctx.stroke();
  }
}

function drawCheekRuffs(ctx, rand, p, y, colors, spread = 5.9) {
  for (const side of [-1, 1]) {
    furBlob(ctx, rand, { cx: 8 + side * spread, cy: y, rx: 1.9, ry: 1.5, rotation: side * 0.4, colors, tufts: 9, depth: 0.22, line: 0.6 });
  }
}

function runnerFrame(species, frame, pose, density) {
  const { canvas, ctx } = surface(16, 20, density, 3);
  const p = palette(species);
  const seed = hashText(species);
  const r = (n) => seeded(seed + n * 7919);
  const legs = LEG_LENGTHS[pose === 'cheer' ? 1 : frame];
  drawLeg(ctx, 5.6, legs[0], p, legs[0] === 4);
  drawLeg(ctx, 10.4, legs[1], p, legs[1] === 4);
  furBlob(ctx, r(1), { cx: 8, cy: 13.5, rx: 4.6, ry: 3.4, colors: p.fur, tufts: 16, depth: 0.12, count: 22 });
  if (pose !== 'hurt') drawScarfTail(ctx, p, frame);
  const arms = pose === 'cheer' ? null : ARM_TOPS[frame];
  if (arms) {
    drawArm(ctx, r(2), 2.9, arms[0] + 1.6, p, false, -1);
    drawArm(ctx, r(3), 13.1, arms[1] + 1.6, p, false, 1);
  }
  drawScarfBand(ctx, 10, p);
  drawEars(ctx, r(4), species, p, false);
  if (species !== 'cat') drawCheekRuffs(ctx, r(5), p, 7.6, p.fur, 5.8);
  furBlob(ctx, r(6), { cx: 8, cy: 5.3, rx: 6.6, ry: 5, colors: p.fur, tufts: 22, depth: 0.11, count: 44 });
  if (species === 'fox') {
    // Pale fluff where the cheeks show from behind.
    ctx.save();
    furPath(ctx, 8, 5.3, 6.6, 5, r(6), { tufts: 22, depth: 0.11 });
    ctx.clip();
    for (const side of [-1, 1]) {
      furPath(ctx, 8 + side * 5.6, 8.8, 2, 1.6, r(7), { tufts: 8, depth: 0.25 });
      ctx.fillStyle = alpha(p.w, 0.85);
      ctx.fill();
    }
    ctx.restore();
  }
  if (pose === 'cheer') {
    drawArm(ctx, r(2), 2.2, 8.4, p, true, -1);
    drawArm(ctx, r(3), 13.8, 8.4, p, true, 1);
  }
  drawTail(ctx, r(8), species, p, pose === 'cheer' ? 1 : frame);
  if (pose === 'hurt') {
    ctx.globalCompositeOperation = 'source-atop';
    ctx.fillStyle = 'rgba(255,226,226,.3)';
    ctx.fillRect(-3, -3, 22, 26);
    ctx.globalCompositeOperation = 'source-over';
  }
  return canvas;
}

function drawEye(ctx, x, y, species, mood, p) {
  ctx.lineCap = 'round';
  if (mood === 'happy') {
    ctx.strokeStyle = species === 'cat' ? '#2a2440' : INK;
    ctx.lineWidth = 0.6;
    ctx.beginPath();
    ctx.moveTo(x - 1.05, y + 0.35);
    ctx.quadraticCurveTo(x, y - 1.35, x + 1.05, y + 0.35);
    ctx.stroke();
    return;
  }
  const sad = mood === 'sad';
  const ry = sad ? 1.0 : 1.3;
  const cy = sad ? y + 0.3 : y;
  if (species === 'cat') {
    ellipse(ctx, x, cy, 1.2, ry + 0.05);
    outlined(ctx, lit(ctx, x, cy, 1.2, ry, ['#fff3a8', PAL.yellow, '#d9a33a']), 0.45);
    ctx.fillStyle = INK;
    ellipse(ctx, x, cy + 0.05, 0.38, ry * 0.8);
    ctx.fill();
  } else {
    ellipse(ctx, x, cy, 1.05, ry);
    ctx.fillStyle = lit(ctx, x, cy, 1.05, ry, ['#5a4658', '#2a1f2d', '#140e18']);
    ctx.fill();
  }
  sparkle(ctx, x - 0.38, cy - ry * 0.4, 0.42);
  sparkle(ctx, x + 0.38, cy + ry * 0.35, 0.2);
  if (sad) {
    // Heavy lids and worried brows.
    ctx.save();
    ellipse(ctx, x, cy, 1.25, ry + 0.1);
    ctx.clip();
    ctx.fillStyle = species === 'cat' ? p.o : p.o;
    ctx.fillRect(x - 1.5, cy - ry - 0.2, 3, ry * 0.75);
    ctx.restore();
    ctx.strokeStyle = alpha(INK, 0.85);
    ctx.lineWidth = 0.42;
    const inner = x < 8 ? 1 : -1;
    ctx.beginPath();
    ctx.moveTo(x - inner * 1.1, y - 1.2);
    ctx.lineTo(x + inner * 0.9, y - 1.9);
    ctx.stroke();
  }
}

function portrait(species, mood, density) {
  const { canvas, ctx } = surface(16, 16, density, 2.5);
  const p = palette(species);
  const seed = hashText(`${species}-face`);
  const r = (n) => seeded(seed + n * 104729);
  drawEars(ctx, r(1), species, p, true);
  // Scarf under the chin; the chin fur overlaps it.
  ctx.save();
  roundRect(ctx, 3.3, 12.6, 9.4, 2.9, 1.4);
  outlined(ctx, linear(ctx, 0, 12.6, 0, 15.5, p.scarf), 0.6);
  ctx.restore();
  const ruff = species === 'cat' ? p.fur : p.belly;
  drawCheekRuffs(ctx, r(2), p, 10.2, ruff, 5.7);
  const head = { cx: 8, cy: 7.6, rx: 6.8, ry: 5.5 };
  furBlob(ctx, r(3), { ...head, colors: p.fur, tufts: 24, depth: 0.1, count: 30 });
  ctx.save();
  furPath(ctx, head.cx, head.cy, head.rx, head.ry, r(3), { tufts: 24, depth: 0.1 });
  ctx.clip();
  if (species === 'fox') {
    for (const side of [-1, 1]) {
      furPath(ctx, 8 + side * 3.6, 11.4, 3.6, 2.9, r(4 + side), { tufts: 12, depth: 0.2 });
      ctx.fillStyle = lit(ctx, 8 + side * 3.6, 11.4, 3.6, 2.9, p.belly);
      ctx.fill();
    }
    furPath(ctx, 8, 12.4, 2.6, 1.8, r(6), { tufts: 10, depth: 0.2 });
    ctx.fill();
  } else if (species === 'shiba') {
    furPath(ctx, 8, 11.4, 4.4, 2.9, r(4), { tufts: 14, depth: 0.15 });
    ctx.fillStyle = lit(ctx, 8, 11.4, 4.4, 2.9, p.belly);
    ctx.fill();
    // The cream "eyebrow" dots shibas are known for.
    for (const x of [5.2, 10.8]) {
      ctx.fillStyle = alpha(p.w, 0.95);
      ellipse(ctx, x, 5.7, 0.75, 0.5, x < 8 ? -0.3 : 0.3);
      ctx.fill();
    }
  } else {
    furPath(ctx, 8, 11, 3.1, 2.1, r(4), { tufts: 12, depth: 0.15 });
    ctx.fillStyle = alpha(p.h, 0.9);
    ctx.fill();
  }
  ctx.restore();
  // Blush.
  ctx.fillStyle = alpha('#ff8a9a', mood === 'happy' ? 0.6 : 0.38);
  for (const x of [3.7, 12.3]) {
    ellipse(ctx, x, 10.1, 1.15, 0.62);
    ctx.fill();
  }
  drawEye(ctx, 5.1, 8.1, species, mood, p);
  drawEye(ctx, 10.9, 8.1, species, mood, p);
  if (mood === 'sad') {
    ctx.fillStyle = alpha('#9fdcff', 0.95);
    ctx.beginPath();
    ctx.moveTo(11.6, 9.3);
    ctx.quadraticCurveTo(12.4, 10.5, 11.6, 10.9);
    ctx.quadraticCurveTo(10.9, 10.5, 11.6, 9.3);
    ctx.fill();
  }
  // Nose.
  ctx.beginPath();
  ctx.moveTo(7.15, 9.75);
  ctx.quadraticCurveTo(8, 9.35, 8.85, 9.75);
  ctx.quadraticCurveTo(8.6, 10.55, 8, 10.65);
  ctx.quadraticCurveTo(7.4, 10.55, 7.15, 9.75);
  if (species === 'cat') outlined(ctx, '#ff9aa2', 0.35);
  else {
    ctx.fillStyle = INK;
    ctx.fill();
  }
  sparkle(ctx, 7.7, 9.8, 0.2, alpha('#ffffff', 0.8));
  // Mouth.
  ctx.strokeStyle = species === 'cat' ? alpha(PAL.white, 0.7) : alpha(PAL.plum, 0.95);
  ctx.lineWidth = 0.36;
  if (mood === 'happy') {
    ctx.beginPath();
    ctx.moveTo(6.7, 10.95);
    ctx.quadraticCurveTo(8, 11.35, 9.3, 10.95);
    ctx.quadraticCurveTo(9.1, 13.1, 8, 13.1);
    ctx.quadraticCurveTo(6.9, 13.1, 6.7, 10.95);
    ctx.fillStyle = '#6b2a4a';
    ctx.fill();
    ctx.save();
    ctx.clip();
    ctx.fillStyle = '#ff8fa0';
    ellipse(ctx, 8, 13.1, 1.3, 0.9);
    ctx.fill();
    ctx.restore();
  } else if (mood === 'sad') {
    ctx.beginPath();
    ctx.moveTo(7, 12.1);
    ctx.quadraticCurveTo(8, 11.3, 9, 12.1);
    ctx.stroke();
  } else {
    ctx.beginPath();
    ctx.moveTo(8, 10.6);
    ctx.lineTo(8, 11);
    ctx.moveTo(6.9, 10.85);
    ctx.quadraticCurveTo(7.4, 11.65, 8, 11);
    ctx.quadraticCurveTo(8.6, 11.65, 9.1, 10.85);
    ctx.stroke();
  }
  if (species === 'cat') {
    ctx.strokeStyle = alpha(PAL.silver, 0.7);
    ctx.lineWidth = 0.18;
    for (const side of [-1, 1]) {
      for (const dy of [-0.35, 0.35]) {
        ctx.beginPath();
        ctx.moveTo(8 + side * 2.4, 10.4 + dy);
        ctx.quadraticCurveTo(8 + side * 4.4, 10 + dy * 2, 8 + side * 6.2, 10.2 + dy * 3);
        ctx.stroke();
      }
    }
  }
  return canvas;
}

/** Same shape as sprites.buildCharacter: run[0..3], cheer, hurt, portrait { calm, happy, sad }. */
export function buildSoftCharacter(species, density) {
  return {
    run: [0, 1, 2, 3].map((frame) => runnerFrame(species, frame, 'run', density)),
    cheer: runnerFrame(species, 1, 'cheer', density),
    hurt: runnerFrame(species, 0, 'hurt', density),
    portrait: Object.fromEntries(['calm', 'happy', 'sad'].map((mood) => [mood, portrait(species, mood, Math.max(density, 8))])),
  };
}

/* ---------- Gatekeepers (24×26 like the owl) ---------- */

function keeperEyes(ctx, pose, [lx, rx], y, draw) {
  for (const x of [lx, rx]) {
    if (pose === 'blink') {
      ctx.strokeStyle = INK;
      ctx.lineWidth = 0.55;
      ctx.beginPath();
      ctx.moveTo(x - 1.3, y);
      ctx.quadraticCurveTo(x, y + 0.9, x + 1.3, y);
      ctx.stroke();
    } else if (pose === 'laugh') {
      ctx.strokeStyle = INK;
      ctx.lineWidth = 0.6;
      ctx.beginPath();
      ctx.moveTo(x - 1.3, y + 0.4);
      ctx.quadraticCurveTo(x, y - 1.5, x + 1.3, y + 0.4);
      ctx.stroke();
    } else if (pose === 'hit') {
      // Dizzy spirals.
      ctx.strokeStyle = PAL.red;
      ctx.lineWidth = 0.4;
      ctx.beginPath();
      for (let t = 0; t < 3 * TAU; t += 0.3) ctx.lineTo(x + Math.cos(t) * t * 0.08, y + Math.sin(t) * t * 0.08);
      ctx.stroke();
    } else draw(x, y);
  }
}

function owl(pose, density) {
  const { canvas, ctx } = surface(24, 26, density, 2);
  const rand = seeded(311);
  // Book.
  roundRect(ctx, 2, 22, 20, 3.6, 0.8);
  outlined(ctx, linear(ctx, 0, 22, 0, 25.6, ['#d85a6f', PAL.red, '#7a2745']), 0.6);
  roundRect(ctx, 2.8, 21.2, 18.4, 1.6, 0.6);
  outlined(ctx, linear(ctx, 0, 21.2, 0, 22.8, ['#ffffff', '#e7e3d8']), 0.45);
  ctx.strokeStyle = alpha(PAL.silver, 0.8);
  ctx.lineWidth = 0.15;
  for (const y of [21.7, 22.2]) { ctx.beginPath(); ctx.moveTo(3.4, y); ctx.lineTo(20.6, y); ctx.stroke(); }
  // Wings, body, belly.
  const feathers = [mix(PAL.sand, '#ffffff', 0.2), PAL.wood, PAL.bark];
  for (const side of [-1, 1]) furBlob(ctx, rand, { cx: 12 + side * 7.6, cy: 15.4, rx: 2.6, ry: 4.8, rotation: side * -0.25, colors: [PAL.wood, PAL.bark, '#3d2a24'], tufts: 9, depth: 0.12 });
  furBlob(ctx, rand, { cx: 12, cy: 14, rx: 8, ry: 7.6, colors: feathers, tufts: 28, depth: 0.07, count: 30 });
  for (const side of [-1, 1]) {
    earPath(ctx, [12 + side * 3.2, 7.4], [12 + side * 6.8, 4.6], [12 + side * 6.4, 8.6], 0.3);
    outlined(ctx, PAL.wood, 0.55);
  }
  ellipse(ctx, 12, 17.4, 4.9, 3.9);
  ctx.fillStyle = lit(ctx, 12, 17.4, 4.9, 3.9, ['#fff1c9', PAL.straw, PAL.sand]);
  ctx.fill();
  ctx.strokeStyle = alpha(PAL.wood, 0.7);
  ctx.lineWidth = 0.28;
  for (let row = 0; row < 3; row += 1) {
    for (let i = 0; i < 4 - (row === 2 ? 1 : 0); i += 1) {
      const x = 12 - 3 + i * 2 + (row % 2) + (row === 2 ? 0 : -0.5);
      const y = 15.8 + row * 1.5;
      ctx.beginPath();
      ctx.arc(x, y, 0.7, 0.15 * Math.PI, 0.85 * Math.PI);
      ctx.stroke();
    }
  }
  // Face discs, eyes, beak.
  for (const x of [8.4, 15.6]) {
    ellipse(ctx, x, 11.2, 3.7, 3.5);
    outlined(ctx, lit(ctx, x, 11.2, 3.7, 3.5, ['#ffffff', '#f6eedb', '#d9c7a3']), 0.4, alpha(PAL.bark, 0.7));
  }
  keeperEyes(ctx, pose, [8.4, 15.6], 11.2, (x, y) => {
    ellipse(ctx, x, y, 2.1, 2.1);
    outlined(ctx, lit(ctx, x, y, 2.1, 2.1, ['#fff2a0', PAL.yellow, '#e09a3a']), 0.4);
    ctx.fillStyle = INK;
    ellipse(ctx, x + 0.15, y + 0.1, 1.15, 1.2);
    ctx.fill();
    sparkle(ctx, x - 0.35, y - 0.5, 0.45);
  });
  ctx.beginPath();
  if (pose === 'laugh') {
    ctx.moveTo(10.8, 13.2); ctx.lineTo(13.2, 13.2); ctx.lineTo(12, 14.5); ctx.closePath();
    outlined(ctx, PAL.orange, 0.4);
    ctx.beginPath();
    ctx.moveTo(11, 14.8); ctx.quadraticCurveTo(12, 16.4, 13, 14.8); ctx.closePath();
    outlined(ctx, PAL.red, 0.4);
  } else {
    ctx.moveTo(10.9, 13); ctx.quadraticCurveTo(12, 12.6, 13.1, 13); ctx.quadraticCurveTo(12.5, 14.6, 12, 15.2); ctx.quadraticCurveTo(11.5, 14.6, 10.9, 13);
    outlined(ctx, linear(ctx, 0, 12.6, 0, 15.2, ['#ffb27a', PAL.orange, '#c24f33']), 0.4);
  }
  // Feet over the book.
  ctx.fillStyle = PAL.orange;
  for (const x of [9.4, 14.6]) for (const dx of [-0.7, 0, 0.7]) { ellipse(ctx, x + dx, 21.5, 0.45, 0.6); ctx.fill(); }
  // Mortarboard.
  roundRect(ctx, 7.2, 3.8, 9.6, 3, 1);
  outlined(ctx, linear(ctx, 0, 3.8, 0, 6.8, [PAL.navy, PAL.dusk]), 0.55);
  ctx.beginPath();
  ctx.moveTo(2.6, 3.4); ctx.lineTo(12, 0.6); ctx.lineTo(21.4, 3.4); ctx.lineTo(12, 6.1); ctx.closePath();
  outlined(ctx, linear(ctx, 3, 0, 21, 6, ['#4a5578', PAL.dusk, PAL.navy]), 0.6);
  ctx.strokeStyle = PAL.yellow;
  ctx.lineWidth = 0.4;
  ctx.beginPath(); ctx.moveTo(12, 3.3); ctx.quadraticCurveTo(18, 3.4, 20.6, 4.2); ctx.lineTo(20.6, 7.4); ctx.stroke();
  roundRect(ctx, 20, 7.2, 1.2, 2.2, 0.5);
  outlined(ctx, PAL.yellow, 0.3);
  sparkle(ctx, 12, 3.3, 0.5, PAL.yellow);
  return canvas;
}

function mirror(pose, density) {
  const { canvas, ctx } = surface(24, 26, density, 2);
  // Stand.
  ellipse(ctx, 12, 24.6, 5.2, 1.4);
  outlined(ctx, linear(ctx, 0, 23, 0, 26, [PAL.wood, PAL.bark]), 0.55);
  roundRect(ctx, 10.8, 19.5, 2.4, 5, 0.8);
  outlined(ctx, linear(ctx, 10.8, 0, 13.2, 0, [PAL.sand, PAL.wood, PAL.bark]), 0.55);
  // Frame and glass.
  ellipse(ctx, 12, 10.6, 9.6, 10);
  outlined(ctx, lit(ctx, 12, 10.6, 9.6, 10, ['#fff4c0', PAL.yellow, '#c98c2f']), 0.7);
  ctx.strokeStyle = alpha('#a86a1e', 0.6);
  ctx.lineWidth = 0.25;
  ellipse(ctx, 12, 10.6, 8.8, 9.2);
  ctx.stroke();
  ellipse(ctx, 12, 10.6, 7.9, 8.3);
  ctx.fillStyle = linear(ctx, 5, 3, 19, 19, ['#c9f7ff', PAL.cyan, PAL.sky, '#3b7fd0']);
  ctx.fill();
  ctx.strokeStyle = alpha('#8a5a1b', 0.8);
  ctx.lineWidth = 0.4;
  ctx.stroke();
  ctx.save();
  ctx.clip();
  ctx.strokeStyle = 'rgba(255,255,255,.55)';
  ctx.lineWidth = 1.4;
  ctx.beginPath(); ctx.moveTo(6, 7); ctx.lineTo(10, 2); ctx.stroke();
  ctx.lineWidth = 0.6;
  ctx.beginPath(); ctx.moveTo(7.2, 9.4); ctx.lineTo(11.6, 3.6); ctx.stroke();
  if (pose === 'hit') {
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 0.4;
    ctx.beginPath(); ctx.moveTo(18.5, 3.5); ctx.lineTo(16, 7); ctx.lineTo(17, 9); ctx.lineTo(14.6, 12.4); ctx.moveTo(16, 7); ctx.lineTo(19.2, 8.6); ctx.stroke();
  }
  ctx.restore();
  // Gem on top.
  ctx.beginPath(); ctx.moveTo(12, -0.6); ctx.lineTo(13.4, 0.8); ctx.lineTo(12, 2.2); ctx.lineTo(10.6, 0.8); ctx.closePath();
  outlined(ctx, linear(ctx, 11, -0.6, 13, 2.2, ['#ff8a9a', PAL.red]), 0.4);
  // Face.
  keeperEyes(ctx, pose, [9.2, 14.8], 10.2, (x, y) => {
    ellipse(ctx, x, y, 1.1, 1.45);
    ctx.fillStyle = PAL.navy;
    ctx.fill();
    sparkle(ctx, x - 0.35, y - 0.55, 0.42);
  });
  ctx.fillStyle = alpha('#ff8a9a', 0.5);
  for (const x of [7.4, 16.6]) { ellipse(ctx, x, 12.4, 1.1, 0.6); ctx.fill(); }
  ctx.strokeStyle = PAL.navy;
  ctx.lineWidth = 0.4;
  ctx.beginPath();
  if (pose === 'laugh') {
    ctx.moveTo(10.4, 13.2); ctx.quadraticCurveTo(12, 13.6, 13.6, 13.2); ctx.quadraticCurveTo(13.2, 15.6, 12, 15.6); ctx.quadraticCurveTo(10.8, 15.6, 10.4, 13.2);
    outlined(ctx, PAL.red, 0.4, PAL.navy);
  } else if (pose === 'hit') {
    ctx.moveTo(10.8, 14.4); ctx.quadraticCurveTo(12, 13.4, 13.2, 14.4); ctx.stroke();
  } else {
    ctx.moveTo(10.8, 13.4); ctx.quadraticCurveTo(12, 14.4, 13.2, 13.4); ctx.stroke();
  }
  return canvas;
}

function bookworm(pose, density) {
  const { canvas, ctx } = surface(24, 26, density, 2);
  // Book cover and pages.
  roundRect(ctx, 1, 22.2, 22, 3.2, 0.8);
  outlined(ctx, linear(ctx, 0, 22, 0, 25.4, ['#d85a6f', PAL.red, '#7a2745']), 0.6);
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(12, 23);
    ctx.quadraticCurveTo(12 + side * 5, 21.2, 12 + side * 10.6, 22.6);
    ctx.lineTo(12 + side * 10.4, 18.4);
    ctx.quadraticCurveTo(12 + side * 5, 17, 12, 18.8);
    ctx.closePath();
    outlined(ctx, linear(ctx, 12, 0, 12 + side * 10, 0, ['#e3dccb', '#ffffff']), 0.5);
    ctx.strokeStyle = alpha(PAL.silver, 0.9);
    ctx.lineWidth = 0.2;
    for (const t of [0.35, 0.55, 0.75]) {
      ctx.beginPath();
      ctx.moveTo(12 + side * 2, 19.4 + t * 3);
      ctx.quadraticCurveTo(12 + side * 5, 18 + t * 3, 12 + side * 9, 19.2 + t * 3);
      ctx.stroke();
    }
  }
  const green = [PAL.lime, PAL.green, PAL.teal];
  for (const [cy, r] of [[18.6, 2.6], [15.8, 3]]) {
    ellipse(ctx, 12, cy, r, r * 0.9);
    outlined(ctx, lit(ctx, 12, cy, r, r, green), 0.6);
    ctx.strokeStyle = alpha(PAL.teal, 0.5);
    ctx.lineWidth = 0.25;
    ctx.beginPath(); ctx.arc(12, cy - r * 0.2, r * 0.75, 0.2 * Math.PI, 0.8 * Math.PI); ctx.stroke();
  }
  // Antennae.
  ctx.strokeStyle = LINE;
  ctx.lineWidth = 0.45;
  for (const side of [-1, 1]) {
    ctx.beginPath(); ctx.moveTo(12 + side * 1.8, 3.4); ctx.quadraticCurveTo(12 + side * 2.6, 0.8, 12 + side * 4, 0.4); ctx.stroke();
    ellipse(ctx, 12 + side * 4, 0.4, 0.75, 0.75);
    outlined(ctx, PAL.yellow, 0.35);
  }
  ellipse(ctx, 12, 8.4, 5.6, 5.2);
  outlined(ctx, lit(ctx, 12, 8.4, 5.6, 5.2, green), 0.65);
  sparkle(ctx, 9.4, 4.6, 0.9, 'rgba(255,255,255,.35)');
  ctx.fillStyle = alpha('#ff8a9a', 0.55);
  for (const x of [8.2, 15.8]) { ellipse(ctx, x, 10.6, 1, 0.55); ctx.fill(); }
  // Glasses.
  keeperEyes(ctx, pose, [9.7, 14.3], 7.8, (x, y) => {
    ctx.fillStyle = INK;
    ellipse(ctx, x, y, 0.75, 0.9);
    ctx.fill();
    sparkle(ctx, x - 0.25, y - 0.35, 0.28);
  });
  ctx.strokeStyle = INK;
  ctx.lineWidth = 0.42;
  for (const x of [9.7, 14.3]) {
    ellipse(ctx, x, 7.8, 1.95, 1.85);
    ctx.fillStyle = 'rgba(255,255,255,.22)';
    ctx.fill();
    ctx.stroke();
  }
  ctx.beginPath(); ctx.moveTo(11.6, 7.6); ctx.quadraticCurveTo(12, 7.2, 12.4, 7.6); ctx.stroke();
  ctx.beginPath();
  if (pose === 'laugh') {
    ctx.moveTo(10.6, 10.6); ctx.quadraticCurveTo(12, 11, 13.4, 10.6); ctx.quadraticCurveTo(13, 12.8, 12, 12.8); ctx.quadraticCurveTo(11, 12.8, 10.6, 10.6);
    outlined(ctx, PAL.red, 0.4, INK);
  } else {
    ctx.moveTo(10.8, 10.8); ctx.quadraticCurveTo(12, pose === 'hit' ? 10.2 : 11.7, 13.2, 10.8); ctx.stroke();
  }
  return canvas;
}

export function buildSoftKeepers(density) {
  const poses = ['idle', 'blink', 'hit', 'laugh'];
  const build = (paintPose) => Object.fromEntries(poses.map((pose) => [pose, paintPose(pose, density)]));
  return { owl: build(owl), mirror: build(mirror), bookworm: build(bookworm) };
}

/* ---------- Props: each painted inside the pixel prop's footprint ---------- */

function leafyClump(ctx, rand, cx, cy, rx, ry, colors, outline = alpha(PAL.moss, 0.95)) {
  furPath(ctx, cx, cy, rx, ry, rand, { tufts: Math.max(7, Math.round((rx + ry) * 1.6)), depth: 0.1 });
  ctx.strokeStyle = outline;
  ctx.lineWidth = 0.6;
  ctx.stroke();
  ctx.fillStyle = lit(ctx, cx, cy, rx, ry, colors);
  ctx.fill();
}

const LEAVES = [PAL.lime, PAL.green, PAL.teal];
const PROP_PAINTERS = {
  bush(ctx, rand) {
    leafyClump(ctx, rand, 2.8, 3.2, 2.6, 1.9, LEAVES);
    leafyClump(ctx, rand, 6.4, 3.3, 2.5, 1.8, LEAVES);
    leafyClump(ctx, rand, 4.5, 2.3, 2.8, 2.1, LEAVES);
    for (const [x, y] of [[3.6, 1.8], [5.6, 2.6]]) sparkle(ctx, x, y, 0.35, alpha('#ffffff', 0.4));
  },
  flowers(ctx, rand) {
    ctx.strokeStyle = PAL.teal;
    ctx.lineWidth = 0.35;
    for (const [x, y] of [[1.2, 1.2], [3.6, 2.4], [5.6, 1]]) {
      ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(x + 0.3, y + 1.4, x + 0.1, 4); ctx.stroke();
    }
    [[1.2, 1.2, PAL.red], [3.6, 2.4, PAL.white], [5.6, 1, PAL.white]].forEach(([x, y, petal]) => {
      for (let i = 0; i < 5; i += 1) {
        const a = (i / 5) * TAU + rand();
        ellipse(ctx, x + Math.cos(a) * 0.55, y + Math.sin(a) * 0.55, 0.5, 0.5);
        ctx.fillStyle = petal;
        ctx.fill();
      }
      sparkle(ctx, x, y, 0.35, PAL.yellow);
    });
  },
  rock(ctx) {
    ctx.beginPath();
    ctx.moveTo(0.6, 4.6); ctx.quadraticCurveTo(0.2, 2.2, 2.4, 1); ctx.quadraticCurveTo(4.6, -0.1, 6.4, 1.2); ctx.quadraticCurveTo(8, 2.6, 7.4, 4.6); ctx.closePath();
    outlined(ctx, lit(ctx, 4, 2.8, 4, 2.4, ['#ffffff', PAL.silver, PAL.slate]), 0.55);
    ctx.strokeStyle = alpha(PAL.slate, 0.6);
    ctx.lineWidth = 0.25;
    ctx.beginPath(); ctx.moveTo(4.4, 1.6); ctx.quadraticCurveTo(5.2, 3, 4.6, 4.4); ctx.stroke();
  },
  mushroom(ctx) {
    roundRect(ctx, 2, 2.6, 2, 2.3, 0.7);
    outlined(ctx, linear(ctx, 2, 0, 4, 0, ['#ffffff', '#efe5d3']), 0.45);
    ctx.beginPath(); ctx.moveTo(0.3, 3); ctx.quadraticCurveTo(0.2, 0.1, 3, 0.1); ctx.quadraticCurveTo(5.8, 0.1, 5.7, 3); ctx.closePath();
    outlined(ctx, lit(ctx, 3, 1.5, 3, 1.8, ['#ff8a8a', PAL.red, '#7a2745']), 0.5);
    for (const [x, y, r] of [[1.6, 1.6, 0.45], [3.4, 0.9, 0.5], [4.6, 2.2, 0.35]]) sparkle(ctx, x, y, r, '#fff7ee');
  },
  log(ctx) {
    roundRect(ctx, 0.4, 0.4, 9.2, 3.2, 1.5);
    outlined(ctx, linear(ctx, 0, 0.4, 0, 3.6, [PAL.sand, PAL.wood, PAL.bark]), 0.55);
    ellipse(ctx, 1.9, 2, 1.4, 1.55);
    outlined(ctx, lit(ctx, 1.9, 2, 1.4, 1.5, ['#fff0c8', PAL.straw, PAL.sand]), 0.4, alpha(PAL.bark, 0.9));
    ctx.strokeStyle = alpha(PAL.wood, 0.7);
    ctx.lineWidth = 0.2;
    ctx.beginPath(); ctx.ellipse(1.9, 2, 0.7, 0.8, 0, 0, TAU); ctx.stroke();
    ctx.strokeStyle = alpha(PAL.bark, 0.6);
    for (const x of [4.4, 6.6, 8.2]) { ctx.beginPath(); ctx.moveTo(x, 1); ctx.lineTo(x + 0.6, 1.6); ctx.stroke(); }
  },
  lamp(ctx) {
    roundRect(ctx, 2, 3.4, 1, 8, 0.4);
    outlined(ctx, linear(ctx, 2, 0, 3, 0, [PAL.slate, PAL.dusk]), 0.4);
    ellipse(ctx, 2.5, 11.4, 1.6, 0.6);
    outlined(ctx, PAL.dusk, 0.4);
    roundRect(ctx, 0.5, 0.4, 4, 3.2, 1.2);
    outlined(ctx, lit(ctx, 2.5, 1.8, 2, 1.6, ['#ffffff', '#fff2b0', PAL.yellow]), 0.5);
    ctx.beginPath(); ctx.moveTo(0.2, 0.7); ctx.quadraticCurveTo(2.5, -0.6, 4.8, 0.7); ctx.closePath();
    outlined(ctx, PAL.dusk, 0.4);
  },
  lantern(ctx) {
    roundRect(ctx, 2.1, 5, 0.8, 5.6, 0.3);
    outlined(ctx, PAL.bark, 0.35);
    ellipse(ctx, 2.5, 10.6, 1.5, 0.5);
    outlined(ctx, PAL.bark, 0.35);
    ellipse(ctx, 2.5, 3, 2.2, 2.1);
    outlined(ctx, lit(ctx, 2.5, 3, 2.2, 2.1, ['#ffb08a', PAL.red, '#7a2745']), 0.5);
    ctx.strokeStyle = alpha(PAL.yellow, 0.7);
    ctx.lineWidth = 0.18;
    for (const rx of [0.8, 1.6]) { ellipse(ctx, 2.5, 3, rx, 2); ctx.stroke(); }
    sparkle(ctx, 2.5, 3.1, 0.7, alpha(PAL.yellow, 0.9));
    roundRect(ctx, 1.6, 0.4, 1.8, 0.8, 0.3);
    outlined(ctx, PAL.ink, 0.25);
  },
  fence(ctx) {
    for (const y of [2.2, 4.2]) {
      roundRect(ctx, 0.4, y, 12.2, 1.2, 0.5);
      outlined(ctx, linear(ctx, 0, y, 0, y + 1.2, [PAL.straw, PAL.sand]), 0.4, alpha(PAL.bark, 0.95));
    }
    for (const x of [0.4, 4.4, 8.4]) {
      ctx.beginPath();
      ctx.moveTo(x, 6.6); ctx.lineTo(x, 1.2); ctx.quadraticCurveTo(x + 1.1, -0.4, x + 2.2, 1.2); ctx.lineTo(x + 2.2, 6.6); ctx.closePath();
      outlined(ctx, linear(ctx, x, 0, x + 2.2, 0, ['#fff0c8', PAL.straw, PAL.sand]), 0.45, alpha(PAL.bark, 0.95));
    }
  },
  signpost(ctx) {
    roundRect(ctx, 4.3, 4.2, 1.4, 5.4, 0.5);
    outlined(ctx, linear(ctx, 4.3, 0, 5.7, 0, [PAL.sand, PAL.wood, PAL.bark]), 0.45);
    ctx.beginPath();
    ctx.moveTo(1, 0.5); ctx.lineTo(7.6, 0.5); ctx.lineTo(9.4, 2.4); ctx.lineTo(7.6, 4.3); ctx.lineTo(1, 4.3); ctx.quadraticCurveTo(0.5, 2.4, 1, 0.5);
    outlined(ctx, linear(ctx, 0, 0.5, 0, 4.3, ['#fff0c8', PAL.straw, PAL.sand]), 0.55);
    ctx.strokeStyle = alpha(PAL.bark, 0.75);
    ctx.lineWidth = 0.35;
    for (const [x0, x1, y] of [[2, 6.6, 1.8], [2, 5.2, 3]]) { ctx.beginPath(); ctx.moveTo(x0, y); ctx.lineTo(x1, y); ctx.stroke(); }
  },
  wheat(ctx, rand) {
    for (const x of [1, 2.6, 4.2, 5.8, 7.2]) {
      const top = 0.6 + rand() * 1.6;
      ctx.strokeStyle = '#b8814f';
      ctx.lineWidth = 0.3;
      ctx.beginPath(); ctx.moveTo(x, 7); ctx.quadraticCurveTo(x + 0.3, 4.6, x + (rand() - 0.5) * 0.8, top + 1.2); ctx.stroke();
      for (let i = 0; i < 4; i += 1) {
        for (const side of [-1, 1]) {
          ellipse(ctx, x + side * 0.35, top + i * 0.65, 0.32, 0.5, side * 0.5);
          ctx.fillStyle = i === 0 ? '#fff0b0' : PAL.yellow;
          ctx.fill();
        }
      }
    }
  },
  snowman(ctx) {
    const snow = ['#ffffff', '#f2f6fb', '#b8c8dc'];
    ellipse(ctx, 3.5, 9, 3.2, 2.9);
    outlined(ctx, lit(ctx, 3.5, 9, 3.2, 2.9, snow), 0.5);
    ellipse(ctx, 3.5, 4.4, 2.3, 2.1);
    outlined(ctx, lit(ctx, 3.5, 4.4, 2.3, 2.1, snow), 0.5);
    ctx.strokeStyle = PAL.wood;
    ctx.lineWidth = 0.35;
    for (const side of [-1, 1]) { ctx.beginPath(); ctx.moveTo(3.5 + side * 2.2, 7.2); ctx.lineTo(3.5 + side * 3.6, 5.6); ctx.stroke(); }
    roundRect(ctx, 1.6, 6, 3.8, 1, 0.5);
    outlined(ctx, PAL.red, 0.3);
    roundRect(ctx, 2, 0.2, 3, 2.2, 0.4);
    outlined(ctx, PAL.ink, 0.2);
    roundRect(ctx, 1.2, 2.2, 4.6, 0.6, 0.3);
    outlined(ctx, PAL.ink, 0.2);
    for (const x of [2.8, 4.2]) sparkle(ctx, x, 4, 0.3, PAL.ink);
    ctx.beginPath(); ctx.moveTo(3.4, 4.6); ctx.lineTo(5.4, 5.1); ctx.lineTo(3.4, 5.3); ctx.closePath();
    ctx.fillStyle = PAL.orange;
    ctx.fill();
    for (const y of [8.4, 10]) sparkle(ctx, 3.5, y, 0.3, PAL.ink);
  },
  haystack(ctx, rand) {
    ctx.beginPath();
    ctx.moveTo(0.4, 7.6); ctx.quadraticCurveTo(0, 0.4, 6, 0.3); ctx.quadraticCurveTo(12, 0.4, 11.6, 7.6); ctx.closePath();
    outlined(ctx, lit(ctx, 6, 3.6, 6, 4, ['#fff0b0', PAL.straw, PAL.sand]), 0.55, alpha(PAL.bark, 0.95));
    ctx.save();
    ctx.clip();
    ctx.lineWidth = 0.2;
    for (let i = 0; i < 40; i += 1) {
      const x = rand() * 12;
      const y = rand() * 8;
      ctx.strokeStyle = rand() < 0.5 ? alpha(PAL.yellow, 0.9) : alpha('#a8664a', 0.6);
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + (rand() - 0.5) * 1.2, y + 0.9); ctx.stroke();
    }
    ctx.restore();
  },
  tree(ctx, rand, w, h) {
    const r = (w - 3) / 2;
    const cx = r + 1;
    const cy = r;
    roundRect(ctx, cx - 1.7, cy + r - 5, 3.4, h - (cy + r - 5), 1);
    outlined(ctx, linear(ctx, cx - 1.7, 0, cx + 1.7, 0, [PAL.sand, PAL.wood, PAL.bark]), 0.55);
    [[0, -0.5, 0.58], [-0.5, -0.2, 0.52], [0.5, -0.2, 0.52], [0, 0.05, 0.62], [-0.42, 0.4, 0.5], [0.42, 0.4, 0.5]]
      .forEach(([x, y, size]) => leafyClump(ctx, rand, cx + x * r, cy + y * r, size * r, size * r * 0.92, LEAVES));
    for (let i = 0; i < 10; i += 1) {
      const a = rand() * TAU;
      const d = Math.sqrt(rand()) * r * 0.75;
      const x = cx + Math.cos(a) * d;
      const y = cy + Math.sin(a) * d;
      if ((x - cx) + (y - cy) < 0) sparkle(ctx, x, y, 0.5 + rand() * 0.4, alpha('#ffffff', 0.25));
    }
  },
  pine(ctx, rand, w, h, snow = false) {
    const cx = w / 2;
    const trunkTop = h - 4;
    roundRect(ctx, cx - 1.3, trunkTop - 1, 2.6, 5, 0.6);
    outlined(ctx, linear(ctx, cx - 1.3, 0, cx + 1.3, 0, [PAL.wood, PAL.bark]), 0.5);
    [[0, 0.42, 0.45], [0.22, 0.68, 0.72], [0.45, 0.9, 1]].forEach(([top, bottom, spread]) => {
      const y0 = top * trunkTop;
      const y1 = bottom * trunkTop;
      const half = spread * (w / 2 - 0.5);
      ctx.beginPath();
      ctx.moveTo(cx, y0 - 0.4);
      ctx.quadraticCurveTo(cx + half * 0.4, y0 + (y1 - y0) * 0.5, cx + half, y1);
      const scallops = Math.max(3, Math.round(half));
      for (let i = 1; i <= scallops * 2; i += 1) {
        const x = cx + half - (half * 2 * i) / (scallops * 2);
        ctx.quadraticCurveTo(x + half / scallops / 2, y1 + 1, x, y1 - (i % 2 ? -0.4 : 0.2));
      }
      ctx.quadraticCurveTo(cx - half * 0.4, y0 + (y1 - y0) * 0.5, cx, y0 - 0.4);
      ctx.closePath();
      outlined(ctx, linear(ctx, cx - half, 0, cx + half, 0, ['#2f8a63', PAL.pine, PAL.moss]), 0.6);
      if (snow) {
        ctx.save();
        ctx.clip();
        ctx.fillStyle = lit(ctx, cx, y0, half, 3, ['#ffffff', '#f4f8fc', '#c9d8e8']);
        ctx.beginPath();
        ctx.moveTo(cx - half, y0 - 1);
        ctx.lineTo(cx + half, y0 - 1);
        ctx.lineTo(cx + half, y0 + (y1 - y0) * 0.35);
        for (let i = 0; i <= 6; i += 1) ctx.quadraticCurveTo(cx + half - (i + 0.5) * half / 3, y0 + (y1 - y0) * (0.55 + (i % 2) * 0.1), cx + half - (i + 1) * half / 3, y0 + (y1 - y0) * 0.4);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
        for (let i = 0; i < 3; i += 1) sparkle(ctx, cx - half * 0.6 + rand() * half, y1 - 0.4, 0.45, '#ffffff');
      } else {
        ctx.strokeStyle = alpha(PAL.lime, 0.35);
        ctx.lineWidth = 0.3;
        ctx.beginPath(); ctx.moveTo(cx - 0.2, y0 + 1); ctx.quadraticCurveTo(cx - half * 0.4, y0 + (y1 - y0) * 0.6, cx - half * 0.7, y1 - 0.4); ctx.stroke();
      }
    });
  },
  house(ctx) {
    roundRect(ctx, 1, 7.4, 24, 8.2, 0.6);
    outlined(ctx, linear(ctx, 0, 7.4, 0, 15.6, ['#fff0c8', PAL.straw, PAL.sand]), 0.6);
    // Windows with warm light, and a door.
    for (const x of [3.6, 17.6]) {
      roundRect(ctx, x, 9.2, 3.8, 3.4, 0.5);
      outlined(ctx, linear(ctx, x, 9.2, x + 3.8, 12.6, ['#e9fbff', PAL.cyan, PAL.sky]), 0.5);
      ctx.strokeStyle = alpha(PAL.ink, 0.6);
      ctx.lineWidth = 0.25;
      ctx.beginPath(); ctx.moveTo(x + 1.9, 9.2); ctx.lineTo(x + 1.9, 12.6); ctx.moveTo(x, 10.9); ctx.lineTo(x + 3.8, 10.9); ctx.stroke();
      roundRect(ctx, x - 0.3, 12.5, 4.4, 0.8, 0.3);
      outlined(ctx, PAL.wood, 0.3);
    }
    ctx.beginPath(); ctx.moveTo(10.6, 15.5); ctx.lineTo(10.6, 11.8); ctx.quadraticCurveTo(12.9, 9.6, 15.2, 11.8); ctx.lineTo(15.2, 15.5); ctx.closePath();
    outlined(ctx, linear(ctx, 10.6, 0, 15.2, 0, [PAL.sand, PAL.wood, PAL.bark]), 0.5);
    sparkle(ctx, 14.2, 13.5, 0.35, PAL.yellow);
    // Roof.
    ctx.beginPath(); ctx.moveTo(0.2, 7.8); ctx.lineTo(6.8, 0.4); ctx.lineTo(19.2, 0.4); ctx.lineTo(25.8, 7.8); ctx.closePath();
    outlined(ctx, linear(ctx, 0, 0.4, 0, 7.8, ['#d85a6f', PAL.red, PAL.plum]), 0.65);
    ctx.save();
    ctx.clip();
    ctx.strokeStyle = alpha(PAL.plum, 0.55);
    ctx.lineWidth = 0.25;
    for (let y = 2.2; y < 8; y += 1.8) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(26, y); ctx.stroke();
      for (let x = (y * 1.1) % 2.4; x < 26; x += 2.4) { ctx.beginPath(); ctx.arc(x, y - 0.1, 1.2, 0.1 * Math.PI, 0.9 * Math.PI); ctx.stroke(); }
    }
    ctx.restore();
    roundRect(ctx, 0, 7.2, 26, 0.9, 0.4);
    outlined(ctx, PAL.plum, 0.4);
  },
};
PROP_PAINTERS.snowpine = (ctx, rand, w, h) => PROP_PAINTERS.pine(ctx, rand, w, h, true);

export function buildSoftProps(pixelProps, density) {
  return Object.fromEntries(Object.entries(pixelProps).map(([id, sprite], index) => {
    const { canvas, ctx } = surface(sprite.width, sprite.height, density, 1);
    PROP_PAINTERS[id]?.(ctx, seeded(index * 131 + 17), sprite.width, sprite.height);
    return [id, canvas];
  }));
}

const DECAL_PAINTERS = {
  manhole(ctx) {
    ellipse(ctx, 3, 2, 2.9, 1.8);
    outlined(ctx, lit(ctx, 3, 2, 2.9, 1.8, [PAL.silver, PAL.slate, '#3e4d63']), 0.4, alpha(PAL.dusk, 0.9));
    ctx.strokeStyle = alpha(PAL.dusk, 0.6);
    ctx.lineWidth = 0.2;
    for (const x of [1.8, 3, 4.2]) { ctx.beginPath(); ctx.moveTo(x, 0.7); ctx.lineTo(x, 3.3); ctx.stroke(); }
  },
  puddle(ctx) {
    ctx.beginPath();
    ctx.moveTo(1, 2); ctx.quadraticCurveTo(1.6, 0.2, 5, 0.6); ctx.quadraticCurveTo(9, 0.8, 8.4, 2.4); ctx.quadraticCurveTo(7.6, 4, 4, 3.6); ctx.quadraticCurveTo(0.4, 3.4, 1, 2);
    ctx.fillStyle = linear(ctx, 0, 0, 9, 4, ['rgba(220,244,255,.9)', 'rgba(143,195,217,.85)', 'rgba(110,160,190,.8)']);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,.8)';
    ctx.lineWidth = 0.3;
    ctx.beginPath(); ctx.moveTo(2.4, 1.4); ctx.lineTo(4.2, 1.2); ctx.stroke();
  },
  crack(ctx) {
    ctx.strokeStyle = alpha('#6d7e93', 0.85);
    ctx.lineWidth = 0.3;
    ctx.beginPath(); ctx.moveTo(0.3, 0.3); ctx.lineTo(1.4, 1.6); ctx.lineTo(2.2, 2); ctx.lineTo(3.4, 3.6); ctx.lineTo(4.7, 4.7); ctx.moveTo(2.2, 2); ctx.lineTo(3.6, 1.6); ctx.stroke();
  },
  leaf(ctx) {
    ctx.beginPath(); ctx.moveTo(0.4, 2.8); ctx.quadraticCurveTo(-0.2, 0.8, 1.6, 0.2); ctx.quadraticCurveTo(2.2, 2, 0.4, 2.8);
    ctx.fillStyle = linear(ctx, 0, 0, 2, 3, [PAL.yellow, PAL.orange]);
    ctx.fill();
    ctx.strokeStyle = alpha(PAL.red, 0.6);
    ctx.lineWidth = 0.12;
    ctx.beginPath(); ctx.moveTo(0.4, 2.8); ctx.lineTo(1.4, 0.6); ctx.stroke();
  },
  pebbles(ctx) {
    for (const [x, y, r] of [[0.6, 0.6, 0.55], [2.4, 1.3, 0.5], [1.4, 2.4, 0.45]]) {
      ellipse(ctx, x, y, r * 1.2, r);
      ctx.fillStyle = lit(ctx, x, y, r, r, ['#ffffff', PAL.silver, PAL.slate]);
      ctx.fill();
    }
  },
  ice(ctx) {
    ctx.beginPath();
    ctx.moveTo(0.4, 2.6); ctx.quadraticCurveTo(1, 0.2, 5, 0.3); ctx.quadraticCurveTo(10, 0.2, 9.4, 1.2); ctx.quadraticCurveTo(8, 2.4, 5, 2.7); ctx.closePath();
    ctx.fillStyle = linear(ctx, 0, 0, 10, 3, ['rgba(255,255,255,.95)', 'rgba(183,227,240,.9)', 'rgba(150,200,225,.85)']);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,.95)';
    ctx.lineWidth = 0.3;
    ctx.beginPath(); ctx.moveTo(2, 1.4); ctx.lineTo(4.6, 0.9); ctx.stroke();
  },
  prints(ctx) {
    ctx.fillStyle = alpha('#7c8ea6', 0.8);
    for (const [x, y] of [[0.8, 0.6], [2.2, 2.6], [0.8, 4.4]]) {
      ellipse(ctx, x, y, 0.55, 0.45); ctx.fill();
      for (const dx of [-0.45, 0, 0.45]) { ellipse(ctx, x + dx, y - 0.65, 0.17, 0.17); ctx.fill(); }
    }
  },
  straw(ctx) {
    ctx.strokeStyle = PAL.straw;
    ctx.lineWidth = 0.28;
    ctx.beginPath(); ctx.moveTo(0.2, 0.3); ctx.lineTo(2.8, 2.7); ctx.moveTo(0.6, 1.8); ctx.lineTo(2.2, 0.8); ctx.stroke();
  },
};

export function buildSoftDecals(pixelDecals, density) {
  return Object.fromEntries(Object.entries(pixelDecals).map(([id, sprite]) => {
    const { canvas, ctx } = surface(sprite.width, sprite.height, density, 0.5);
    DECAL_PAINTERS[id]?.(ctx);
    return [id, canvas];
  }));
}

export function buildSoftCoin(density) {
  return [1, 0.62, 0.16, 0.62].map((squash) => {
    const { canvas, ctx } = surface(7, 7, density, 0.5);
    const rx = 3.3 * squash;
    ellipse(ctx, 3.5, 3.5, Math.max(0.5, rx), 3.3);
    outlined(ctx, linear(ctx, 3.5 - rx, 0, 3.5 + rx, 7, ['#fff6c8', PAL.yellow, PAL.orange]), 0.45, '#8a4b2a');
    if (squash > 0.5) {
      ellipse(ctx, 3.5, 3.5, Math.max(0.3, rx * 0.62), 2.1);
      ctx.strokeStyle = alpha('#c96f2a', 0.7);
      ctx.lineWidth = 0.3;
      ctx.stroke();
      sparkle(ctx, 3.5 - rx * 0.4, 2.2, 0.55 * squash, 'rgba(255,255,255,.85)');
    }
    return canvas;
  });
}

export function buildSoftItemIcons(density) {
  const shield = surface(9, 9, density, 0.5);
  {
    const { ctx } = shield;
    ctx.beginPath();
    ctx.moveTo(0.5, 0.8); ctx.quadraticCurveTo(4.5, -0.2, 8.5, 0.8); ctx.quadraticCurveTo(8.6, 6, 4.5, 8.6); ctx.quadraticCurveTo(0.4, 6, 0.5, 0.8);
    outlined(ctx, linear(ctx, 0, 0, 9, 9, ['#e6fdff', PAL.cyan, PAL.sky, PAL.blue]), 0.55);
    ctx.strokeStyle = 'rgba(255,255,255,.85)';
    ctx.lineWidth = 0.45;
    ctx.beginPath(); ctx.moveTo(2, 1.8); ctx.quadraticCurveTo(2, 4.6, 3.6, 6.2); ctx.stroke();
  }
  const glass = surface(9, 8, density, 0.5);
  {
    const { ctx } = glass;
    for (const y of [0, 7]) { roundRect(ctx, 0.3, y, 8.4, 1, 0.4); outlined(ctx, linear(ctx, 0, 0, 9, 0, [PAL.sand, PAL.wood, PAL.bark]), 0.35); }
    ctx.beginPath();
    ctx.moveTo(1.4, 1); ctx.quadraticCurveTo(1.6, 3.4, 4.1, 4); ctx.quadraticCurveTo(1.6, 4.6, 1.4, 7); ctx.lineTo(7.6, 7); ctx.quadraticCurveTo(7.4, 4.6, 4.9, 4); ctx.quadraticCurveTo(7.4, 3.4, 7.6, 1); ctx.closePath();
    outlined(ctx, 'rgba(220,236,246,.85)', 0.4, alpha(PAL.slate, 0.9));
    ctx.save();
    ctx.clip();
    ctx.fillStyle = PAL.yellow;
    ellipse(ctx, 4.5, 2.4, 2.2, 1); ctx.fill();
    ellipse(ctx, 4.5, 7.2, 2.6, 1.8); ctx.fill();
    ctx.restore();
  }
  return { shield: shield.canvas, hourglass: glass.canvas };
}

/* ---------- Ground: a seamless strip, tiled vertically like the pixel one ---------- */

function wrapY(y, extent, draw) {
  draw(y);
  if (y - extent < 0) draw(y + TILE);
  if (y + extent > TILE) draw(y - TILE);
}

export function buildSoftGround(biomeId, biome, width, road, density) {
  const { canvas, ctx } = surface(width, TILE, density);
  const rand = seeded(hashText(biomeId) + width);
  const [grass, grassDark, grassLight] = biome.ground;
  const [roadBase, roadMid, roadDark, roadLight] = biome.road;
  const snowy = biome.roadStyle === 'snow';
  const right = road.left + road.width;
  ctx.fillStyle = grass;
  ctx.fillRect(0, 0, width, TILE);
  // Soft colour variation so the grass is never one flat tone.
  for (let i = 0; i < 26; i += 1) {
    const x = rand() * width;
    const y = rand() * TILE;
    const r = 6 + rand() * 12;
    const color = rand() < 0.55 ? grassDark : grassLight;
    wrapY(y, r, (cy) => {
      const g = ctx.createRadialGradient(x, cy, 0, x, cy, r);
      g.addColorStop(0, alpha(color, 0.35));
      g.addColorStop(1, alpha(color, 0));
      ctx.fillStyle = g;
      ctx.fillRect(x - r, cy - r, r * 2, r * 2);
    });
  }
  if (biome.groundStyle === 'field') {
    ctx.lineWidth = 0.9;
    for (let y = 0; y < TILE; y += 4) {
      ctx.strokeStyle = alpha(grassDark, 0.65);
      ctx.beginPath(); ctx.moveTo(0, y + 0.5); ctx.lineTo(road.left, y + 0.5); ctx.moveTo(right, y + 0.5); ctx.lineTo(width, y + 0.5); ctx.stroke();
      ctx.strokeStyle = alpha(grassLight, 0.45);
      ctx.lineWidth = 0.4;
      ctx.beginPath(); ctx.moveTo(0, y + 1.6); ctx.lineTo(road.left, y + 1.6); ctx.moveTo(right, y + 1.6); ctx.lineTo(width, y + 1.6); ctx.stroke();
      ctx.lineWidth = 0.9;
    }
  }
  // Grass blades (or snow sparkle on the snowy road).
  ctx.lineCap = 'round';
  for (let i = 0; i < (width * TILE) / 16; i += 1) {
    const x = rand() * width;
    if (x > road.left - 2 && x < right + 2) continue;
    const y = rand() * TILE;
    if (snowy) {
      if (rand() < 0.5) wrapY(y, 1, (cy) => sparkle(ctx, x, cy, 0.25 + rand() * 0.25, alpha('#ffffff', 0.9)));
      else wrapY(y, 1, (cy) => { ellipse(ctx, x, cy, 1.4, 0.5); ctx.fillStyle = alpha('#a9bdd3', 0.35); ctx.fill(); });
      continue;
    }
    const color = rand() < 0.6 ? grassDark : grassLight;
    const lean = (rand() - 0.5) * 1.2;
    const height = 1.2 + rand() * 1.4;
    ctx.strokeStyle = alpha(color, 0.9);
    ctx.lineWidth = 0.35;
    wrapY(y, 3, (cy) => {
      ctx.beginPath(); ctx.moveTo(x, cy); ctx.quadraticCurveTo(x + lean * 0.3, cy - height * 0.6, x + lean, cy - height); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(x + 0.4, cy); ctx.quadraticCurveTo(x + 0.4 - lean * 0.2, cy - height * 0.5, x + 0.5 - lean * 0.6, cy - height * 0.75); ctx.stroke();
    });
  }
  if (biomeId === 'town') {
    for (let i = 0; i < 14; i += 1) {
      const x = rand() < 0.5 ? rand() * (road.left - 3) : right + 3 + rand() * (width - right - 3);
      const y = rand() * TILE;
      const color = [PAL.white, PAL.yellow, '#ffb7c5'][i % 3];
      wrapY(y, 1, (cy) => sparkle(ctx, x, cy, 0.45, color));
    }
  }

  // Road surface.
  ctx.fillStyle = biome.roadStyle === 'cobble' ? roadMid : roadBase;
  ctx.fillRect(road.left, 0, road.width, TILE);
  if (biome.roadStyle === 'cobble') {
    for (let row = 0; row < TILE / 4; row += 1) {
      const shift = row % 2 ? 4 : 0;
      for (let x = road.left - shift; x < right; x += 8) {
        const left = Math.max(road.left + 0.3, x + 0.35);
        const stoneRight = Math.min(right - 0.3, x + 7.65);
        if (stoneRight - left < 1.5) continue;
        const tone = mix(roadBase, rand() < 0.3 ? roadLight : roadDark, rand() * 0.35);
        roundRect(ctx, left, row * 4 + 0.35, stoneRight - left, 3.3, 1.2);
        ctx.fillStyle = linear(ctx, 0, row * 4, 0, row * 4 + 4, [mix(tone, '#ffffff', 0.18), tone, mix(tone, roadDark, 0.4)]);
        ctx.fill();
        ctx.strokeStyle = alpha('#ffffff', 0.35);
        ctx.lineWidth = 0.3;
        ctx.beginPath(); ctx.moveTo(left + 1, row * 4 + 0.9); ctx.lineTo(left + 2.6, row * 4 + 0.9); ctx.stroke();
      }
    }
  } else {
    // Wheel ruts as soft bands, then pebbles and grit.
    [0.3, 0.7].forEach((share) => {
      const x = road.left + road.width * share;
      ctx.fillStyle = linear(ctx, x - 3.5, 0, x + 3.5, 0, [alpha(roadDark, 0), alpha(roadDark, snowy ? 0.45 : 0.6), alpha(roadDark, 0)]);
      ctx.fillRect(x - 3.5, 0, 7, TILE);
      ctx.fillStyle = linear(ctx, x - 3.5, 0, x - 1.5, 0, [alpha(roadLight, 0), alpha(roadLight, 0.35), alpha(roadLight, 0)]);
      ctx.fillRect(x - 3.5, 0, 2, TILE);
    });
    for (let i = 0; i < (road.width * TILE) / 18; i += 1) {
      const x = road.left + 1 + rand() * (road.width - 2);
      const y = rand() * TILE;
      const color = rand() < 0.5 ? roadLight : roadMid;
      const r = 0.25 + rand() * (rand() < 0.15 ? 0.7 : 0.3);
      wrapY(y, 1, (cy) => { ellipse(ctx, x, cy, r * 1.3, r); ctx.fillStyle = alpha(color, snowy ? 0.8 : 0.9); ctx.fill(); });
    }
    if (snowy) for (let i = 0; i < 30; i += 1) {
      const x = road.left + rand() * road.width;
      wrapY(rand() * TILE, 1, (cy) => sparkle(ctx, x, cy, 0.25, alpha('#ffffff', 0.85)));
    }
  }
  // The verge sinks the road: shadow along each edge, then a fringe of grass leaning over it.
  ctx.fillStyle = linear(ctx, road.left, 0, road.left + 3, 0, [alpha(biome.edge, 0.55), alpha(biome.edge, 0)]);
  ctx.fillRect(road.left, 0, 3, TILE);
  ctx.fillStyle = linear(ctx, right - 3, 0, right, 0, [alpha(biome.edge, 0), alpha(biome.edge, 0.55)]);
  ctx.fillRect(right - 3, 0, 3, TILE);
  ctx.strokeStyle = alpha(biome.edge, 0.9);
  ctx.lineWidth = 0.5;
  ctx.beginPath(); ctx.moveTo(road.left, 0); ctx.lineTo(road.left, TILE); ctx.moveTo(right, 0); ctx.lineTo(right, TILE); ctx.stroke();
  for (let y = 0; y < TILE; y += 1.1) {
    for (const [edge, dir] of [[road.left, 1], [right, -1]]) {
      const color = snowy ? (rand() < 0.5 ? '#ffffff' : grassDark) : rand() < 0.5 ? grassDark : grass;
      const reach = 0.8 + rand() * 1.4;
      ctx.strokeStyle = color;
      ctx.lineWidth = snowy ? 0.9 : 0.45;
      wrapY(y, 3, (cy) => {
        ctx.beginPath(); ctx.moveTo(edge - dir * 1.2, cy + 0.8); ctx.quadraticCurveTo(edge, cy, edge + dir * reach, cy - 0.6 - rand() * 0.6); ctx.stroke();
      });
    }
  }
  return canvas;
}
