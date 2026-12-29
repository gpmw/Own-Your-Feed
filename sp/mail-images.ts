const MAX_SIDE = 6000;
const MAX_PIXELS = 18_000_000;
export const MAX_BYTES = 2 * 1024 * 1024;
export const MAX_PHOTOS = 10;

function allowedSize(width: number, height: number): boolean {
  return width > 0 && height > 0 && width <= MAX_SIDE && height <= MAX_SIDE &&
    width * height <= MAX_PIXELS;
}

function byte(bytes: number[], index: number): number {
  return bytes[index] ?? 0;
}

function u16(bytes: number[], offset: number): number {
  return byte(bytes, offset) * 256 + byte(bytes, offset + 1);
}

function u32(bytes: number[], offset: number): number {
  return u16(bytes, offset) * 65536 + u16(bytes, offset + 2);
}

function appendBytes(output: number[], input: number[], start: number, end: number) {
  for (let index = start; index < end; index++) output.push(byte(input, index));
}

function exifU16(bytes: number[], offset: number, little: boolean): number {
  return little ? byte(bytes, offset) + 256 * byte(bytes, offset + 1) : u16(bytes, offset);
}

function exifU32(bytes: number[], offset: number, little: boolean): number {
  return little ? exifU16(bytes, offset, true) + 65536 * exifU16(bytes, offset + 2, true) : u32(bytes, offset);
}

function exifOrientation(bytes: number[], start: number, end: number): number {
  const tiff = start + 6;
  if (tiff + 8 > end || u32(bytes, start) !== 0x45786966 || u16(bytes, start + 4) !== 0) return 0;
  const order = u16(bytes, tiff);
  if (order !== 0x4949 && order !== 0x4d4d) return 0;
  const little = order === 0x4949;
  if (exifU16(bytes, tiff + 2, little) !== 42) return 0;
  const relative = exifU32(bytes, tiff + 4, little);
  const directory = tiff + relative;
  if (relative < 8 || directory + 2 > end) return 0;
  const count = exifU16(bytes, directory, little);
  const first = directory + 2;
  if (first + count * 12 + 4 > end) return 0;
  for (let entry = first; entry < first + count * 12; entry += 12) {
    if (exifU16(bytes, entry, little) !== 0x0112) continue;
    if (exifU16(bytes, entry + 2, little) !== 3 || exifU32(bytes, entry + 4, little) !== 1) return 0;
    const value = exifU16(bytes, entry + 8, little);
    return value >= 1 && value <= 8 ? value : 0;
  }
  return 0;
}

function orientationMarker(orientation: number): number[] {
  // A new big-endian EXIF segment containing only the inline Orientation tag.
  return [
    255, 225, 0, 34, 69, 120, 105, 102, 0, 0,
    77, 77, 0, 42, 0, 0, 0, 8,
    0, 1, 1, 18, 0, 3, 0, 0, 0, 1, 0, orientation, 0, 0, 0, 0, 0, 0,
  ];
}

function png(bytes: number[]) {
  if (bytes.length < 45 || byte(bytes, 0) !== 137 || byte(bytes, 1) !== 80 || byte(bytes, 2) !== 78 ||
      byte(bytes, 3) !== 71 || byte(bytes, 4) !== 13 || byte(bytes, 5) !== 10 || byte(bytes, 6) !== 26 || byte(bytes, 7) !== 10 ||
      u32(bytes, 8) !== 13 || String.fromCharCode(byte(bytes, 12), byte(bytes, 13), byte(bytes, 14), byte(bytes, 15)) !== "IHDR") return null;
  const width = u32(bytes, 16);
  const height = u32(bytes, 20);
  if (!allowedSize(width, height)) return null;

  const output = bytes.slice(0, 8);
  let offset = 8;
  let pixels = false;
  let chunks = 0;
  while (offset + 12 <= bytes.length && chunks < 4096) {
    chunks++;
    const length = u32(bytes, offset);
    const end = offset + 12 + length;
    if (end > bytes.length) return null;
    const kind = String.fromCharCode(byte(bytes, offset + 4), byte(bytes, offset + 5), byte(bytes, offset + 6), byte(bytes, offset + 7));
    if (kind === "IDAT") pixels = true;
    if (kind === "IHDR" || kind === "PLTE" || kind === "tRNS" || kind === "IDAT" || kind === "IEND") {
      appendBytes(output, bytes, offset, end);
    }
    if (kind === "IEND") return pixels && length === 0 ? { bytes: output, width, height } : null;
    offset = end;
  }
  return null;
}

