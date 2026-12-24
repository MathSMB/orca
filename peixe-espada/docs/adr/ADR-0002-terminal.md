# ADR-0002 · xterm.js e node-pty

**Status:** Proposta, aguardando a [RFC-0001](../rfc/RFC-0001-v1-janela-com-terminal.md) · **Data:** 24/12/2026

## Contexto
O terminal é a base do app. O Orca começou com o `restty` em 16/03/2026 e passou para o xterm.js em
21/03/2026.

## Decisão
xterm.js para desenhar e node-pty para falar com o sistema.

## Alternativas descartadas
- **restty:** abandonado pelo próprio Orca em cinco dias.
- **Componente próprio em Rust:** o Orca só foi por aí em novembro.

## Impacto

| | Direto | Indireto |
| --- | --- | --- |
| **Técnico** | No Windows e no Mac o node-pty vem pronto; no Linux, compila ao instalar | Suporta Windows 10 1809 ou mais novo |
| **Não técnico** | Muita documentação e exemplos | Dependemos de dois projetos externos |

## Consequências esperadas
O Orca precisou remendar as duas bibliotecas com o tempo. Só faremos isso com um problema concreto.
