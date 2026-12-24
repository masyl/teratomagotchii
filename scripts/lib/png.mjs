/** A picture of palette numbers → a PNG, enlarged by whole steps. No browser. light: 1 where the first colours hold, else the second. */
import { writeFileSync } from 'node:fs';
import { deflateSync, crc32 } from 'node:zlib';

const chunk = (type, data) => {
  const body = Buffer.concat([Buffer.from(type), data]);
  const [size, sum] = [Buffer.alloc(4), Buffer.alloc(4)];
  size.writeUInt32BE(data.length);
  sum.writeUInt32BE(crc32(body) >>> 0);
  return Buffer.concat([size, body, sum]);
};

export function writePng(path, screen, [day, dark], { light = null, scale = 1, none = '#ff00ff' } = {}) {
  const rgb = (hex) => [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16));
  const [a, b, c] = [day.map(rgb), dark.map(rgb), rgb(none)];
  const [wide, high] = [screen.width * scale, screen.height * scale];
  const raw = Buffer.alloc((wide * 3 + 1) * high);
  for (let y = 0; y < high; y++) {
    for (let x = 0; x < wide; x++) {
      const at = Math.floor(y / scale) * screen.width + Math.floor(x / scale);
      const colour = screen.data[at];
      const [r, g, bl] = colour > 15 ? c : light && !light[at] ? b[colour] : a[colour];
      raw.set([r, g, bl], y * (wide * 3 + 1) + 1 + x * 3);
    }
  }
  const head = Buffer.alloc(13);
  head.writeUInt32BE(wide, 0);
  head.writeUInt32BE(high, 4);
  head.set([8, 2, 0, 0, 0], 8);
  writeFileSync(path, Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', head), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]));
}
