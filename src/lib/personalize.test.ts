import { describe, it, expect } from "vitest";
import { personalizeActivity, personalizeActivityText } from "./personalize";

const base = "{{nomeCrianca}} fecha os olhos enquanto o adulto esconde um brinquedo.";

describe("personalizeActivityText", () => {
  it("Ana", () => expect(personalizeActivityText(base, "Ana")).toBe("Ana fecha os olhos enquanto o adulto esconde um brinquedo."));
  it("Pedro", () => expect(personalizeActivityText(base, "Pedro")).toBe("Pedro fecha os olhos enquanto o adulto esconde um brinquedo."));
  it("Gustavo", () => expect(personalizeActivityText(base, "Gustavo")).toBe("Gustavo fecha os olhos enquanto o adulto esconde um brinquedo."));
  it("sem criança: início de frase maiúsculo", () => expect(personalizeActivityText(base, null)).toBe("A criança fecha os olhos enquanto o adulto esconde um brinquedo."));
  it("sem criança: meio de frase minúsculo", () =>
    expect(personalizeActivityText('"O copo ia cair!", diz {{nomeCrianca}}.', undefined)).toBe('"O copo ia cair!", diz a criança.'));
  it("sem criança: após fala entre aspas", () =>
    expect(personalizeActivityText('"Sapo!" {{nomeCrianca}} pula.', "")).toBe('"Sapo!" A criança pula.'));
  it("apelido só com espaços = neutro; espaços extras aparados", () => {
    expect(personalizeActivityText(base, "   ")).toMatch(/^A criança/);
    expect(personalizeActivityText(base, "  Ana  Clara ")).toMatch(/^Ana Clara fecha/);
  });
  it("múltiplas ocorrências", () =>
    expect(personalizeActivityText("{{nomeCrianca}} pula. Depois {{nomeCrianca}} ri.", "Ana")).toBe("Ana pula. Depois Ana ri."));
  it("texto sem marcador inalterado", () => expect(personalizeActivityText("Gustavo, o adulto, ajuda.", "Ana")).toBe("Gustavo, o adulto, ajuda."));
  it("texto vazio", () => {
    expect(personalizeActivityText("", "Ana")).toBe("");
    expect(personalizeActivityText(null, "Ana")).toBe("");
  });
  it("não interpreta HTML do apelido (retorna texto literal)", () =>
    expect(personalizeActivityText(base, "<b>Ana</b>")).toBe("<b>Ana</b> fecha os olhos enquanto o adulto esconde um brinquedo."));
});

describe("personalizeActivity", () => {
  const act = { id: "x", slug: "s", text_example: base, instructions: ["{{nomeCrianca}} pula."], notes: "{{nomeCrianca}}" };
  it("troca de perfil selecionado", () => {
    expect(personalizeActivity(act, "Ana").text_example).toMatch(/^Ana/);
    expect(personalizeActivity(act, "Pedro").instructions[0]).toBe("Pedro pula.");
  });
  it("não altera original, id, slug nem campos fora do conteúdo pedagógico (ex.: anotações)", () => {
    const p = personalizeActivity(act, "Ana");
    expect(act.text_example).toBe(base);
    expect(p.id).toBe("x");
    expect(p.slug).toBe("s");
    expect(p.notes).toBe("{{nomeCrianca}}");
  });
});
