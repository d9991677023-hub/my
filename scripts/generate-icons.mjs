import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { deflateSync } from 'node:zlib';

const __dirname = dirname(fileURLToPath(import.meta.url));
const publicDir = resolve(__dirname, '..', 'public');

const PNG_SIGNATURE = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);

// Precompute IEEE 802.3 CRC32 lookup table
const CRC_TABLE = new Uint32Array(256);
for (let n = 0; n < 256; n++) {
  let c = n;
  for (let k = 0; k < 8; k++) {
    c = (c & 1) !== 0 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  }
  CRC_TABLE[n] = c >>> 0;
}

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function makeChunk(type, data) {
  const typeBuf = Buffer.from(type, 'ascii');
  const lenBuf = Buffer.allocUnsafe(4);
  lenBuf.writeUInt32BE(data.length, 0);

  const crcInput = Buffer.concat([typeBuf, data]);
  const crcBuf = Buffer.allocUnsafe(4);
  crcBuf.writeUInt32BE(crc32(crcInput), 0);

  return Buffer.concat([lenBuf, typeBuf, data, crcBuf]);
}

function encodePngRgba(width, height, rgba) {
  const ihdr = Buffer.allocUnsafe(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // color type RGBA
  ihdr[10] = 0; // compression
  ihdr[11] = 0; // filter
  ihdr[12] = 0; // interlace

  const stride = width * 4 + 1;
  const raw = Buffer.allocUnsafe(stride * height);
  for (let y = 0; y < height; y++) {
    const rowStart = y * stride;
    raw[rowStart] = 0; // filter type 0 (None)
    const srcStart = y * width * 4;
    rgba.copy(raw, rowStart + 1, srcStart, srcStart + width * 4);
  }

  const compressed = deflateSync(raw, { level: 9 });
  return Buffer.concat([
    PNG_SIGNATURE,
    makeChunk('IHDR', ihdr),
    makeChunk('IDAT', compressed),
    makeChunk('IEND', Buffer.alloc(0)),
  ]);
}

function sdfRoundedRect(x, y, cx, cy, halfW, halfH, radius) {
  const dx = Math.abs(x - cx) - (halfW - radius);
  const dy = Math.abs(y - cy) - (halfH - radius);
  const ox = Math.max(dx, 0);
  const oy = Math.max(dy, 0);
  return Math.hypot(ox, oy) + Math.min(Math.max(dx, dy), 0) - radius;
}

function mixColor(base, overlay, alpha) {
  const a = Math.max(0, Math.min(1, alpha));
  return [
    base[0] * (1 - a) + overlay[0] * a,
    base[1] * (1 - a) + overlay[1] * a,
    base[2] * (1 - a) + overlay[2] * a,
  ];
}

function samplePixel(nx, ny) {
  // Base background: #0f172a with subtle radial glow at top-center
  const bg = [15, 23, 42];
  const radialDist = Math.hypot(nx - 0.5, ny - 0.42);
  const bgGlow = Math.max(0, 1 - radialDist / 0.72) * 0.25;
  let color = mixColor(bg, [30, 41, 59], bgGlow);

  // Inner document card (#1e293b) with subtle slate border (#334155)
  const docDist = sdfRoundedRect(nx, ny, 0.5, 0.5, 0.22, 0.27, 0.04);
  if (docDist <= 0.01) {
    const fillAlpha = Math.max(0, Math.min(1, (-docDist) / 0.01));
    color = mixColor(color, [30, 41, 59], fillAlpha);
  }
  if (Math.abs(docDist) < 0.008) {
    const borderAlpha = Math.max(0, 1 - Math.abs(docDist) / 0.008) * 0.85;
    color = mixColor(color, [71, 85, 105], borderAlpha);
  }

  // Document text placeholder lines
  const lines = [
    { cx: 0.47, cy: 0.36, hw: 0.11, hh: 0.014 },
    { cx: 0.5, cy: 0.42, hw: 0.14, hh: 0.012 },
    { cx: 0.48, cy: 0.61, hw: 0.12, hh: 0.012 },
    { cx: 0.45, cy: 0.67, hw: 0.09, hh: 0.012 },
  ];
  for (const line of lines) {
    const d = sdfRoundedRect(nx, ny, line.cx, line.cy, line.hw, line.hh, line.hh);
    if (d < 0.005) {
      const a = Math.max(0, Math.min(1, (0.005 - d) / 0.008)) * 0.85;
      color = mixColor(color, [100, 116, 139], a);
    }
  }

  // Scanner viewfinder corner brackets (#38bdf8)
  const bx = 0.31;
  const by = 0.31;
  const arm = 0.1;
  const thick = 0.019;
  const bracketRadius = 0.016;

  const distX = Math.abs(nx - 0.5);
  const distY = Math.abs(ny - 0.5);
  const outer = sdfRoundedRect(nx, ny, 0.5, 0.5, bx, by, 0.06);
  const inner = sdfRoundedRect(nx, ny, 0.5, 0.5, bx - thick, by - thick, Math.max(0.01, 0.06 - thick));
  const inCornerZone = distX > bx - arm || distY > by - arm;
  const inBothArms = distX > bx - arm && distY > by - arm;
  const notCenterCross =
    (distX >= bx - thick - 0.006 && distY >= by - arm) ||
    (distY >= by - thick - 0.006 && distX >= bx - arm);

  if (inCornerZone && inBothArms && notCenterCross && outer < 0.006 && inner > -0.006) {
    const edgeA = Math.min(
      Math.max(0, Math.min(1, (0.006 - outer) / 0.008)),
      Math.max(0, Math.min(1, (inner + 0.006) / 0.008)),
    );
    color = mixColor(color, [56, 189, 248], edgeA * (bracketRadius > 0 ? 1 : 1));
  }

  // Horizontal glowing scan beam across the middle (y = 0.515)
  const beamY = 0.515;
  const beamDistY = Math.abs(ny - beamY);
  if (Math.abs(nx - 0.5) < 0.28) {
    const glow = Math.exp(-(beamDistY * beamDistY) / (2 * 0.022 * 0.022)) * 0.55;
    const xFade = Math.max(0, Math.min(1, (0.28 - Math.abs(nx - 0.5)) / 0.04));
    color = mixColor(color, [56, 189, 248], glow * xFade);
  }
  const beamCore = sdfRoundedRect(nx, ny, 0.5, beamY, 0.25, 0.011, 0.011);
  if (beamCore < 0.005) {
    const a = Math.max(0, Math.min(1, (0.005 - beamCore) / 0.007));
    color = mixColor(color, [125, 211, 252], a);
  }

  return color;
}

function renderIcon(size) {
  const rgba = Buffer.allocUnsafe(size * size * 4);
  const sub = 2;
  const invSubSq = 1 / (sub * sub);

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      let r = 0;
      let g = 0;
      let b = 0;
      for (let sy = 0; sy < sub; sy++) {
        for (let sx = 0; sx < sub; sx++) {
          const nx = (x + (sx + 0.5) / sub) / size;
          const ny = (y + (sy + 0.5) / sub) / size;
          const [sr, sg, sb] = samplePixel(nx, ny);
          r += sr;
          g += sg;
          b += sb;
        }
      }
      const idx = (y * size + x) * 4;
      rgba[idx] = Math.round(r * invSubSq);
      rgba[idx + 1] = Math.round(g * invSubSq);
      rgba[idx + 2] = Math.round(b * invSubSq);
      rgba[idx + 3] = 255;
    }
  }

  return encodePngRgba(size, size, rgba);
}

mkdirSync(publicDir, { recursive: true });

const targets = [
  { file: 'apple-touch-icon.png', size: 180 },
  { file: 'pwa-192x192.png', size: 192 },
  { file: 'pwa-512x512.png', size: 512 },
];

for (const { file, size } of targets) {
  const outPath = resolve(publicDir, file);
  const png = renderIcon(size);
  writeFileSync(outPath, png);
  console.log(`Generated ${file} (${size}x${size}, ${png.length} bytes)`);
}
