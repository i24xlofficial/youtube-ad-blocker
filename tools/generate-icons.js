// Regenerates icons/icon{16,32,48,128}.png with zero dependencies.
// Design (white & red): red gradient tile with only slightly rounded corners +
// white YouTube-style play badge (rounded rectangle with the play triangle cut
// out so the red tile shows through). Rendered analytically with supersampling
// for smooth edges at every icon size.
// Usage: node tools/generate-icons.js
'use strict';

const fs = require('node:fs');
const path = require('node:path');
const zlib = require('node:zlib');

// ---------- PNG encoder ----------
function crc32(buf) {
  let c;
  const table = crc32.table || (crc32.table = (() => {
    const t = new Uint32Array(256);
    for (let n = 0; n < 256; n++) {
      c = n;
      for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
      t[n] = c >>> 0;
    }
    return t;
  })());
  let crc = 0xffffffff;
  for (let i = 0; i < buf.length; i++) crc = table[(crc ^ buf[i]) & 0xff] ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, 'ascii');
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([len, typeBuf, data, crcBuf]);
}

function encodePng(width, height, rgba) {
  const stride = width * 4;
  const raw = Buffer.alloc((stride + 1) * height);
  for (let y = 0; y < height; y++) {
    raw[y * (stride + 1)] = 0; // filter: none
    rgba.copy(raw, y * (stride + 1) + 1, y * stride, (y + 1) * stride);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // color type: RGBA
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', zlib.deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

// ---------- math helpers ----------
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;
const mix3 = (c1, c2, t) => [lerp(c1[0], c2[0], t), lerp(c1[1], c2[1], t), lerp(c1[2], c2[2], t)];
const smooth = (t) => {
  t = clamp(t, 0, 1);
  return t * t * (3 - 2 * t);
};

function sdRoundRect(x, y, half, r) {
  const qx = Math.abs(x) - (half - r);
  const qy = Math.abs(y) - (half - r);
  return Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - r;
}

// Composite a straight-alpha source over a straight-alpha destination.
function over(dst, src) {
  const sa = src[3];
  if (sa <= 0) return dst;
  if (!dst || dst[3] <= 0) return src;
  const da = dst[3];
  const oa = sa + da * (1 - sa);
  return [
    (src[0] * sa + dst[0] * da * (1 - sa)) / oa,
    (src[1] * sa + dst[1] * da * (1 - sa)) / oa,
    (src[2] * sa + dst[2] * da * (1 - sa)) / oa,
    oa,
  ];
}

// ---------- shapes (normalized coords: centre 0,0; tile spans -0.46..0.46) ----------
const TILE_HALF = 0.46;
const TILE_RADIUS = 0.075; // much less rounded than a squircle

function tileColor(x, y) {
  if (sdRoundRect(x, y, TILE_HALF, TILE_RADIUS) > 0) return null;

  // Diagonal bright red -> deep red gradient (brand red #e11d2e family).
  const t = clamp((x + y + TILE_HALF * 2) / (TILE_HALF * 4), 0, 1);
  let c = mix3([255, 70, 86], [186, 14, 36], smooth(t * 0.9 + 0.05));

  // Soft glossy highlight in the top-left.
  const sheen = Math.exp(-(((x + 0.17) ** 2) / 0.055 + ((y + 0.27) ** 2) / 0.028)) * 0.2;
  c = c.map((v) => v + (255 - v) * sheen);

  // Gentle darkening toward the bottom edge for depth.
  const vig = Math.exp(-(((x - 0.05) ** 2) / 0.18 + ((y - 0.45) ** 2) / 0.05)) * 0.22;
  c = c.map((v) => v * (1 - vig));

  return [c[0], c[1], c[2], 1];
}

// Rounded rectangle ("YouTube play badge" silhouette).
function inRoundedRect(x, y, cx, cy, hw, hh, r) {
  const qx = Math.abs(x - cx) - (hw - r);
  const qy = Math.abs(y - cy) - (hh - r);
  return Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - r <= 0;
}

// Right-pointing isosceles triangle.
function inTri(x, y, cx, cy, w, h) {
  const left = cx - w / 2;
  const right = cx + w / 2;
  if (x < left || x > right) return false;
  const half = ((right - x) / w) * (h / 2);
  return Math.abs(y - cy) <= half;
}

function colorAt(x, y) {
  let c = tileColor(x, y);
  if (!c) return null;

  const cx = 0;
  const cy = 0.005;
  const hw = 0.288;
  const hh = 0.205;
  const radius = 0.055; // less rounded play badge

  // Layered drop shadow under the white badge for depth.
  for (let k = 3; k >= 1; k--) {
    if (inRoundedRect(x, y, cx, cy + 0.012 * k, hw + 0.004 * k, hh + 0.004 * k, radius + 0.002 * k)) {
      c = over(c, [90, 8, 18, 0.24]);
    }
  }

  if (inRoundedRect(x, y, cx, cy, hw, hh, radius)) {
    // White YouTube-style badge with the play triangle cut out, so the red
    // tile gradient shows through the triangle.
    if (!inTri(x, y, cx + 0.03, cy, 0.19, 0.215)) {
      const t = clamp((y - (cy - hh)) / (2 * hh), 0, 1);
      const fill = mix3([255, 255, 255], [236, 236, 236], t);
      c = over(c, [fill[0], fill[1], fill[2], 1]);
    }
  }

  return c;
}

// ---------- rasterizer ----------
function renderIcon(size) {
  const out = Buffer.alloc(size * size * 4);
  const sub = size <= 32 ? 8 : 4; // more samples for tiny icons
  const inv = 1 / size;
  const samples = sub * sub;

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      let sr = 0, sg = 0, sb = 0, sa = 0;
      for (let sy = 0; sy < sub; sy++) {
        for (let sx = 0; sx < sub; sx++) {
          const ux = (x + (sx + 0.5) / sub) * inv - 0.5;
          const uy = (y + (sy + 0.5) / sub) * inv - 0.5;
          const c = colorAt(ux, uy);
          if (c && c[3] > 0) {
            const a = clamp(c[3], 0, 1);
            sr += c[0] * a;
            sg += c[1] * a;
            sb += c[2] * a;
            sa += a;
          }
        }
      }
      const i = (y * size + x) * 4;
      if (sa <= 0) continue;
      out[i] = Math.round(sr / sa);
      out[i + 1] = Math.round(sg / sa);
      out[i + 2] = Math.round(sb / sa);
      out[i + 3] = Math.round((sa / samples) * 255);
    }
  }
  return out;
}

const outDir = path.join(__dirname, '..', 'icons');
fs.mkdirSync(outDir, { recursive: true });

for (const size of [16, 32, 48, 128]) {
  const png = encodePng(size, size, renderIcon(size));
  const file = path.join(outDir, `icon${size}.png`);
  fs.writeFileSync(file, png);
  console.log(`wrote ${path.relative(process.cwd(), file)} (${png.length} bytes)`);
}
