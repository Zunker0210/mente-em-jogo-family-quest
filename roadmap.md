# Entrega 1.6
- [x] Regras de prazo e renovação com testes.
- [x] Concessão protegida, confirmação e lista do admin.
- [x] Seletor, renovação, remoção e alertas da família.
- [x] Conferir testes e telas, preservar assinaturas existentes.

Validação: 78 testes passaram; compilação OK; painel e assinatura conferidos com a conta admin, sem gravações reais. Concessões, renovações e remoções verificadas com Cloud simulado; assinatura existente preservada.

# Atualização de segurança de desenvolvimento
- [x] Atualizar exclusivamente Vite e launch-editor, preservando zod e minimumReleaseAge.
- [x] Rodar testes, lint e build e informar resultados, sem corrigir itens fora do escopo.

Validação: inventário do lockfile mudou apenas vite 8.1.5 → 8.1.6 e launch-editor 2.14.1 → 2.14.2; 78 testes passaram; lint terminou com 0 erros e 10 avisos; build de produção passou. Bun reorganizou as entradas de picomatch sem adicionar ou remover versões. Lint ignora também o cache gerado .oj-cache.
