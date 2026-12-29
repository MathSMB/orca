# PRD-0001: trabalhar por mais horas, combinando IAs

**Status:** Em revisão · **Data:** 29/12/2026 · **Pedido:** [falas de Matheus](../prompts/2026-12-29-fork-e-turno.md)

## Problema

Quem usa IA para programar para quando o limite acaba. O Orca já espera o limite voltar e já troca de conta da mesma
IA, mas passar para outra IA depende de alguém clicar. À noite, ou longe do computador, o trabalho fica parado.

## Para quem

Pessoas que programam com IA e assinam duas ou mais. Primeiro usuário: Matheus, com Claude e Gemini, no Windows 11.

## O que a pessoa vai poder fazer

| #   | Feature                                                                                         | Pronto quando                                                                                                     |
| --- | ----------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------- |
| 1   | **Escolher o que acontece quando o limite acaba**: eu clico (de fábrica), esperar ou intercalar | Sem mexer em nada, tudo funciona como hoje                                                                        |
| 2   | **Intercalar**: montar a ordem, por exemplo Claude → Gemini                                     | O limite do Claude acaba, o Gemini continua na mesma pasta com o resumo do que foi feito, e o chat mostra a troca |
| 3   | **Voltar para a IA preferida** quando o limite dela volta                                       | A volta acontece no fim da tarefa atual                                                                           |
| 4   | **Papéis**: qual IA programa, revisa ou lê documentos longos                                    | Uma tarefa de revisão vai sozinha para a IA escolhida, e o resultado volta                                        |
| 5   | **Turno**: horas, fila de tarefas, ordem das IAs e relatório                                    | O turno para na hora marcada, e o relatório diz o que ficou pronto, o que parou e por quê                         |
| 6   | **Fila de "precisa de você"**                                                                   | Uma dúvida estaciona a tarefa dela, e as outras seguem                                                            |

## Limites de segurança

- Sozinho, o app edita, testa e salva numa branch separada.
- Juntar na `main`, publicar e apagar só com a pessoa.
- O turno só começa com um clique, e pode ser pausado a qualquer momento.
- A conversa só passa para IAs que a pessoa pôs na lista: o conteúdo do projeto vai para outra empresa.
- Se todas acabarem, o app espera a primeira voltar. Não gasta crédito pago sem autorização.

## Quais IAs

O que o Orca já faz com cada uma, lido no código em 29/12/2026. Nenhuma foi testada com conta real no fork.

| IA                       | Conversa no app                    | Percebe que o limite acabou | Sabe a hora da volta           |
| ------------------------ | ---------------------------------- | --------------------------- | ------------------------------ |
| Claude                   | Sim                                | Sim                         | Sim                            |
| Codex                    | Sim                                | Sim                         | Sim                            |
| Gemini, pelo Antigravity | Sim                                | Sim                         | Sim, quando a mensagem informa |
| Gemini, pelo Gemini CLI  | Sim                                | Sim                         | Não encontrei                  |
| Kimi                     | Sim                                | Não encontrei               | Não encontrei                  |
| Qwen                     | Sim                                | Não encontrei               | Não encontrei                  |
| DeepSeek (`dsh`)         | Sim                                | Não encontrei               | Não encontrei                  |
| GLM (`zcode`)            | Só no terminal, pelo que encontrei | Não encontrei               | Não encontrei                  |

Ordem de entrega: Claude e Gemini, que dá para testar com as contas de Matheus; depois Codex; depois Kimi, Qwen, GLM e
DeepSeek. IA sem limite reconhecido pode **receber** a vez, mas ainda não sabe **passar**.

## Fora de escopo por enquanto

Celular, bots, várias máquinas, escolher a IA mais barata sozinho e merge automático.

## Para depois

- [ ] **Lembrete pedido por Matheus:** levar o intercalar, que começa pelo chat, para o app todo, inclusive o terminal. Rever assim que o chat passar por um limite real sem ninguém clicar.

## Como saber se deu certo

- Um turno de 4 horas com Claude e Gemini passa por um limite real sem ninguém clicar.
- Nenhuma mudança perdida na troca.
- Lendo só o relatório, a pessoa sabe o que fazer em seguida.

## Perguntas respondidas em 29/12/2026

1. A IA preferida volta no fim da tarefa atual: sim.
2. O Gemini é usado pelo Antigravity.
3. Visual: segunda proposta, com os modos Agentes e Editor, logo Salto e ícone azul-mar.
