import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

const db = vi.hoisted(() => ({ media: vi.fn(), sign: vi.fn(), rpc: vi.fn(), deleteRow: vi.fn(), deleteFile: vi.fn() }));
const toast = vi.hoisted(() => ({ error: vi.fn(), success: vi.fn(), warning: vi.fn() }));
vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: () => ({ select: () => ({ eq: () => ({ order: db.media }) }), delete: () => ({ eq: db.deleteRow }) }),
    storage: { from: () => ({ createSignedUrls: db.sign, remove: db.deleteFile }) },
    rpc: db.rpc,
  },
}));
vi.mock("sonner", () => ({ toast }));
vi.mock("@/lib/media.functions", () => ({ uploadActivityImage: vi.fn() }));
vi.mock("@tanstack/react-start", () => ({ useServerFn: (fn: unknown) => fn }));
vi.mock("@tanstack/react-router", () => ({ Link: () => null }));

import { AdminMedia } from "@/components/admin-media";

const image = (id: string, sort_order: number) => ({
  id, media_type: "image", storage_path: `a1/${id}.png`, alt_text: `Foto ${id}`, caption: "", is_cover: false, step_index: null, sort_order, video_provider: null, video_id: null,
});
const show = () => render(
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><AdminMedia activityId="a1" steps={["Olhe"]} /></QueryClientProvider>,
);

describe("mídias no admin quando o link temporário falha", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    db.media.mockResolvedValue({ data: [image("m1", 1), image("m2", 2)], error: null });
    db.sign.mockResolvedValue({ data: [{ path: "a1/m1.png", signedUrl: "https://x.test/m1" }, { path: "a1/m2.png", signedUrl: "https://x.test/m2" }], error: null });
    db.rpc.mockResolvedValue({ data: null, error: null });
  });

  it("com os links, mostra as imagens", async () => {
    show();
    expect(await screen.findByAltText("Foto m1")).toHaveAttribute("src", "https://x.test/m1");
    expect(screen.queryByText("Prévia indisponível")).toBeNull();
  });

  it("sem nenhum link, mantém todas na lista com aviso no lugar da imagem", async () => {
    db.sign.mockResolvedValue({ data: null, error: { message: "Failed to fetch" } });
    show();
    expect(await screen.findAllByText("Prévia indisponível")).toHaveLength(2);
    expect(screen.queryByRole("img")).toBeNull();
    expect(screen.getAllByRole("button", { name: /Remover/ })).toHaveLength(2);
  });

  it("com um link faltando, reordenar envia a lista completa", async () => {
    db.sign.mockResolvedValue({ data: [{ path: "a1/m1.png", signedUrl: "https://x.test/m1" }, { path: "a1/m2.png", signedUrl: "", error: "Object not found" }], error: null });
    show();
    expect(await screen.findByText("Prévia indisponível")).toBeVisible();
    fireEvent.click(screen.getAllByRole("button", { name: "Mover para baixo" })[0]!);
    await waitFor(() => expect(db.rpc).toHaveBeenCalledWith("admin_reorder_media", { p_activity_id: "a1", p_ids: ["m2", "m1"] }));
  });

  it("se a lista não carregar, mostra erro em vez de parecer sem mídias", async () => {
    db.media.mockResolvedValueOnce({ data: null, error: { message: "Failed to fetch" } });
    show();
    expect(await screen.findByRole("alert")).toHaveTextContent("Não foi possível carregar as imagens e vídeos.");
    expect(screen.queryByRole("button", { name: "Adicionar imagem" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Tentar novamente" }));
    expect(await screen.findByAltText("Foto m1")).toBeVisible();
  });
});

describe("remover imagem no admin", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(window, "confirm").mockReturnValue(true);
    db.media.mockResolvedValue({ data: [image("m1", 1)], error: null });
    db.sign.mockResolvedValue({ data: [{ path: "a1/m1.png", signedUrl: "https://x.test/m1" }], error: null });
    db.deleteRow.mockResolvedValue({ error: null });
    db.deleteFile.mockResolvedValue({ data: [{ name: "a1/m1.png" }], error: null });
  });
  const removeImage = async () => {
    show();
    await screen.findByAltText("Foto m1");
    db.media.mockResolvedValue({ data: [], error: null });
    fireEvent.click(screen.getByRole("button", { name: /Remover/ }));
  };

  it.each([
    ["o armazenamento responde com erro", { data: null, error: { message: "Failed to fetch" } }],
    ["o armazenamento não apaga nada, sem acusar erro", { data: [], error: null }],
  ])("avisa quando %s, e a mídia sai da lista", async (_caso, answer) => {
    db.deleteFile.mockResolvedValue(answer);
    await removeImage();
    await waitFor(() => expect(toast.warning).toHaveBeenCalledWith(expect.stringContaining("arquivo"), expect.objectContaining({ description: expect.stringContaining("a1/m1.png") })));
    await waitFor(() => expect(screen.queryByAltText("Foto m1")).toBeNull());
  });

  it("não avisa quando o arquivo foi excluído", async () => {
    await removeImage();
    await waitFor(() => expect(screen.queryByAltText("Foto m1")).toBeNull());
    expect(db.deleteFile).toHaveBeenCalledWith(["a1/m1.png"]);
    expect(toast.warning).not.toHaveBeenCalled();
  });

  it("não apaga o arquivo se o registro não saiu", async () => {
    db.deleteRow.mockResolvedValue({ error: { message: "sem permissão" } });
    await removeImage();
    await waitFor(() => expect(toast.error).toHaveBeenCalledWith("sem permissão"));
    expect(db.deleteFile).not.toHaveBeenCalled();
  });
});
