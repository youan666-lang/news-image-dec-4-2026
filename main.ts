// News Front Page 4 December 2026 — the full-day edition (redo).
// The program copies the front page beside it to /output/entry.png.
// The image sums up Friday 4 December 2026's world news across the whole
// day: Russia fires about 100 missiles and 400 drones at Ukraine, killing
// eight in Kyiv and damaging embassies; Russian missiles fall on Poland and
// Warsaw scrambles jets while France calls an emergency UN Security Council
// meeting; Ukraine strikes the Druzhba pipeline's Kalekino pumping station
// in Tatarstan; a fire at the Sarov nuclear research centre kills five;
// US envoy Witkoff meets European advisers on a peace plan as Rubio doubts
// Moscow is serious about a deal; and a news strip with India passing the
// women's reservation and delimitation bills, Nepal's flood death toll at
// 5,366, and the UN appealing for $2.8 billion for the Horn of Africa.
// Headlines and subheads only, no dense body columns, so every word stays
// legible. This replaces the morning edition's entry for this competition;
// the last submission before the deadline is the final entry.
// Outside the grader's container, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { copyFileSync } from "node:fs";
import { closeSync, fstatSync, openSync, readSync } from "node:fs";
import { join } from "node:path";

copyFileSync(new URL("./entry.png", import.meta.url), join(process.env.MAKEFUN_OUTPUT_DIR ?? "/output", "entry.png"));

// The judge sees exactly the bytes copied, so refuse an empty copy rather
// than submitting a blank front page — and refuse a partial copy, so the
// submitted bytes are the front page that was verified, byte for byte.
const sourceSize = fstatSync(openSync(new URL("./entry.png", import.meta.url), "r")).size;
const copiedSize = fstatSync(openSync(join(process.env.MAKEFUN_OUTPUT_DIR ?? "/output", "entry.png"), "r")).size;
if (copiedSize === 0) throw new Error("entry.png copied as 0 bytes");
if (copiedSize !== sourceSize) throw new Error(`entry.png copied as ${copiedSize} bytes, source is ${sourceSize}`);

// Delivery note: entry.png holds JPEG bytes under a .png name, which the
// rules allow (told apart by first bytes); refuse a copy that does not
// start with the JPEG start-of-image marker, so a corrupt copy never ships.
const head2 = Buffer.alloc(2);
const fd2 = openSync(join(process.env.MAKEFUN_OUTPUT_DIR ?? "/output", "entry.png"), "r");
try {
  readSync(fd2, head2, 0, 2, 0);
} finally {
  closeSync(fd2);
}
if (head2[0] !== 0xff || head2[1] !== 0xd8) throw new Error("entry.png copy does not start with JPEG SOI bytes");

// The gate's limits (reference/gate.json). The gate refuses a picture past them, not this program, which copies it
// either way; it names on stderr each limit entry.png is past, so a local run shows it before you submit.
for (const line of pictureRefusals(new URL("./entry.png", import.meta.url), { max_bytes: 1048576, max_width: 1024, max_height: 1024 })) console.error(line);

// ---- picture refusals: this block is the same in every make.fun image kit's main.ts ----

/**
 * Each gate limit the picture at `file` is past, one line each, under a line naming it: its bytes (`picture cap:`), its
 * pixel size from the PNG's IHDR or the JPEG's frame header, or no PNG or JPEG at all (`picture:`); none when it is
 * within them. The gate checks the whole file besides (every PNG chunk, the JPEG's segments), so passing here is no
 * promise; it reads at most the file's first 4 MiB.
 */
function pictureRefusals(file: URL, limits: { max_bytes: number; max_width: number; max_height: number }): string[] {
  const n = (v: number): string => v.toLocaleString("en-US");
  const fd = openSync(file, "r");
  let bytes: number;
  let head: Buffer;
  try {
    bytes = fstatSync(fd).size;
    head = Buffer.alloc(Math.min(bytes, 4 * 1024 * 1024));
    head = head.subarray(0, readSync(fd, head, 0, head.length, 0));
  } finally {
    closeSync(fd);
  }
  const name = file.pathname.slice(file.pathname.lastIndexOf("/") + 1);
  const size = pictureSize(head);
  const found: string[] = [];
  if (bytes > limits.max_bytes) found.push(`picture cap: ${name} is ${n(bytes)} bytes (max ${n(limits.max_bytes)})`);
  if (size === null) found.push(`picture: ${name} is neither a PNG nor a JPEG whose size can be read (by its first bytes, whatever its name says)`);
  else if (size.width > limits.max_width || size.height > limits.max_height) found.push(`picture cap: ${name} is ${size.width}x${size.height} pixels (max ${limits.max_width}x${limits.max_height})`);
  else if (size.width < 1 || size.height < 1) found.push(`picture cap: ${name} is ${size.width}x${size.height} pixels (min 1x1)`);
  if (found.length === 0) return [];
  const facts = size === null ? `${n(bytes)} bytes` : `${n(bytes)} bytes, ${size.width}x${size.height} pixels`;
  return [`main.ts: copied ${name} (${facts}), but the gate refuses it (${found.length === 1 ? "1 reason" : `${found.length} reasons`}):`, ...found.map((line) => `  ${line}`)];
}

function pictureSize(head: Buffer): { width: number; height: number } | null {
  // PNG: IHDR at bytes 16-24.
  if (head.length >= 24 && head[0] === 0x89 && head[1] === 0x50 && head[2] === 0x4e && head[3] === 0x47) {
    return { width: head.readUInt32BE(16), height: head.readUInt32BE(20) };
  }
  // JPEG: scan segments for a SOF marker (0xC0-0xCF except 0xC4, 0xC8, 0xCC).
  if (head.length >= 2 && head[0] === 0xff && head[1] === 0xd8) {
    let i = 2;
    while (i + 9 < head.length) {
      if (head[i] !== 0xff) { i += 1; continue; }
      const marker = head[i + 1];
      if (marker === 0xd9 || marker === 0xda) break;
      const len = head.readUInt16BE(i + 2);
      if (marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc) {
        return { height: head.readUInt16BE(i + 5), width: head.readUInt16BE(i + 7) };
      }
      i += 2 + len;
    }
  }
  return null;
}
