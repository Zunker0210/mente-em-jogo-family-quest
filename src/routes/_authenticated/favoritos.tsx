import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { activitiesQuery } from "@/lib/content";
import { useSelectedChild } from "@/lib/children";
import { useFavorites } from "@/lib/use-favorite";
import { ActivityCard } from "@/components/activity-card";
import { Loading, Empty, NeedChild } from "@/components/states";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/_authenticated/favoritos")({
  head: () => ({ meta: [{ title: "Favoritos — Mente em Jogo" }, { name: "description", content: "Brincadeiras favoritas." }] }),
  component: Page,
});

function Page() {
  const { child, isLoading } = useSelectedChild();
  const acts = useQuery(activitiesQuery);
  const { favorites } = useFavorites(child?.id);
  if (isLoading || acts.isLoading) return <Loading />;
  if (!child) return <NeedChild />;
  const list = (acts.data ?? []).filter((a) => favorites.has(a.id));
  return (
    <div className="space-y-5">
      <h1 className="text-3xl font-extrabold">Favoritas de {child.nickname}</h1>
      {list.length === 0 ? (
        <Empty title="Nenhuma favorita ainda" action={<Button asChild className="rounded-full"><Link to="/biblioteca">Explorar biblioteca</Link></Button>}>
          Toque em "Favoritar" na ficha de uma brincadeira para guardá-la aqui.
        </Empty>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">{list.map((a) => <ActivityCard key={a.id} a={a} favorite />)}</div>
      )}
    </div>
  );
}
