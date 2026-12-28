import { describe, expect, it } from "vitest";
import { activityChecklist, canAccessLevel, canPublishActivity, isPublishedIncomplete, legalDocMissing, levelState, maxChildren, publishWarning } from "./rules";

describe("regras de acesso", () => {
  it("plano gratuito libera somente o nível 1", () => {
    expect(canAccessLevel(1, { isPremium: false })).toBe(true);
    expect(canAccessLevel(2, { isPremium: false })).toBe(false);
  });
  it("Premium libera os demais níveis", () => {
    expect(canAccessLevel(7, { isPremium: true })).toBe(true);
  });
  it("gratuito permite 1 perfil infantil e Premium até 3", () => {
    expect(maxChildren(false)).toBe(1);
    expect(maxChildren(true)).toBe(3);
  });
  it("nível sem conteúdo publicado fica em preparação mesmo para Premium", () => {
    expect(levelState({ levelNumber: 3, publishedCount: 0, accessible: true, doneDistinct: 0 })).toBe("preparacao");
  });
  it("nível bloqueado aparece como Premium", () => {
    expect(levelState({ levelNumber: 2, publishedCount: 20, accessible: false, doneDistinct: 0 })).toBe("premium");
  });
  it("atividade sem passo a passo não pode ser publicada", () => {
    expect(
      canPublishActivity({ description: "Descrição completa", objectives: "Objetivo", materials: ["copo"], instructions: [] }),
    ).toBe(false);
  });
});

describe("checklist de completude no admin", () => {
  const cover = { is_cover: true, media_type: "image" };
  const photo = { is_cover: false, media_type: "image" };
  const video = { is_cover: false, media_type: "video" };

  it("indica capa, quantidade de galeria, vídeo e habilidades", () => {
    expect(activityChecklist([cover, photo, photo, video], 3)).toEqual({ hasCover: true, gallery: 2, hasVideo: true, skills: 3 });
    expect(activityChecklist([], 0)).toEqual({ hasCover: false, gallery: 0, hasVideo: false, skills: 0 });
  });
  it("publicada incompleta = published sem capa ou sem vídeo", () => {
    expect(isPublishedIncomplete("published", [cover])).toBe(true);
    expect(isPublishedIncomplete("published", [photo, video])).toBe(true);
    expect(isPublishedIncomplete("published", [cover, video])).toBe(false);
    expect(isPublishedIncomplete("draft", [])).toBe(false);
  });
  it("publicar sem capa ou sem vídeo pede confirmação, sem bloquear", () => {
    expect(publishWarning([cover, video])).toBeNull();
    expect(publishWarning([video])).toBe("Esta atividade será publicada sem capa. Continuar?");
    expect(publishWarning([cover])).toBe("Esta atividade será publicada sem vídeo. Continuar?");
    expect(publishWarning([photo])).toBe("Esta atividade será publicada sem capa e sem vídeo. Continuar?");
  });
});

describe("documentos legais", () => {
  const doc = { title: "Termos", body: "Texto", version: "2026-10-30" };
  it("documento completo não tem pendências", () => {
    expect(legalDocMissing(doc)).toEqual([]);
  });
  it("campo ausente, vazio ou só com espaços é apontado", () => {
    expect(legalDocMissing({ ...doc, title: "" })).toEqual(["título"]);
    expect(legalDocMissing({ ...doc, body: " \n " })).toEqual(["texto"]);
    expect(legalDocMissing({ title: "Termos", body: "Texto" })).toEqual(["versão"]);
  });
});
