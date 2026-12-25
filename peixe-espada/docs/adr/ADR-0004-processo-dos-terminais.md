# ADR-0004 · Terminais em um processo próprio

**Status:** Proposta pelo agente, já implementada; aguarda Matheus · **Data:** 25/12/2026 · [RFC-0002](../rfc/RFC-0002-v2-a-v8.md)

## Contexto
Fechar a janela matava o agente no meio do trabalho. Foi a parte mais difícil do Orca.

## Decisão
Um segundo processo guarda terminais e conversas. O app se conecta por um soquete local com senha. Ele
nasce quando preciso e se encerra sozinho 15 segundos depois de ficar sem app e sem terminais.
Terminal escondido por mais de 4 segundos não manda nada à tela; ao voltar, ela recebe uma foto.

## Alternativas descartadas
- **Dentro do app:** simples, mas tudo morre com a janela.
- **Serviço do sistema:** sobreviveria até a reinícios, mas exigiria instalação e permissão.

## Impacto

| | Direto | Indireto |
| --- | --- | --- |
| **Técnico** | Digitar leva 7 ms mesmo com dez agentes falando ao fundo | O protocolo tem versão: após atualizar, um processo antigo pode ainda estar vivo |
| **Não técnico** | Dá para fechar o app e deixar o agente trabalhando | Um processo pode continuar aberto sem janela; há um botão para encerrar tudo |

## Consequências esperadas
Atualizar o app no Windows exigirá encerrar os terminais antes, pois o programa estará em uso.
