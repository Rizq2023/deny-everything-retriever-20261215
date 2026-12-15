// Deny Everything: a golden retriever, enthroned in the crater of his own sofa,
// wearing the evidence as a wig, one paw on the remote. Nothing happened here.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { deflateSync } from "node:zlib";

const W = 1024, H = 1024, SS = 2, SW = W * SS, SH = H * SS;
const buf = new Float32Array(SW * SH * 3);
type RGB = [number, number, number];
const hex = (s: string): RGB => [parseInt(s.slice(1, 3), 16), parseInt(s.slice(3, 5), 16), parseInt(s.slice(5, 7), 16)];
const INK = hex("#3A2A20"), WHITE = hex("#FFFFFF"), FLUFF = hex("#FFFDF6"),
  GOLD = hex("#E8A83E"), GOLD_D = hex("#C97F22"), GOLD_L = hex("#F6C667"), CREAM = hex("#FBEED3"),
  TEAL = hex("#2E6B6B"), TEAL_D = hex("#1F4F4F"), TEAL_L = hex("#3E8585"),
  WALL = hex("#F3E2C7"), WALL_D = hex("#EAD3AC"), FLOOR = hex("#B07A4A"), FLOOR_D = hex("#96633A"),
  RUG = hex("#B84A39"), PINK = hex("#E88A7A");

