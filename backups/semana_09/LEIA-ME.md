# Backup — Piloto Semana 9 (Entrega 1.3)

Pasta privada do projeto (não é servida pelo site; fora de `public/` e de `/tmp`).

- `semana_9_pre_import_backup.json` — estado exato das 5 atividades antes da importação (25 colunas, timestamps originais). Nenhum vínculo de habilidades, mídia, sessão ou favorito existia.
- `semana_9_normalizado.json` — lote importado (também guardado no histórico de auditoria, registro `4487bc17-1128-4ad6-8261-082d87c6b465`).
- `rollback_semana_9.sql` — restauração: remove as habilidades vinculadas às 5 atividades e devolve todos os campos e o `updated_at` originais.

## Restauração
Executar o conteúdo de `rollback_semana_9.sql` como um único comando no banco (a operação é atômica). Antes, confirmar que nenhuma mídia, sessão ou favorito foi vinculado a essas atividades depois da importação.
