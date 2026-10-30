import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { PublicLayout } from "./public-layout";

export function LegalPage({ settingKey }: { settingKey: "terms" | "privacy" }) {
  const { data, isLoading } = useQuery({
    queryKey: ["site_settings", settingKey],
    queryFn: async () =>
      (await supabase.from("site_settings").select("value_json").eq("key", settingKey).maybeSingle()).data?.value_json as
        | { title?: string; body?: string }
        | undefined,
  });
  return (
    <PublicLayout>
      <article className="mx-auto max-w-3xl px-4 py-14">
        {isLoading ? (
          <p className="text-muted-foreground">Carregando…</p>
        ) : (
          <>
            <h1 className="text-4xl font-extrabold">{data?.title}</h1>
            <div className="mt-6 whitespace-pre-line leading-relaxed">{data?.body}</div>
          </>
        )}
      </article>
    </PublicLayout>
  );
}