function px(x: number, y: number, c: RGB, a = 1) {
  if (x < 0 || y < 0 || x >= SW || y >= SH) return;
  const i = (y * SW + x) * 3;
  buf[i] += (c[0] - buf[i]) * a; buf[i + 1] += (c[1] - buf[i + 1]) * a; buf[i + 2] += (c[2] - buf[i + 2]) * a;
}
// coordinates below are in 1024-space; helpers scale by SS
function ellipse(cx: number, cy: number, rx: number, ry: number, c: RGB, rot = 0, a = 1) {
  const cs = Math.cos(rot), sn = Math.sin(rot), R = Math.max(rx, ry) + 2;
  for (let y = Math.floor((cy - R) * SS); y < (cy + R) * SS; y++)
    for (let x = Math.floor((cx - R) * SS); x < (cx + R) * SS; x++) {
      const dx = x / SS - cx, dy = y / SS - cy;
      const u = (dx * cs + dy * sn) / rx, v = (-dx * sn + dy * cs) / ry;
      if (u * u + v * v <= 1) px(x, y, c, a);
    }
}
function oEllipse(cx: number, cy: number, rx: number, ry: number, c: RGB, rot = 0, w = 5) {
  ellipse(cx, cy, rx + w, ry + w, INK, rot); ellipse(cx, cy, rx, ry, c, rot);
}
function rrect(cx: number, cy: number, hw: number, hh: number, r: number, c: RGB, rot = 0) {
  const cs = Math.cos(rot), sn = Math.sin(rot), R = Math.hypot(hw, hh) + 2;
  for (let y = Math.floor((cy - R) * SS); y < (cy + R) * SS; y++)
    for (let x = Math.floor((cx - R) * SS); x < (cx + R) * SS; x++) {
      const dx = x / SS - cx, dy = y / SS - cy;
      const u = Math.abs(dx * cs + dy * sn) - (hw - r), v = Math.abs(-dx * sn + dy * cs) - (hh - r);
      if (Math.hypot(Math.max(u, 0), Math.max(v, 0)) + Math.min(Math.max(u, v), 0) <= r) px(x, y, c);
    }
}
function oRrect(cx: number, cy: number, hw: number, hh: number, r: number, c: RGB, rot = 0, w = 5) {
  rrect(cx, cy, hw + w, hh + w, r + w, INK, rot); rrect(cx, cy, hw, hh, r, c, rot);
}
function line(x1: number, y1: number, x2: number, y2: number, w: number, c: RGB, a = 1) {
  const R = w + 2, len2 = (x2 - x1) ** 2 + (y2 - y1) ** 2;
  for (let y = Math.floor((Math.min(y1, y2) - R) * SS); y < (Math.max(y1, y2) + R) * SS; y++)
    for (let x = Math.floor((Math.min(x1, x2) - R) * SS); x < (Math.max(x1, x2) + R) * SS; x++) {
      const px_ = x / SS, py_ = y / SS;
      let t = len2 ? ((px_ - x1) * (x2 - x1) + (py_ - y1) * (y2 - y1)) / len2 : 0;
      t = Math.max(0, Math.min(1, t));
      if (Math.hypot(px_ - (x1 + t * (x2 - x1)), py_ - (y1 + t * (y2 - y1))) <= w) px(x, y, c, a);
    }
}
function poly(pts: [number, number][], c: RGB) {
  const ys = pts.map(p => p[1]), xs = pts.map(p => p[0]);
  for (let y = Math.floor(Math.min(...ys) * SS); y < Math.max(...ys) * SS; y++)
    for (let x = Math.floor(Math.min(...xs) * SS); x < Math.max(...xs) * SS; x++) {
      const px_ = x / SS, py_ = y / SS; let inside = false;
      for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
        const [xi, yi] = pts[i], [xj, yj] = pts[j];
        if (yi > py_ !== yj > py_ && px_ < ((xj - xi) * (py_ - yi)) / (yj - yi) + xi) inside = !inside;
      }
      if (inside) px(x, y, c);
    }
}
function oPoly(pts: [number, number][], c: RGB, w = 5) {
  for (let i = 0; i < pts.length; i++) line(pts[i][0], pts[i][1], pts[(i + 1) % pts.length][0], pts[(i + 1) % pts.length][1], w, INK);
  poly(pts, c);
}
function arc(cx: number, cy: number, r: number, a0: number, a1: number, w: number, c: RGB) {
  for (let y = Math.floor((cy - r - w - 2) * SS); y < (cy + r + w + 2) * SS; y++)
    for (let x = Math.floor((cx - r - w - 2) * SS); x < (cx + r + w + 2) * SS; x++) {
      const dx = x / SS - cx, dy = y / SS - cy;
      let ang = Math.atan2(dy, dx); if (ang < 0) ang += Math.PI * 2;
      if (Math.abs(Math.hypot(dx, dy) - r) <= w && ang >= a0 && ang <= a1) px(x, y, c);
    }
}
// a puff of sofa stuffing: clustered lobes, ink edge, soft top light
let seed = 1738;
const rnd = () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
function fluff(cx: number, cy: number, r: number, lobes = 6) {
  const pts: [number, number, number][] = [];
  for (let i = 0; i < lobes; i++) {
    const a = (i / lobes) * Math.PI * 2 + rnd() * 0.7, d = r * (0.35 + rnd() * 0.4);
    pts.push([cx + Math.cos(a) * d, cy + Math.sin(a) * d * 0.8, r * (0.45 + rnd() * 0.3)]);
  }
  pts.push([cx, cy, r * 0.62]);
  for (const [x, y, rr] of pts) ellipse(x, y, rr + 4, rr + 4, INK);
  for (const [x, y, rr] of pts) ellipse(x, y, rr, rr, FLUFF);
  ellipse(cx - r * 0.25, cy - r * 0.35, r * 0.4, r * 0.22, WHITE, -0.4, 0.8);
}

// ---- room ----
for (let y = 0; y < SH; y++) for (let x = 0; x < SW; x++) {
  const t = y / SH;
  px(x, y, t < 0.72 ? [WALL[0] + (WALL_D[0] - WALL[0]) * t, WALL[1] + (WALL_D[1] - WALL[1]) * t, WALL[2] + (WALL_D[2] - WALL[2]) * t] : FLOOR);
}
for (let i = 0; i < 7; i++) line(0, 760 + i * 42, 1024, 760 + i * 42, 2, FLOOR_D, 0.55);
ellipse(512, 905, 430, 95, RUG); ellipse(512, 905, 380, 78, hex("#C85A44")); ellipse(512, 905, 300, 58, RUG);
// crooked picture frame, knocked askew by the blast
oRrect(150, 150, 85, 65, 8, hex("#8A5A33"), -0.16, 4);
rrect(150, 150, 70, 50, 5, hex("#BFE0E8"), -0.16);
ellipse(128, 132, 26, 20, hex("#F6C667"), -0.16);
oPoly([[95, 185], [150, 140], [205, 185]], hex("#7BA05B"), 3);
// lamp, shade tilted
line(905, 700, 905, 380, 7, INK);
oPoly([[855, 380], [955, 380], [935, 285], [875, 285]], hex("#E8B84B"), 5);
ellipse(905, 700, 55, 14, INK);

