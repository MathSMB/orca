# Propor o rodízio ao Orca: vale a pena?

29/12/2026. **Resposta curta:** vale uma tentativa pequena, começando por um comentário. Não vale abrir um PR grande agora: já há
vários parados com a mesma ideia. Nada foi publicado no Orca.

## O que já existe lá

Pesquisa nas issues e PRs do `stablyai/orca` e no código de hoje (`3539a6f3a`).

| Pedido                                                                                                                                                                                                | Situação                                       |
| ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------- |
| [#49828](https://github.com/stablyai/orca/issues/49828) trocar de conta **e de IA** quando o limite acaba                                                                                             | Aberta desde 26/11; 14 reações, 10 comentários |
| [#41937](https://github.com/stablyai/orca/issues/41937) seletor de modelos com reserva no limite                                                                                                      | Aberta; 9 reações                              |
| [#70717](https://github.com/stablyai/orca/issues/70717), [#80349](https://github.com/stablyai/orca/issues/80349), [#80350](https://github.com/stablyai/orca/issues/80350) reserva para bots e workers | Abertas em dezembro                            |

| PR                                                                                                           | Cobre                                 | Situação                            |
| ------------------------------------------------------------------------------------------------------------ | ------------------------------------- | ----------------------------------- |
| [#75866](https://github.com/stablyai/orca/pull/75866)                                                        | Bots: lista de IAs reserva            | Aberto desde 21/12, atualizado hoje |
| [#75867](https://github.com/stablyai/orca/pull/75867)                                                        | Workers da orquestração               | Aberto; depende do anterior         |
| [#77411](https://github.com/stablyai/orca/pull/77411), [#81865](https://github.com/stablyai/orca/pull/81865) | IA que parou de responder; automações | Abertos; mesmo autor                |
| [#60945](https://github.com/stablyai/orca/pull/60945), [#47910](https://github.com/stablyai/orca/pull/47910) | Bots, em outras versões               | Abertos desde 8/12 e 23/11          |

**O espaço vazio:** todos tratam de bots e workers. No #75866, uma conversa comum não troca: a lista de candidatas volta vazia
quando não há bot. A **conversa comum**, a volta para a IA preferida e o turno com fila e relatório seguem descobertos nos que li.

## Correção no nosso plano

Na T2 da RFC-0001 dissemos que trocar de IA na mesma conversa exigiria converter tudo. **Estava errado.** O Orca já faz isso,
ligado, inclusive na nossa base: ele leva o histórico junto e mostra "Claude → Pi" na conversa. O que falta é só trocar **sozinho**
quando o limite acaba. A troca antiga também já invalida o "continuar sozinho" da IA anterior.

Proposta: usar a troca do próprio Orca no lugar da "conversa nova por trás". Menos código nosso, menos risco. **Espera o sim de
Matheus.**

## O teste

Branch `claude/peixe-6-prova-do-rodizio`. O app de verdade, com dois agentes de mentira: um Claude que bate no limite, com volta em 45
segundos, e outra IA que continua.

|                                 | Sem rodízio                   | Com rodízio                                  |
| ------------------------------- | ----------------------------- | -------------------------------------------- |
| Quando o limite acaba           | Espera                        | A outra IA assume em cerca de 6 segundos     |
| O que ela recebe                | —                             | O pedido, o que o Claude já fez e "continue" |
| Quando o limite do Claude volta | O Claude continua (2 pedidos) | O Claude **não** volta a mexer (1 pedido)    |

Repetido duas vezes com o rodízio. São cerca de 70 linhas nossas e uma linha de encaixe.

**Não provado:** limite real, Claude e Gemini de verdade, Windows, app fechado no meio, volta à IA preferida.

**Defeitos que apareceram:**

1. Depois da troca, o aviso diz "Pi atingiu o limite", mas quem atingiu foi o Claude. Falta ver se acontece também na troca manual e na
   versão de hoje do Orca. Se sim, é um **bom primeiro PR**: pequeno e sem disputa.
2. A mensagem automática pede "use os mesmos modelos", o que não faz sentido para outra IA.

## Uma skill resolveria?

|                                 | Skill                              | Script com gancho                     | Dentro do app                   |
| ------------------------------- | ---------------------------------- | ------------------------------------- | ------------------------------- |
| Quem age quando o limite acaba  | A própria IA, que já parou         | Um programa de fora                   | O app                           |
| Percebe o limite sozinho        | Não: depende de aviso ou de alguém | Em parte: cada IA avisa de um jeito   | Sim, nas IAs que o Orca conhece |
| Leva a conversa junto           | Só o que foi anotado antes         | Precisaria ler os arquivos de cada IA | Sim                             |
| Evita duas IAs no mesmo arquivo | Não                                | Só se fizer trava própria             | Sim, testado                    |
| Mostra na tela                  | Não                                | Não                                   | Sim                             |
| Esforço                         | Já existe                          | Médio                                 | Pequeno, com a troca do Orca    |

O argumento principal: **uma skill é a IA seguindo instruções. Sem limite, não há IA para seguir a instrução.** A `orquestrar-ias` já
convive com isso: quando a IA **chamada** fica sem limite, o script dela troca; quando acaba o limite de quem **comanda**, ela
deixa um arquivo e pede para a pessoa abrir outra IA.

A skill continua útil no que é decisão: dividir tarefa, papéis, segunda opinião, e como reserva fora do app.
**Conclusão: a troca é do app; a divisão do trabalho pode ser skill.**

## Chances e custo

- **A favor:** pedido antigo e repetido; mudança pequena; a troca manual já é deles; temos prova.
- **Contra:** o Orca tem 6.875 PRs abertos. Os três autores dos PRs acima ainda não tiveram nenhum aceito. O guia deles avisa que os
  mantenedores muitas vezes **refazem** a ideia num PR próprio, com crédito. Eles também podem estar esperando o #75866.
- **Se não aceitarem:** nada se perde, porque o nosso app já tem a função.

## Plano sugerido

1. Terminar a entrega 7 aqui e provar com um limite real, no Windows de Matheus.
2. Comentar na #49828 com a prova e uma pergunta: querem conversa comum? Junto do #75866 ou separado?
3. Conferir o defeito do aviso na versão atual deles. Se existir, abrir esse PR pequeno primeiro.
4. PR do rodízio só depois de uma resposta, reaproveitando a lista do #75866 se ele entrar.

Os textos estão em [RASCUNHOS.md](RASCUNHOS.md). Publicar depende de um sim de Matheus para cada texto.
