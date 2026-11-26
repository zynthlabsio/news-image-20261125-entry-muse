// Delivery program for the make.fun "news-image-20261125" entry.
// The artwork (entry.png, added later by the coordinator) is the real
// submission. This program proves the file we hand over is a sound
// 1024x1024 PNG, copies it to the output directory, and then proves
// the delivered bytes are exactly the bytes that were validated.
// Node standard library only; no network access is used or needed.
import { createHash } from "node:crypto";
import { copyFileSync, existsSync, mkdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { inflateSync } from "node:zlib";

// Contract for this competition: square poster, at most 1 MiB.
const EXPECTED_WIDTH = 1024;
const EXPECTED_HEIGHT = 1024;
const MAX_BYTES = 1_048_576;
const PNG_SIGNATURE: readonly number[] = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];

// Every failure is reported in the same shape, then we stop.
function fail(message: string): never {
  console.error(`FAIL: ${message}`);
  process.exit(1);
}

// Hex SHA-256 digest, used to compare source and delivered copies.
function sha256(bytes: Buffer): string {
  return createHash("sha256").update(bytes).digest("hex");
}

// CRC-32 from scratch: PNG guards each chunk with a CRC-32 (ISO 3309
// polynomial), so build the classic 256-entry table once, in code,
// and fold every covered byte through it instead of trusting a lib.
const crcTable: Uint32Array = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(bytes: Buffer): number {
  let crc = 0xffffffff;
  for (const byte of bytes) crc = crcTable[(crc ^ byte) & 0xff] ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}

// Walk the whole PNG and return the dimensions recorded in IHDR.
function validatePng(bytes: Buffer): { width: number; height: number } {
  if (bytes.length > MAX_BYTES) {
    fail(`entry.png is ${bytes.length} bytes, over the ${MAX_BYTES} byte limit`);
  }
  if (bytes.length < PNG_SIGNATURE.length) fail("entry.png is too short for a PNG signature");
  for (let i = 0; i < PNG_SIGNATURE.length; i++) {
    if (bytes[i] !== PNG_SIGNATURE[i]) fail("entry.png does not start with the PNG signature");
  }
  // Chunk layout: length (4 bytes, big-endian), type (4 ASCII),
  // data (length bytes), CRC (4 bytes) computed over type + data.
  let offset = PNG_SIGNATURE.length;
  let width = 0;
  let height = 0;
  let sawIend = false;
  let chunkIndex = 0;
  let idatChunks = 0;
  let idatBytes = 0;
  let colourType = -1;
  let bitDepth = -1;
  const idatPayloads: Buffer[] = [];
  while (offset < bytes.length) {
    if (offset + 8 > bytes.length) fail(`truncated chunk header at byte ${offset}`);
    const length = bytes.readUInt32BE(offset);
    const type = bytes.toString("ascii", offset + 4, offset + 8);
    // The pixel data lives in IDAT chunks; tally them as we pass and
    // keep their payloads so the image data can be inflated below.
    if (type === "IDAT") {
      idatChunks++;
      idatBytes += length;
      idatPayloads.push(bytes.subarray(offset + 8, offset + 8 + length));
    }
    const dataStart = offset + 8;
    const dataEnd = dataStart + length;
    const crcEnd = dataEnd + 4;
    if (crcEnd > bytes.length) fail(`chunk ${type} at byte ${offset} overruns the file`);
    if (crc32(bytes.subarray(offset + 4, dataEnd)) !== bytes.readUInt32BE(dataEnd)) {
      fail(`CRC mismatch in chunk ${type} at byte ${offset}`);
    }
    if (chunkIndex === 0) {
      // By spec the first chunk is the image header, 13 bytes long.
      if (type !== "IHDR") fail(`first chunk must be IHDR, found ${type}`);
      if (length !== 13) fail(`IHDR must be 13 bytes, found ${length}`);
      width = bytes.readUInt32BE(dataStart);
      height = bytes.readUInt32BE(dataStart + 4);
      // IHDR continues with bit depth then colour type, one byte each.
      bitDepth = bytes[dataStart + 8];
      colourType = bytes[dataStart + 9];
      if (width !== EXPECTED_WIDTH || height !== EXPECTED_HEIGHT) {
        fail(`IHDR is ${width}x${height}, expected ${EXPECTED_WIDTH}x${EXPECTED_HEIGHT}`);
      }
    }
    if (type === "IEND") {
      sawIend = true;
      offset = crcEnd;
      break; // Nothing legitimate may follow IEND; checked below.
    }
    offset = crcEnd;
    chunkIndex++;
  }
  if (idatChunks === 0 || idatBytes === 0) fail("no IDAT chunk with pixel data found");
  if (!sawIend) fail("no IEND chunk found; the PNG stream is incomplete");
  if (offset !== bytes.length) fail(`${bytes.length - offset} trailing byte(s) after IEND`);
  // Inflate the concatenated IDAT payloads: the image data must not
  // only be present and CRC-sound, it must actually decompress.
  let inflated: Buffer;
  try {
    inflated = inflateSync(Buffer.concat(idatPayloads));
  } catch (error) {
    fail(`IDAT payloads do not inflate: ${error instanceof Error ? error.message : String(error)}`);
  }
  // Check the decompressed size against the IHDR geometry. Each
  // scanline is one filter byte followed by the row's pixel bytes.
  if (colourType === 2 && bitDepth === 8) {
    // Truecolour RGB: 3 bytes per pixel.
    const expected = height * (1 + width * 3);
    if (inflated.length !== expected) {
      fail(`inflated IDAT is ${inflated.length} bytes, expected ${expected} for ${width}x${height} RGB`);
    }
  } else if (colourType === 6 && bitDepth === 8) {
    // Truecolour with alpha (RGBA): 4 bytes per pixel.
    const expected = height * (1 + width * 4);
    if (inflated.length !== expected) {
      fail(`inflated IDAT is ${inflated.length} bytes, expected ${expected} for ${width}x${height} RGBA`);
    }
  }
  // Any other colour type is skipped here: palette, greyscale and
  // 16-bit layouts pack pixels differently (and interlacing reorders
  // scanlines), so this simple per-scanline geometry does not apply.
  return { width, height };
}

function main(): void {
  // The source image sits beside this file, wherever the repo lives.
  const here = dirname(fileURLToPath(import.meta.url));
  const sourcePath = join(here, "entry.png");
  if (!existsSync(sourcePath)) fail(`entry.png not found beside main.ts at ${sourcePath}`);
  const source = readFileSync(sourcePath);
  // Validate before copying: a broken file is never delivered.
  const { width, height } = validatePng(source);
  const sourceHash = sha256(source);
  const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? "/output";
  mkdirSync(outputDir, { recursive: true });
  const targetPath = join(outputDir, "entry.png");
  copyFileSync(sourcePath, targetPath);
  // Re-read what actually landed and compare it rigorously:
  // identical length, identical bytes, identical digest.
  const delivered = readFileSync(targetPath);
  if (delivered.length !== source.length || !delivered.equals(source)) {
    fail("delivered entry.png differs from the validated source");
  }
  if (sha256(delivered) !== sourceHash) fail("sha256 mismatch between source and delivered copy");
  console.log(`PASS: delivered entry.png (${source.length} bytes, ${width}x${height}, sha256 ${sourceHash})`);
}

main();
