# Contribuindo

1. Instale Node 24, pnpm e Git. No Linux, também um compilador C++ (o terminal é compilado ao instalar).
2. `pnpm install` e `pnpm dev`.
3. Antes de abrir o PR: `pnpm tipos`, `pnpm estilo`, `pnpm test` e `pnpm e2e`.

**Regras da casa**
- Um PR, um assunto. Título em português, no padrão `feat(área): o que muda`.
- Todo texto da tela vai em `src/comum/textos`, em português e inglês.
- A tela nunca recebe um caminho completo nem monta comandos: ela pede pelo contrato.
- Comentário explica o porquê, em uma linha se possível.
- Teste automático onde um erro silencioso custa caro: dados, segurança, leitura de formatos. O resto se
  prova no app aberto, em `e2e/`.
- Decisão difícil de voltar atrás vira uma ADR em `docs/adr`.

Para entender o código, comece por [docs/APRENDER.md](docs/APRENDER.md).
