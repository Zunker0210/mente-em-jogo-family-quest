import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { retryFailed } from "@/lib/content";
import { ErrorBox } from "./states";
import { PublicLayout } from "./public-layout";
import { SafeMarkdown } from "./markdown";

export type LegalDoc = { title?: string; body?: string; version?: string; format?: string };

export function LegalPage({ settingKey }: { settingKey: "terms" | "privacy" }) {
  const q = useQuery({
    queryKey: ["site_settings", settingKey],
    queryFn: async () => {
      const { data, error } = await supabase.from("site_settings").select("value_json").eq("key", settingKey).maybeSingle();
      if (error) throw error;
      if (!data) throw new Error("Documento não encontrado");
      return data.value_json as LegalDoc;
    },
  });
  const { data } = q;
  const retry = retryFailed(q);
  return (
    <PublicLayout>
      <article className="mx-auto max-w-3xl px-5 py-10 md:py-14">
        {retry ? (
          <ErrorBox message="Não foi possível carregar este documento." onRetry={retry} />
        ) : q.isLoading ? (
          <p className="text-muted-foreground">Carregando…</p>
        ) : (
          <>
            <h1 className="text-3xl font-extrabold md:text-4xl">{data?.title}</h1>
            <div className="mt-4">
              <SafeMarkdown>{data?.body ?? ""}</SafeMarkdown>
            </div>
          </>
        )}
      </article>
    </PublicLayout>
  );
}
