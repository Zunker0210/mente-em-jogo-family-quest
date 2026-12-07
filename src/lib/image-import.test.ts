import { describe, expect, it } from "vitest";
import { COVER_FAIL_MSG, SessionExpiredError, groupBySlug, importActivity, planItem, setCoverOrRollback, type ImportDeps, type ItemState, type Kind } from "./image-import";

type Img = { id: number; is_cover: boolean };
/** Banco simulado: a capa entra como imagem comum e só depois é marcada (como no banco real). */
function fakeDb(opts: { coverFails?: boolean; cleanupFails?: boolean; lockAfter?: number } = {}) {
  const imgs: Img[] = [];
  const log: string[] = [];
  let uploads = 0;
  const deps: ImportDeps<string> = {
    existing: async () => {
      const s = { hasCover: imgs.some((i) => i.is_cover), hasGallery: imgs.some((i) => !i.is_cover), nextOrder: imgs.length + 1 };
      log.push(`existing cover=${s.hasCover} gallery=${s.hasGallery}`);
      return s;
    },
    upload: async ({ kind }) => {
      if (opts.lockAfter !== undefined && uploads >= opts.lockAfter) throw new Error("Acesso negado");
      uploads++;
      const img = { id: uploads, is_cover: false };
      imgs.push(img);
      log.push(`upload ${kind}`);
      if (kind !== "capa") return { ok: true };
      return setCoverOrRollback({
        setCover: async () => { if (opts.coverFails) throw new Error("x"); img.is_cover = true; log.push("cover set"); },
        removeRow: async () => { if (opts.cleanupFails) throw new Error("x"); imgs.splice(imgs.indexOf(img), 1); },
        removeFile: async () => {},
      });
    },
    stillAllowed: async () => !(opts.lockAfter !== undefined && uploads >= opts.lockAfter),
  };
  return { imgs, log, deps };
}
const row = { activityId: "a1", title: "Detetive das cores", capa: "capa.png", galeria: "galeria.png", info: {} };
function collect() {
  const st: Partial<Record<Kind, ItemState>> = {};
  return { st, on: (k: Kind, s: ItemState) => { st[k] = s; } };
}

describe("importação de imagens em lote", () => {
  it("envia a capa, espera ela ser marcada e só então avalia e envia a galeria", async () => {
    const db = fakeDb(); const c = collect();
    await importActivity(row, db.deps, c.on);
    expect(db.log).toEqual(["existing cover=false gallery=false", "upload capa", "cover set", "existing cover=true gallery=false", "upload galeria"]);
    expect(db.imgs).toEqual([{ id: 1, is_cover: true }, { id: 2, is_cover: false }]);
    expect(c.st.capa?.status).toBe("enviado");
    expect(c.st.galeria?.status).toBe("enviado");
  });

  it("rodar a mesma pasta de novo não duplica nada", async () => {
    const db = fakeDb(); const c = collect();
    await importActivity(row, db.deps, c.on);
    await importActivity(row, db.deps, c.on);
    expect(db.imgs).toHaveLength(2);
    expect(c.st.capa?.message).toBe("Pulado (já tem capa)");
    expect(c.st.galeria?.message).toBe("Pulado (já tem galeria)");
  });

  it("falha ao definir capa remove a imagem recém-criada e não a deixa como galeria", async () => {
    const db = fakeDb({ coverFails: true }); const c = collect();
    await importActivity(row, db.deps, c.on);
    expect(c.st.capa).toEqual({ status: "erro", message: COVER_FAIL_MSG });
    expect(db.imgs).toEqual([{ id: 2, is_cover: false }]); // só a galeria verdadeira
    expect(c.st.galeria?.status).toBe("enviado");
  });

  it("se a remoção da capa também falhar, a galeria não é enviada nem dada como existente", async () => {
    const db = fakeDb({ coverFails: true, cleanupFails: true }); const c = collect();
    await importActivity(row, db.deps, c.on);
    expect(c.st.capa?.message.startsWith(COVER_FAIL_MSG)).toBe(true);
    expect(c.st.galeria?.status).toBe("erro");
    expect(db.log.filter((l) => l.startsWith("upload"))).toEqual(["upload capa"]);
  });

  it("sessão expirada ou acesso negado interrompe o lote inteiro", async () => {
    const db = fakeDb({ lockAfter: 1 }); const c = collect();
    await expect(importActivity(row, db.deps, c.on)).rejects.toBeInstanceOf(SessionExpiredError);
    expect(c.st.capa?.status).toBe("enviado");
    expect(c.st.galeria?.status).toBe("erro");
    expect(db.imgs).toHaveLength(1);
  });

  it("agrupa arquivos pela pasta e ignora o que não é capa, galeria ou info", () => {
    const g = groupBySlug([
      { path: "lote/semana-9-posicao-2/galeria.webp", file: "g2" },
      { path: "lote/semana-9-posicao-1/capa.PNG", file: "c1" },
      { path: "lote/semana-9-posicao-1/info.json", file: "i1" },
      { path: "lote/semana-9-posicao-1/textos_formulario.txt", file: "t" },
      { path: "lote/semana-9-posicao-1/capa.gif", file: "x" },
    ]);
    expect(g).toEqual([
      { slug: "semana-9-posicao-1", capa: "c1", galeria: null, info: "i1" },
      { slug: "semana-9-posicao-2", capa: null, galeria: "g2", info: null },
    ]);
  });

  it("situação prevista: slug desconhecido é erro, existente é pulado", () => {
    expect(planItem("capa", true, false, false).status).toBe("erro");
    expect(planItem("capa", true, true, true).message).toBe("Pulado (já tem capa)");
    expect(planItem("galeria", true, true, false).status).toBe("pronto");
    expect(planItem("galeria", false, true, false).status).toBe("ausente");
  });
});