// ---- exploded sofa ----
oRrect(512, 520, 360, 210, 55, TEAL, 0, 6);                 // back + base mass
oRrect(185, 600, 85, 165, 45, TEAL_L, 0.06, 6);              // left arm
oRrect(839, 600, 85, 165, 45, TEAL_L, -0.06, 6);             // right arm
oRrect(330, 470, 150, 120, 40, TEAL_L, -0.13, 5);            // left back cushion, blown sideways
oRrect(694, 470, 150, 120, 40, TEAL_L, 0.13, 5);             // right back cushion
oRrect(315, 665, 155, 75, 35, TEAL, 0.10, 5);                // left seat cushion tilted up
oRrect(709, 665, 155, 75, 35, TEAL, -0.10, 5);               // right seat cushion
ellipse(512, 640, 165, 105, TEAL_D);                          // the crater he sits in
ellipse(512, 625, 140, 88, hex("#173D3D"));
// burst seams: zigzag tears with stuffing escaping
for (const [sx, sy, dir] of [[330, 430, -1], [694, 430, 1], [250, 640, -1], [774, 640, 1]] as const) {
  let x = sx, y = sy;
  for (let i = 0; i < 6; i++) { const nx = x + dir * 16, ny = y + (i % 2 ? 20 : -6); line(x, y, nx, ny, 4, INK); x = nx; y = ny; }
  fluff(sx + dir * 55, sy + 28, 34);
}
// exposed springs bouncing out of the crater rim
for (const [sx, sy, ph] of [[392, 585, 0], [632, 575, 2], [455, 545, 4]] as const) {
  let px0 = sx, py0 = sy;
  for (let i = 1; i <= 14; i++) {
    const nx = sx + Math.sin(i * 1.15 + ph) * 17, ny = sy - i * 7;
    line(px0, py0, nx, ny, 4, hex("#8A8F98")); px0 = nx; py0 = ny;
  }
  ellipse(px0, py0 - 8, 13, 13, hex("#8A8F98")); ellipse(px0, py0 - 8, 8, 8, hex("#C9CDD4"));
}
// stuffing erupting behind him like a halo of evidence
fluff(350, 380, 62); fluff(674, 380, 62); fluff(300, 520, 48); fluff(724, 520, 48); fluff(512, 330, 46);