function jpeg(bytes: number[]) {
  if (bytes.length < 20 || byte(bytes, 0) !== 255 || byte(bytes, 1) !== 216) return null;
  const output = bytes.slice(0, 2);
  let offset = 2;
  let width = 0;
  let height = 0;
  let scans = 0;
  let segments = 0;
  let orientation = 0;
  while (offset + 1 < bytes.length && segments < 4096) {
    segments++;
    if (byte(bytes, offset) !== 255) return null;
    const start = offset;
    while (byte(bytes, offset) === 255) offset++;
    const marker = byte(bytes, offset++);
    if (marker === 217) {
      if (scans === 0 || !allowedSize(width, height)) return null;
      const displayWidth = orientation >= 5 ? height : width;
      const displayHeight = orientation >= 5 ? width : height;
      return { bytes: output.concat([255, 217]), width: displayWidth, height: displayHeight };
    }
    if (marker === 216 || marker === 0 || offset + 2 > bytes.length) return null;
    const length = u16(bytes, offset);
    const end = offset + length;
    if (length < 2 || end > bytes.length) return null;
    if (marker === 225 && orientation === 0 && scans === 0) {
      orientation = exifOrientation(bytes, offset + 2, end);
      if (orientation > 1) {
        const app1 = orientationMarker(orientation);
        appendBytes(output, app1, 0, app1.length);
      }
    }
    if (marker === 192 || marker === 193 || marker === 194) {
      if (length < 8) return null;
      height = u16(bytes, offset + 3);
      width = u16(bytes, offset + 5);
      if (!allowedSize(width, height)) return null;
    }
    if (marker === 218) {
      scans++;
      offset = end;
      while (offset + 1 < bytes.length) {
        if (byte(bytes, offset) !== 255) {
          offset++;
          continue;
        }
        const next = byte(bytes, offset + 1);
        if (next !== 0 && !(next >= 208 && next <= 215)) break;
        offset += 2;
      }
      appendBytes(output, bytes, start, offset);
      continue;
    }
    if (!(marker >= 224 && marker <= 239) && marker !== 254) {
      appendBytes(output, bytes, start, end);
    }
    offset = end;
  }
  return null;
}

const base64alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
function toBase64(bytes: number[]): string {
  const groups: string[] = [];
  let chunk = "";
  for (let offset = 0; offset < bytes.length; offset += 3) {
    const first = byte(bytes, offset);
    const second = offset + 1 < bytes.length ? byte(bytes, offset + 1) : 0;
    const third = offset + 2 < bytes.length ? byte(bytes, offset + 2) : 0;
    chunk += (base64alphabet[first >> 2] ?? "") + (base64alphabet[((first & 3) << 4) | (second >> 4)] ?? "") +
      (offset + 1 < bytes.length ? (base64alphabet[((second & 15) << 2) | (third >> 6)] ?? "") : "=") +
      (offset + 2 < bytes.length ? (base64alphabet[third & 63] ?? "") : "=");
    if (chunk.length >= 8192) {
      groups.push(chunk);
      chunk = "";
    }
  }
  groups.push(chunk);
  return groups.join("");
}

export type DispatchPhoto = { src: string; width: number; height: number };

export function cleanPhoto(buffer: ArrayBuffer, mime: string): DispatchPhoto | null {
  if (buffer.byteLength > MAX_BYTES) return null;
  const raw = new Uint8Array(buffer);
  const bytes: number[] = [];
  for (let i = 0; i < raw.length; i++) bytes.push(Number(raw[i]));
  const result = mime === "image/jpeg" ? jpeg(bytes) : mime === "image/png" ? png(bytes) : null;
  if (!result) return null;
  return {
    src: "data:" + mime + ";base64," + toBase64(result.bytes),
    width: result.width,
    height: result.height,
  };
}
