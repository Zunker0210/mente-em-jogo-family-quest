import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { createElement } from "react";
import { SafeMarkdown, safeUrl } from "@/components/markdown";
import { generalMedia, mediaForStep } from "@/lib/media";

const html = (md: string) => renderToStaticMarkup(createElement(SafeMarkdown, null, md));

describe("Markdown seguro dos documentos legais", () => {
  it("bloqueia links javascript:", () => {
    expect(safeUrl("javascript:alert(1)")).toBe("");
    expect(html("[x](javascript:alert(1))")).not.toContain("javascript:");
  });
  it("não renderiza HTML/script inserido", () => {
    const out = html("Olá <script>alert(1)</script> <img src=x onerror=alert(1)>");
    expect(out).not.toContain("<script");
    expect(out).not.toContain("onerror");
  });
  it("links externos abrem com rel seguro", () => {
    const out = html("[site](https://exemplo.com)");
    expect(out).toContain('target="_blank"');
    expect(out).toContain("noopener noreferrer");
  });
  it("renderiza títulos, negrito, listas e separadores", () => {
    const out = html("## 1 — SEÇÃO\n\n**Última atualização:** 30\n\n- item\n\n---");
    expect(out).toContain("<h2");
    expect(out).toContain("<strong");
    expect(out).toContain("<li");
    expect(out).toContain("<hr");
  });
});

describe("Imagens por passo", () => {
  const items = [{ step_index: null }, { step_index: 0 }, { step_index: 4 }];
  it("retorna a imagem do passo correspondente", () => {
    expect(mediaForStep(items, 0, 3)).toBe(items[1]);
    expect(mediaForStep(items, 1, 3)).toBeUndefined();
  });
  it("não mostra imagem de passo que não existe mais; ela vai para a galeria geral", () => {
    expect(mediaForStep(items, 4, 3)).toBeUndefined();
    expect(generalMedia(items, 3)).toEqual([items[0], items[2]]);
  });
});
