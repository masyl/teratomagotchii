/**
 * Shared by scripts/thumbs.mjs (writes the thumbnails) and scripts/check-thumbs.mjs (checks them):
 * the list of what needs one, the source hash stored in each PNG, and minimal PNG chunk reading
 * and writing (no dependencies).
 */
import { createHash } from 'node:crypto';
import { crc32 } from 'node:zlib';
import { POSES, getPose } from '../src/poses/index.js';
import { EMOTES } from '../src/emotes/index.js';
import { THUMB_SPEC, emoteThumbTime, thumbPath } from '../src/render/thumbSpec.js';

/** PNG text chunk keyword holding the hash of what a thumbnail was rendered from. */
export const SOURCE_KEY = 'bb-thumb-source';

/** Fields that do not change the picture (names, words, keys): edits to them keep a thumbnail fresh. */
const POSE_WORDS = ['label', 'glyph', 'pack', 'sets', 'motion', 'tags', 'description', 'brief', 'facing', 'hotspot'];
const EMOTE_WORDS = ['label', 'glyph', 'key', 'listed', 'description', 'events', 'reduced'];

const without = (def, keys) => Object.fromEntries(Object.entries(def).filter(([k]) => !keys.includes(k)));

/** Everything that needs a thumbnail: { kind: 'poses' | 'emotes', id, def, file (relative to public/) }. */
export function thumbItems() {
  return [
    ...POSES.map((def) => ({ kind: 'poses', id: def.id, def, file: thumbPath('poses', def.id) })),
    ...EMOTES.map((def) => ({ kind: 'emotes', id: def.id, def, file: thumbPath('emotes', def.id) })),
  ];
}

/**
 * Short hash of what a thumbnail shows: the spec (size, frame, stroke), the pose's facing and
 * joints, or the emote's clip with its moment, its base pose and the pose it sets.
 */
export function sourceHash({ kind, def }) {
  const { size, frame, stroke, emoteBase } = THUMB_SPEC;
  let source;
  if (kind === 'poses') source = { spec: { size, frame, stroke }, pose: without(def, POSE_WORDS) };
  else {
    const setPose = def.set?.pose ? without(getPose(def.set.pose), POSE_WORDS) : null;
    source = { spec: { size, frame, stroke }, t: emoteThumbTime(def), base: without(getPose(emoteBase), POSE_WORDS), setPose, emote: without(def, EMOTE_WORDS) };
  }
  return createHash('sha1').update(JSON.stringify(source)).digest('hex').slice(0, 16);
}

const SIGNATURE = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);

/** PNG chunks: [{ type, data }]. Throws on anything that is not a PNG. */
export function pngChunks(buffer) {
  if (buffer.length < 8 || !buffer.subarray(0, 8).equals(SIGNATURE)) throw new Error('not a PNG');
  const chunks = [];
  let at = 8;
  while (at + 12 <= buffer.length) {
    const length = buffer.readUInt32BE(at);
    const type = buffer.toString('latin1', at + 4, at + 8);
    chunks.push({ type, data: buffer.subarray(at + 8, at + 8 + length) });
    at += 12 + length;
    if (type === 'IEND') break;
  }
  return chunks;
}

/** { width, height, bitDepth, colorType, text: { keyword: value } } of a PNG. */
export function pngInfo(buffer) {
  const chunks = pngChunks(buffer);
  const ihdr = chunks.find((c) => c.type === 'IHDR')?.data;
  if (!ihdr) throw new Error('PNG without IHDR');
  const text = {};
  for (const { type, data } of chunks) {
    if (type !== 'tEXt') continue;
    const nul = data.indexOf(0);
    if (nul > 0) text[data.toString('latin1', 0, nul)] = data.toString('latin1', nul + 1);
  }
  return { width: ihdr.readUInt32BE(0), height: ihdr.readUInt32BE(4), bitDepth: ihdr[8], colorType: ihdr[9], text };
}

/** The PNG with a tEXt chunk `keyword` = `value` (Latin-1) right after its header. */
export function withPngText(buffer, keyword, value) {
  const data = Buffer.concat([Buffer.from(keyword, 'latin1'), Buffer.from([0]), Buffer.from(value, 'latin1')]);
  const chunk = Buffer.alloc(12 + data.length);
  chunk.writeUInt32BE(data.length, 0);
  chunk.write('tEXt', 4, 'latin1');
  data.copy(chunk, 8);
  chunk.writeUInt32BE(crc32(chunk.subarray(4, 8 + data.length)), 8 + data.length);
  const ihdrEnd = 8 + 12 + buffer.readUInt32BE(8);
  return Buffer.concat([buffer.subarray(0, ihdrEnd), chunk, buffer.subarray(ihdrEnd)]);
}
