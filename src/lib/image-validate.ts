// Validação do conteúdo real de imagens (assinatura + estrutura do arquivo).
// Não confia em extensão nem no tipo declarado pelo navegador.
export type ImageKind = { mime: "image/png" | "image/jpeg" | "image/webp"; ext: "png" | "jpg" | "webp"; width: number; height: number };

const MAX_DIM = 10000;

const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; }
  return t;
})();
function crc32(b: Uint8Array) { let c = 0xffffffff; for (const x of b) c = CRC_TABLE[(c ^ x) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; }
const u32 = (b: Uint8Array, i: number) => ((b[i] << 24) | (b[i + 1] << 16) | (b[i + 2] << 8) | b[i + 3]) >>> 0;
const le32 = (b: Uint8Array, i: number) => (b[i] | (b[i + 1] << 8) | (b[i + 2] << 16) | (b[i + 3] << 24)) >>> 0;
const okDim = (w: number, h: number) => w > 0 && h > 0 && w <= MAX_DIM && h <= MAX_DIM;

function png(b: Uint8Array): ImageKind | null {
  const sig = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
  if (b.length < 57 || sig.some((v, i) => b[i] !== v)) return null;
  let i = 8, w = 0, h = 0, idat = false, first = true;
  while (i + 12 <= b.length) {
    const len = u32(b, i); const type = String.fromCharCode(b[i + 4], b[i + 5], b[i + 6], b[i + 7]);
    if (i + 12 + len > b.length) return null;
    if (crc32(b.subarray(i + 4, i + 8 + len)) !== u32(b, i + 8 + len)) return null;
    if (first) { if (type !== "IHDR" || len !== 13) return null; w = u32(b, i + 8); h = u32(b, i + 12); first = false; }
    if (type === "IDAT") idat = true;
    if (type === "IEND") return idat && okDim(w, h) ? { mime: "image/png", ext: "png", width: w, height: h } : null;
    i += 12 + len;
  }
  return null;
}

function jpeg(b: Uint8Array): ImageKind | null {
  if (b.length < 4 || b[0] !== 0xff || b[1] !== 0xd8 || b[2] !== 0xff) return null;
  let i = 2;
  while (i + 4 <= b.length) {
    if (b[i] !== 0xff) return null;
    const m = b[i + 1];
    if (m === 0xff) { i++; continue; }
    if (m === 0xd8 || m === 0xd9 || (m >= 0xd0 && m <= 0xd7)) return null;
    const len = (b[i + 2] << 8) | b[i + 3];
    if (len < 2 || i + 2 + len > b.length) return null;
    if (m >= 0xc0 && m <= 0xcf && m !== 0xc4 && m !== 0xc8 && m !== 0xcc) {
      const h = (b[i + 5] << 8) | b[i + 6], w = (b[i + 7] << 8) | b[i + 8];
      // Precisa terminar com EOI (FFD9)
      let end = b.length; while (end > 0 && b[end - 1] === 0x00) end--;
      if (b[end - 2] !== 0xff || b[end - 1] !== 0xd9) return null;
      return okDim(w, h) ? { mime: "image/jpeg", ext: "jpg", width: w, height: h } : null;
    }
    i += 2 + len;
  }
  return null;
}

function webp(b: Uint8Array): ImageKind | null {
  const s = (i: number) => String.fromCharCode(b[i], b[i + 1], b[i + 2], b[i + 3]);
  if (b.length < 30 || s(0) !== "RIFF" || s(8) !== "WEBP") return null;
  if (le32(b, 4) + 8 !== b.length && le32(b, 4) + 9 !== b.length) return null;
  const c = s(12); let w = 0, h = 0;
  if (c === "VP8 ") {
    if (b[23] !== 0x9d || b[24] !== 0x01 || b[25] !== 0x2a) return null;
    w = (b[26] | (b[27] << 8)) & 0x3fff; h = (b[28] | (b[29] << 8)) & 0x3fff;
  } else if (c === "VP8L") {
    if (b[20] !== 0x2f) return null;
    const v = le32(b, 21); w = (v & 0x3fff) + 1; h = ((v >>> 14) & 0x3fff) + 1;
  } else if (c === "VP8X") {
    w = (b[24] | (b[25] << 8) | (b[26] << 16)) + 1; h = (b[27] | (b[28] << 8) | (b[29] << 16)) + 1;
  } else return null;
  return okDim(w, h) ? { mime: "image/webp", ext: "webp", width: w, height: h } : null;
}

export function detectImage(bytes: Uint8Array): ImageKind | null {
  return png(bytes) ?? jpeg(bytes) ?? webp(bytes);
}
