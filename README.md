# Mente em Jogo — Family Quest

[![CI](https://github.com/Zunker0210/mente-em-jogo-family-quest/actions/workflows/ci.yml/badge.svg)](https://github.com/Zunker0210/mente-em-jogo-family-quest/actions/workflows/ci.yml)

> **Aprender brincando. Descobrir pensando.**
> Plataforma web para pais e responsáveis conduzirem brincadeiras curtas, com materiais de casa, que estimulam memória, atenção e raciocínio em crianças pequenas — longe das telas.

**App:** https://mente-em-jogo-family-quest.lovable.app
**Vídeos demonstrativos:** [youtube.com/@menteemjogo.familyquest](https://www.youtube.com/@menteemjogo.familyquest)

---

## Sumário

- [Sobre o projeto](#sobre-o-projeto)
- [Funcionalidades](#funcionalidades)
- [Conteúdo pedagógico](#conteúdo-pedagógico)
- [Stack](#stack)
- [Arquitetura e segurança](#arquitetura-e-segurança)
- [Estrutura de pastas](#estrutura-de-pastas)
- [Rotas](#rotas)
- [Como rodar localmente](#como-rodar-localmente)
- [Testes](#testes)
- [Banco de dados e migrações](#banco-de-dados-e-migrações)
- [Desenvolvimento com Lovable](#desenvolvimento-com-lovable)
- [Roadmap](#roadmap)
- [Licença](#licença)

---

## Sobre o projeto

O **Mente em Jogo** organiza uma jornada de **10 níveis**, com **4 semanas por nível** e **5 atividades por semana** — 200 brincadeiras no total. Cada atividade é uma ficha completa para o adulto conduzir: materiais, preparação, passo a passo, exemplo prático, variações mais fácil e mais desafiadora, dicas, cuidados de segurança, imagens e um vídeo demonstrativo.

Princípios do produto:

- **Vínculo:** o adulto conduz, a criança descobre. Não é um app para deixar a criança sozinha na tela.
- **Progressão gentil:** sem pressa, sem competição, sem placar.
- **Privacidade:** o perfil da criança guarda só um apelido, mês/ano de nascimento e um avatar. Nada de fotos ou dados desnecessários.

## Funcionalidades

### Para famílias
- Cadastro e login de responsáveis, com aceite versionado de **Termos de Uso** e **Política de Privacidade**.
- Perfis infantis (1 no plano Gratuito, até 3 no Premium), com troca rápida do perfil ativo.
- **Jornada** por nível e semana, com progresso por criança.
- **Biblioteca** de atividades com filtros e **modo "Brincar"**, com a ficha em formato de condução passo a passo.
- Personalização do texto com o nome da criança (`{{nomeCrianca}}`).
- Registro de atividades realizadas, com anotações de evolução.
- Favoritos por criança.
- Página de **Evolução**, com o histórico e as habilidades trabalhadas.
- Vídeo demonstrativo carregado só ao clique (YouTube sem cookies, sem autoplay).

### Para administradores
- CRUD de atividades com salvamento transacional e controle de edição concorrente.
- Gestão de níveis, semanas e textos legais (Markdown seguro).
- Mídias: upload validado no servidor, capa única, ordenação e vínculo de imagem a um passo.
- **Importação de imagens em lote** (`/admin/importar-imagens`): uma pasta por atividade, idempotente.
- Checklist de completude (capa, galeria, vídeo, habilidades) e filtro **"Publicadas incompletas"**.
- Concessão manual de Premium e log de auditoria das alterações administrativas.

### Planos
| | Gratuito | Premium |
|---|---|---|
| Níveis | Nível 1 | Níveis 1 a 10 |
| Perfis infantis | 1 | até 3 |

> A cobrança online do Premium ainda não está implementada; hoje o plano é concedido pelo administrador.

## Conteúdo pedagógico

As habilidades trabalhadas seguem um catálogo fixo: atenção e concentração, memória visual, memória auditiva, memória de trabalho, reconhecimento de padrões, raciocínio lógico, percepção espacial, resolução de problemas, planejamento, flexibilidade cognitiva, autocontrole, linguagem e criatividade.

Os textos são escritos para serem lidos pelo adulto, com linguagem acolhedora, foco no processo (e não no acerto) e orientações explícitas de segurança: peças grandes, supervisão contínua, nada de objetos pequenos.

## Stack

| Camada | Tecnologia |
|---|---|
| Framework | [TanStack Start](https://tanstack.com/start) (React 19 + SSR) e TanStack Router |
| Linguagem | TypeScript |
| UI | Tailwind CSS 4, [shadcn/ui](https://ui.shadcn.com) (Radix UI), lucide-react |
| Dados no cliente | TanStack Query, react-hook-form e Zod |
| Backend | Lovable Cloud (Supabase): PostgreSQL, Auth e Storage |
| Migrações | Drizzle Kit (SQL versionado em `drizzle/migrations`) |
| Testes | Vitest, Testing Library e jsdom |
| Build | Vite |

## Arquitetura e segurança

A regra central é: **o banco é a fronteira de segurança**. A interface só espelha regras que o banco impõe de verdade.

- **RLS em todas as tabelas.** Os dados de cada família (crianças, sessões, favoritos) ficam isolados pelo dono, via `auth.uid()`.
- **Planos validados no banco.** `has_premium`, `can_access_week` e `max_children_for`, mais um trigger de limite de perfis. `src/lib/rules.ts` só replica as regras para a UI e é coberto por testes.
- **Conteúdo só aparece quando está pronto.** Nível, semana e atividade precisam estar publicados, e o plano precisa permitir; rascunho não vaza por URL direta.
- **Aceite de Termos exigido pelo banco.** `has_accepted_current_terms()` faz parte das políticas de leitura de atividades, mídias, habilidades e do bucket de imagens. O registro de aceite é só de inserção, versionado e feito pela função `accept_current_terms`.
- **Funções internas não aceitam chamada anônima.** As funções de permissão só podem ser executadas por `authenticated` e `service_role`.
- **Mídia privada.** O bucket `activity-media` é privado e as imagens são lidas por URLs assinadas de curta duração. O upload acontece só pela server function `uploadActivityImage`, que confere o papel no banco e valida o conteúdo real do arquivo. Vídeos guardam apenas provedor e ID validados.
- **Papéis.** O cadastro concede só `responsavel`. Admin é concedido por outro admin, e um trigger impede remover o último admin.
- **Publicação validada.** Um trigger exige descrição, objetivo, materiais e passo a passo antes de publicar. Mídia é recomendada, não obrigatória.
- **Textos legais em Markdown seguro**, sem HTML cru e com URLs filtradas.

As regras completas, com o motivo de cada uma, estão em [`AGENTS.md`](./AGENTS.md).

## Estrutura de pastas

```
├── drizzle/
│   └── migrations/          # Schema, RLS, funções e seeds em SQL versionado
├── public/
├── src/
│   ├── assets/              # Imagens estáticas
│   ├── components/          # Componentes de app (shell, cards, gates, mídia)
│   │   └── ui/              # Componentes shadcn/ui
│   ├── hooks/
│   ├── integrations/
│   │   └── supabase/        # Clientes (browser/servidor), auth e tipos gerados
│   ├── lib/                 # Regras, server functions (*.functions.ts) e utilitários + testes
│   ├── routes/              # Rotas file-based do TanStack Router
│   │   └── _authenticated/  # Área logada (família e admin)
│   └── test/                # Setup e testes de UI
├── supabase/config.toml
├── AGENTS.md                # Regras de arquitetura para quem (ou o quê) editar o código
└── vite.config.ts / vitest.config.ts
```

## Rotas

**Públicas:** `/` · `/como-funciona` · `/planos` · `/auth` · `/reset-password` · `/termos` · `/privacidade`

**Família (logado):** `/painel` · `/filhos` · `/jornada` · `/jornada/:numero` · `/biblioteca` · `/atividades/:slug` · `/brincar/:slug` · `/favoritos` · `/evolucao` · `/assinatura` · `/configuracoes`

**Admin:** `/admin` · `/admin/atividades` · `/admin/atividades/:id` · `/admin/niveis` · `/admin/conteudo` · `/admin/importar-imagens`

## Como rodar localmente

Pré-requisitos: **Node.js 20+** e **npm** (ou [Bun](https://bun.sh), que o projeto também usa).

```sh
git clone https://github.com/Zunker0210/mente-em-jogo-family-quest.git
cd mente-em-jogo-family-quest
npm install
npm run dev
```

O arquivo `.env` contém apenas a URL do projeto e a **chave publicável** do backend. Essa chave é pública por definição: o acesso aos dados é controlado pelas políticas RLS, não pela chave. Para apontar para outro backend Supabase, troque as variáveis `VITE_SUPABASE_*` e `SUPABASE_*` e aplique as migrações de `drizzle/migrations`.

| Script | O que faz |
|---|---|
| `npm run dev` | Servidor de desenvolvimento |
| `npm run build` | Build de produção |
| `npm run preview` | Serve o build localmente |
| `npm run lint` | ESLint |
| `npm run format` | Prettier |
| `npm test` | Testes (Vitest, execução única) |
| `npm run test:watch` | Testes em modo observação |

A cada push no `main`, o GitHub Actions roda testes, lint e build (`.github/workflows/ci.yml`).

## Testes

```sh
npm test
```

Os testes cobrem principalmente as regras que espelham o banco e os fluxos sensíveis:

- `src/lib/rules.test.ts`: regras de plano, acesso por nível e checklist de publicação.
- `src/lib/personalize.test.ts`: personalização com o nome da criança.
- `src/lib/video.test.ts`: validação estrita de URLs do YouTube e do Vimeo.
- `src/lib/image-validate.test.ts`: validação do conteúdo real das imagens.
- `src/lib/image-import.test.ts`: importação em lote (ordem capa → galeria, rollback, sessão expirada).
- `src/test/terms-gate.test.tsx` e `src/test/app-routing.test.tsx`: aceite de termos e roteamento.

## Banco de dados e migrações

O schema é definido em SQL puro em `drizzle/migrations/`, numa sequência numerada:

| Faixa | Conteúdo |
|---|---|
| `0000`–`0002` | Schema base, seed do conteúdo inicial, políticas de leitura do catálogo |
| `0003`–`0005` | Segurança de hierarquia, personalização do nome, concorrência no salvamento |
| `0006`–`0011` | Mídias, termos legais em Markdown, aceite somente leitura, upload só pelo servidor |
| `0012` | Aceite de Termos/Privacidade exigido no RLS e revogação de execução anônima |

Principais tabelas: `levels`, `weeks`, `activities`, `activity_media`, `skills`, `activity_skills`, `children`, `activity_sessions`, `favorites`, `plans`, `subscriptions`, `user_roles`, `user_terms_acceptance`, `site_settings` e `admin_audit_logs`.

> Mudanças de schema devem entrar sempre como **nova migração numerada**, nunca editando uma migração já aplicada.

## Desenvolvimento com Lovable

Este projeto é desenvolvido com [Lovable](https://lovable.dev) e sincronizado com este repositório. Mudanças feitas no editor viram commits aqui, e commits enviados para `main` voltam para o editor.

<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.
<!-- LOVABLE:END -->

## Roadmap

- [x] Plataforma funcional: contas, perfis infantis, jornada, biblioteca, registro e favoritos
- [x] Painel administrativo, mídias privadas e textos legais versionados
- [x] Conteúdo completo: 200 atividades com texto, imagens e vídeo
- [x] Importação de imagens em lote e checklist de completude
- [ ] Publicação gradual dos níveis 3 a 10
- [ ] Contratação online do Premium
- [ ] Jogos digitais complementares (`game_engines` / `game_configs`)
- [ ] Domínio próprio

## Licença

© 2026 Leandro Müller. Todos os direitos reservados.

O código está público para consulta e portfólio. Uso, cópia ou redistribuição, total ou parcial, dependem de autorização prévia do autor. Veja [`LICENSE`](./LICENSE).
