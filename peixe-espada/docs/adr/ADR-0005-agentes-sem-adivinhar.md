# ADR-0005 · Falar com agentes por canais oficiais, sem adivinhar

**Status:** Proposta pelo agente, já implementada; aguarda Matheus · **Data:** 25/12/2026 · [RFC-0002](../rfc/RFC-0002-v2-a-v8.md)

## Contexto
No Orca, o estado dos agentes é a área com mais issues (723), em parte por tentar deduzi-lo.

## Decisão
- No terminal, o Claude Code avisa por ganchos HTTP, ligados só nas sessões que o app abre. A
  configuração do usuário não é tocada.
- No chat, o app usa o modo de mensagens da CLI (`stream-json`), com a conta que o usuário já tem.
- Agente sem canal oficial aparece como "aberto", e nada além disso.

## Alternativas descartadas
- **Ler o texto da tela:** quebra a cada versão do agente.
- **SDK da Anthropic:** licença própria, não aberta.

## Impacto

| | Direto | Indireto |
| --- | --- | --- |
| **Técnico** | Estado exato do Claude | Se o formato da CLI mudar, o chat precisa acompanhar; mensagens novas são ignoradas |
| **Não técnico** | Confiança no "precisa de você" | Claude aberto digitando `claude` no terminal não mostra estado |

## Consequências esperadas
Outros agentes no chat dependerão do protocolo ACP.
