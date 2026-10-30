import { describe, expect, it } from "vitest";
import { canAccessLevel, canPublishActivity, levelState, maxChildren } from "./rules";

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
