import { createFileRoute, Link, Outlet } from "@tanstack/react-router";
import { useAccount } from "@/lib/account";
import { retryFailed } from "@/lib/content";
import { Loading, Empty, ErrorBox } from "@/components/states";

export const Route = createFileRoute("/_authenticated/admin")({
  head: () => ({ meta: [{ title: "Administração — Mente em Jogo" }, { name: "description", content: "Painel administrativo." }] }),
  component: AdminLayout,
});

const TABS = [
  { to: "/admin", label: "Visão geral", exact: true },
  { to: "/admin/atividades", label: "Atividades" },
  { to: "/admin/importar-imagens", label: "Importar imagens" },
  { to: "/admin/niveis", label: "Níveis e semanas" },
  { to: "/admin/conteudo", label: "Conteúdo institucional" },
] as const;

function AdminLayout() {
  const account = useAccount();
  const { data, isLoading } = account;
  const retry = retryFailed(account);
  if (retry) return <ErrorBox message="Não foi possível conferir seu acesso." onRetry={retry} />;
  if (isLoading) return <Loading />;
  if (!data?.isAdmin) return <Empty title="Acesso restrito">Esta área é exclusiva para administradores.</Empty>;
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-extrabold">Administração</h1>
        <nav className="mt-3 flex flex-wrap gap-2">
          {TABS.map((t) => (
            <Link key={t.to} to={t.to} activeOptions={{ exact: "exact" in t }} className="rounded-full border bg-card px-4 py-2 text-sm font-semibold" activeProps={{ className: "border-primary bg-secondary text-secondary-foreground" }}>
              {t.label}
            </Link>
          ))}
        </nav>
      </div>
      <Outlet />
    </div>
  );
}
