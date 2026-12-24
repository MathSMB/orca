# ADR-0001 · Electron, React e TypeScript

**Status:** Proposta, aguardando a [RFC-0001](../rfc/RFC-0001-v1-janela-com-terminal.md) · **Data:** 24/12/2026

## Contexto
Queremos aprender construindo algo parecido com o Orca, que usa Electron, como o VS Code e o Cursor.

## Decisão
Usar Electron, React e TypeScript.

## Alternativas descartadas
- **Tauri:** app menor, mas exige Rust, e há relatos de terminal ruim no Linux.
- **Nativo em Rust:** o mais rápido, porém outro projeto.

## Impacto

| | Direto | Indireto |
| --- | --- | --- |
| **Técnico** | Uma linguagem só; mesmo navegador nos três sistemas | Atualizações de segurança frequentes do Electron |
| **Não técnico** | Dá para comparar cada passo com o Orca | Download maior e mais memória |

## Consequências esperadas
Trocar depois significaria refazer quase tudo que não é tela.