// ---- the accused, sitting proud at the epicentre ----
// tail curled out, wagging with total innocence
arc(700, 745, 78, -0.4, 2.4, 30, INK); arc(700, 745, 78, -0.4, 2.4, 24, GOLD);
ellipse(762, 688, 34, 24, GOLD_L, 0.7);
line(800, 650, 845, 625, 5, INK, 0.6); line(812, 690, 862, 680, 5, INK, 0.6);
// haunches + body
oEllipse(392, 725, 88, 78, GOLD, 0.3, 6);
oEllipse(632, 725, 88, 78, GOLD, -0.3, 6);
oEllipse(512, 640, 138, 165, GOLD, 0, 6);
ellipse(512, 665, 88, 128, CREAM);                            // chest
for (let i = 0; i < 5; i++) line(478 + i * 17, 585, 470 + i * 19, 640, 3, GOLD_L, 0.8); // chest fur
// front legs planted straight, paws squared like a gentleman
oRrect(452, 775, 34, 78, 30, GOLD, 0, 5);
oRrect(572, 775, 34, 78, 30, GOLD, 0, 5);
oEllipse(448, 852, 48, 26, GOLD_L, 0, 5);
oEllipse(576, 852, 48, 26, GOLD_L, 0, 5);
for (const fx of [448, 576]) for (const o of [-18, 0, 18]) line(fx + o, 838, fx + o, 862, 3, INK, 0.7);
// ears: long, floppy, unbothered
oEllipse(398, 395, 52, 105, GOLD_D, 0.28, 6);
oEllipse(626, 395, 52, 105, GOLD_D, -0.28, 6);
ellipse(405, 410, 28, 72, GOLD, 0.28, 0.7); ellipse(619, 410, 28, 72, GOLD, -0.28, 0.7);
// head held high
oEllipse(512, 385, 128, 118, GOLD, 0, 6);
ellipse(512, 330, 92, 58, GOLD_L, 0, 0.65);                   // forehead light
oEllipse(512, 452, 74, 56, CREAM, 0, 5);                      // muzzle
oEllipse(512, 420, 34, 24, INK, 0, 3);                        // nose
ellipse(500, 412, 12, 7, WHITE, -0.4, 0.85);
line(512, 444, 512, 462, 4, INK);
arc(486, 458, 27, 0.25, 1.65, 4, INK);                        // smug little smile, left
arc(538, 458, 27, 1.5, 2.9, 4, INK);                          // ...and right
ellipse(512, 492, 20, 13, PINK);                              // tongue tip, barely
line(512, 484, 512, 500, 3, hex("#C96A5A"));
// eyes: half-lidded, glancing sideways — "who, me?"
for (const ex of [458, 566]) {
  ellipse(ex, 368, 27, 21, WHITE);
  ellipse(ex + 11, 370, 11, 13, INK);                         // pupils slid to the side
  ellipse(ex + 15, 364, 4, 4, WHITE);
  arc(ex, 360, 29, Math.PI * 1.08, Math.PI * 1.92, 6, GOLD_D); // calm proud lid, not a scowl
  line(ex - 26, 352, ex + 26, 350, 4, INK);                   // level lid line: serene denial
}
// raised innocent brows, high and hopeful
arc(458, 314, 34, Math.PI * 1.18, Math.PI * 1.82, 6, GOLD_D);
arc(566, 314, 34, Math.PI * 1.18, Math.PI * 1.82, 6, GOLD_D);
// torn cushion flaps peeling open beside him, stuffing spilling out
oPoly([[300, 600], [385, 565], [400, 640], [320, 665]], TEAL_L, 5);
oPoly([[724, 600], [639, 565], [624, 640], [704, 665]], TEAL_L, 5);
fluff(352, 618, 36); fluff(672, 618, 36);
// two tall springs sprung clear of the crater, impossible to explain away
for (const [sx, sy, ph] of [[368, 660, 1], [656, 660, 3]] as const) {
  let qx = sx, qy = sy;
  for (let i = 1; i <= 16; i++) {
    const nx = sx + Math.sin(i * 1.2 + ph) * 20, ny = sy - i * 9;
    line(qx, qy, nx, ny, 5, hex("#7C828C")); qx = nx; qy = ny;
  }
  ellipse(qx, qy - 10, 15, 15, hex("#7C828C")); ellipse(qx, qy - 10, 9, 9, hex("#D6DAE0"));
}
// burst seam zigzags across both seat cushions, front and centre
for (const [sx, dir] of [[215, 1], [809, -1]] as const) {
  let x = sx, y = 700;
  for (let i = 0; i < 7; i++) { const nx = x + dir * 22, ny = y + (i % 2 ? 18 : -14); line(x, y, nx, ny, 4, INK); x = nx; y = ny; }
}
ellipse(425, 435, 24, 14, PINK, 0, 0.45); ellipse(599, 435, 24, 14, PINK, 0, 0.45); // cheeks
// THE WIG: one heroic tuft of stuffing perched on his head
fluff(548, 252, 58, 7);
fluff(492, 268, 36, 5);
line(600, 300, 640, 268, 4, INK, 0.55);                       // a strand escaping

