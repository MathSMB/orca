# PRD-0001 · V1: uma janela com um terminal

**Status:** Em revisão · **Data:** 24/12/2026 · **RFC:** [RFC-0001](../rfc/RFC-0001-v1-janela-com-terminal.md)

## Problema
Queremos aprender a construir uma IDE para agentes parecida com o Orca. Tudo nela depende de um
terminal confiável: é nele que o agente trabalha.

## Para quem
1. O autor do projeto, no **Windows**.
2. Quem quiser aprender junto lendo o código.

## Objetivos
- Abrir uma janela com um terminal de verdade no Windows.
- Usar o Claude Code dentro dela sem estranhar nada.
- Ter código pequeno, que dê para ler inteiro.

## Fora de escopo
Abas, divisão de tela, projetos, tarefas, editor, Git, vários terminais, terminal que continua vivo
com o app fechado, instalador assinado e atualização automática.

## O que precisa funcionar

| # | Como usuário, eu... |
| --- | --- |
| U1 | abro o app e já posso digitar, na minha pasta de usuário |
| U2 | rodo comandos, o Claude Code e o `vim`, com cores e menus certos |
| U3 | redimensiono a janela e tudo se ajusta |
| U4 | copio com `Ctrl+C` quando há texto selecionado; sem seleção, `Ctrl+C` interrompe o comando |
| U5 | colo várias linhas com `Ctrl+V` sem que cada linha seja executada |
| U6 | clico num link e ele abre no navegador |
| U7 | fecho a janela e sou avisado se algo ainda estiver rodando |
| U8 | uso em português ou inglês, em tema claro ou escuro |

## Como saber se deu certo

| Medida | Meta |
| --- | --- |
| Uso real | 30 minutos de Claude Code no Windows sem precisar voltar ao terminal antigo |
| Abertura | Até 3 segundos até poder digitar |
| Volume | 100 mil linhas de saída sem travar a janela |
| Tamanho | Até 2 mil linhas de código, sem contar testes e componentes prontos |
