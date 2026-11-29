// Renders the flat Hustle mark for both variants as a 1024px PNG.
// Run: node tools/make-icons.mjs   then: bun run tauri icon tools/icon-men.png -o src-tauri/icons/men

import { deflateSync } from "node:zlib";
import { writeFileSync } from "node:fs";

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n += 1) {
    let c = n;
    for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(buffer) {
  let c = 0xffffffff;
  for (const byte of buffer) c = CRC_TABLE[(c ^ byte) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length, 0);
  const body = Buffer.concat([Buffer.from(type, "ascii"), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body), 0);
  return Buffer.concat([length, body, crc]);
}

function encodePNG(width, height, rgba) {
  const signature = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  const raw = Buffer.alloc((width * 4 + 1) * height);
  for (let y = 0; y < height; y += 1) {
    raw[y * (width * 4 + 1)] = 0;
    rgba.copy(raw, y * (width * 4 + 1) + 1, y * width * 4, (y + 1) * width * 4);
  }
  return Buffer.concat([
    signature,
    chunk("IHDR", ihdr),
    chunk("IDAT", deflateSync(raw, { level: 9 })),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

const hex = (value) => [
  parseInt(value.slice(1, 3), 16),
  parseInt(value.slice(3, 5), 16),
  parseInt(value.slice(5, 7), 16),
];

function insideRounded(px, py, x0, y0, x1, y1, r) {
  if (px < x0 || px > x1 || py < y0 || py > y1) return false;
  const cx = Math.min(Math.max(px, x0 + r), x1 - r);
  const cy = Math.min(Math.max(py, y0 + r), y1 - r);
  const dx = px - cx;
  const dy = py - cy;
  return dx * dx + dy * dy <= r * r;
}

const SIZE = 1024;

function blend(buffer, index, rgb, alpha) {
  if (alpha <= 0) return;
  const a = Math.min(1, alpha);
  const dstA = buffer[index + 3] / 255;
  const outA = a + dstA * (1 - a);
  if (outA <= 0) return;
  for (let k = 0; k < 3; k += 1) {
    const src = rgb[k];
    const dst = buffer[index + k];
    buffer[index + k] = Math.round((src * a + dst * dstA * (1 - a)) / outA);
  }
  buffer[index + 3] = Math.round(outA * 255);
}

function layer(buffer, shape, rgb) {
  for (let y = 0; y < SIZE; y += 1) {
    for (let x = 0; x < SIZE; x += 1) {
      let hits = 0;
      for (const [ox, oy] of [
        [0.25, 0.25],
        [0.75, 0.25],
        [0.25, 0.75],
        [0.75, 0.75],
      ]) {
        if (shape(x + ox, y + oy)) hits += 1;
      }
      if (hits > 0) blend(buffer, (y * SIZE + x) * 4, rgb, hits / 4);
    }
  }
}

function makeIcon({ background, primary, secondary, file }) {
  const buffer = Buffer.alloc(SIZE * SIZE * 4);
  const bg = hex(background);

  layer(buffer, (x, y) => insideRounded(x, y, 0, 0, SIZE, SIZE, 230), bg);

  const cell = 210;
  const gap = 66;
  const total = cell * 2 + gap;
  const start = (SIZE - total) / 2;
  const positions = [
    [start, start],
    [start + cell + gap, start],
    [start, start + cell + gap],
    [start + cell + gap, start + cell + gap],
  ];

  positions.forEach(([x0, y0], i) => {
    const rgb = hex(i === 0 ? primary : secondary);
    layer(
      buffer,
      (x, y) => insideRounded(x, y, x0, y0, x0 + cell, y0 + cell, 52),
      rgb,
    );
  });

  writeFileSync(file, encodePNG(SIZE, SIZE, buffer));
  console.log(`wrote ${file}`);
}

makeIcon({
  background: "#000000",
  primary: "#E3B84A",
  secondary: "#2A2A2A",
  file: "tools/icon-men.png",
});

makeIcon({
  background: "#FDF1F4",
  primary: "#D6317A",
  secondary: "#F3CBD9",
  file: "tools/icon-women.png",
});
