import { describe, expect, it } from "vitest";
import { deflateSync } from "node:zlib";
import { detectImage } from "./image-validate";

function crc(b: Buffer) { let c = 0xffffffff; for (const x of b) { c ^= x; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; } return (c ^ 0xffffffff) >>> 0; }
function chunk(t: string, d: Buffer) { const l = Buffer.alloc(4); l.writeUInt32BE(d.length); const td = Buffer.concat([Buffer.from(t), d]); const c = Buffer.alloc(4); c.writeUInt32BE(crc(td)); return Buffer.concat([l, td, c]); }
function makePng(w = 4, h = 4) {
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 2;
  const raw = Buffer.alloc((w * 3 + 1) * h);
  return new Uint8Array(Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), chunk("IHDR", ihdr), chunk("IDAT", deflateSync(raw)), chunk("IEND", Buffer.alloc(0))]));
}

describe("detectImage", () => {
  it("aceita PNG íntegro", () => expect(detectImage(makePng(4, 4))).toMatchObject({ mime: "image/png", width: 4, height: 4 }));
  it("rejeita texto renomeado para .png", () => expect(detectImage(new TextEncoder().encode("<script>alert(1)</script>".repeat(5)))).toBeNull());
  it("rejeita PNG com assinatura válida mas conteúdo corrompido", () => { const p = makePng(); p[20] = (p[20] ?? 0) ^ 0xff; expect(detectImage(p)).toBeNull(); });
  it("rejeita PNG truncado", () => { const p = makePng(); expect(detectImage(p.slice(0, p.length - 12))).toBeNull(); });
  it("rejeita só o cabeçalho JPEG sem imagem", () => expect(detectImage(new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 4, 0, 0]))).toBeNull());
  it("rejeita RIFF que não é WebP", () => { const b = new Uint8Array(40); b.set(new TextEncoder().encode("RIFF"), 0); b.set(new TextEncoder().encode("WAVE"), 8); expect(detectImage(b)).toBeNull(); });
});