// ---- paw of ownership on the remote (right cushion) ----
oRrect(742, 728, 62, 26, 12, hex("#2B2B33"), -0.18, 4);
for (let i = 0; i < 4; i++) ellipse(706 + i * 24, 722 - i * 4, 6, 6, i === 0 ? hex("#D94F3D") : hex("#9AA0AA"));
oEllipse(700, 700, 46, 30, GOLD_L, -0.25, 5);                 // paw draped over it
for (const o of [-16, 2, 20]) line(678 + o, 688, 672 + o, 712, 3, INK, 0.7);

// ---- fluff everywhere: drifting, settled, incriminating ----
const drift: [number, number, number][] = [
  [150, 330, 30], [880, 300, 36], [240, 210, 24], [790, 180, 26], [120, 540, 34], [905, 540, 30],
  [205, 760, 40], [835, 790, 42], [330, 880, 46], [690, 895, 50], [512, 925, 40], [150, 900, 38],
  [880, 905, 40], [420, 180, 20], [625, 150, 18], [285, 845, 30], [760, 855, 28],
];
for (const [x, y, r] of drift) fluff(x, y, r);
for (let i = 0; i < 46; i++) {                                 // loose fibres in the air
  const x = 60 + rnd() * 900, y = 90 + rnd() * 800;
  ellipse(x, y, 4 + rnd() * 7, 3 + rnd() * 5, WHITE, rnd() * 3, 0.9);
}
// dust stars of the recent explosion
for (const [x, y, r] of [[275, 300, 16], [755, 265, 14], [185, 455, 12], [845, 445, 13]] as const) {
  line(x - r, y, x + r, y, 4, hex("#D9A441")); line(x, y - r, x, y + r, 4, hex("#D9A441"));
  line(x - r * 0.7, y - r * 0.7, x + r * 0.7, y + r * 0.7, 3, hex("#D9A441"));
  line(x - r * 0.7, y + r * 0.7, x + r * 0.7, y - r * 0.7, 3, hex("#D9A441"));
}

// ---- downsample + PNG encode (stdlib only) ----
const raw = Buffer.alloc(H * (1 + W * 3));
for (let y = 0; y < H; y++) {
  raw[y * (1 + W * 3)] = 0;
  for (let x = 0; x < W; x++) {
    let r = 0, g = 0, b = 0;
    for (let dy = 0; dy < SS; dy++) for (let dx = 0; dx < SS; dx++) {
      const i = ((y * SS + dy) * SW + x * SS + dx) * 3;
      r += buf[i]; g += buf[i + 1]; b += buf[i + 2];
    }
    const o = y * (1 + W * 3) + 1 + x * 3, n = SS * SS;
    raw[o] = Math.round(r / n); raw[o + 1] = Math.round(g / n); raw[o + 2] = Math.round(b / n);
  }
}
const crcTable = new Int32Array(256);
for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; crcTable[n] = c; }
function crc32(b: Buffer): number {
  let c = 0xffffffff;
  for (let i = 0; i < b.length; i++) c = crcTable[(c ^ b[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function chunk(type: string, data: Buffer): Buffer {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type, "ascii"), data]);
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
}
const ihdr = Buffer.alloc(13);
ihdr.writeUInt32BE(W, 0); ihdr.writeUInt32BE(H, 4);
ihdr[8] = 8; ihdr[9] = 2; // 8-bit RGB
const png = Buffer.concat([
  Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
  chunk("IHDR", ihdr), chunk("IDAT", deflateSync(raw, { level: 9 })), chunk("IEND", Buffer.alloc(0)),
]);
if (png.length > 1024 * 1024) throw new Error(`png ${png.length} > 1MiB`);
mkdirSync("/output", { recursive: true });
writeFileSync("/output/entry.png", png);
const back = readFileSync("/output/entry.png");
if (!back.equals(png)) throw new Error("read-back mismatch");
if (back.readUInt32BE(16) !== 1024 || back.readUInt32BE(20) !== 1024) throw new Error("dimensions not 1024x1024");
console.log(`wrote entry.png ${png.length} bytes, 1024x1024`);
