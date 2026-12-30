# Especificação: conversa comum passa para a próxima IA quando o limite acaba

Para virar um PR no `stablyai/orca`. O plano geral, com os dois caminhos possíveis, está no [PLANO.md](PLANO.md); esta
especificação detalha o caminho B, e as regras valem para os dois. Escrita em 29/12/2026 sobre o commit `798dcbd2d` da `main` deles. Serve para uma pessoa ou outra IA
implementar sem ler a nossa conversa. **Nada foi enviado ao Orca.**

## 1. Resumo

|              |                                                                                                                                                                     |
| ------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| O quê        | Quando a IA de uma conversa bate no limite de uso, a mesma conversa continua sozinha na próxima IA de uma lista                                                     |
| Para quem    | Quem usa duas ou mais IAs e sai de perto do computador                                                                                                              |
| De fábrica   | **Desligado**: lista vazia, tudo como hoje                                                                                                                          |
| Issue        | [#49828](https://github.com/stablyai/orca/issues/49828), a parte "Cross-provider failover"                                                                          |
| Fica de fora | Bots e workers ([#75866](https://github.com/stablyai/orca/pull/75866), [#75867](https://github.com/stablyai/orca/pull/75867)), terminal, turno com fila e relatório |

> **Atualização de 30/12:** entraram a volta à IA escolhida e os avisos. A regra 4 muda: a lista é percorrida uma vez, e a conversa volta à IA
> da pessoa quando ela tem uso de novo, sempre na mensagem seguinte. Ver a situação no [PLANO.md](PLANO.md).

## 2. O que já existe e será reaproveitado

Não refazer nada disto.

| Peça do Orca                                                          | Onde                                                                                      |
| --------------------------------------------------------------------- | ----------------------------------------------------------------------------------------- |
| Reconhece o limite confirmado e a hora da volta (`HostUsageLimitCut`) | `recovery/structured-agent-session-usage-limit-chain.ts`                                  |
| Passa pelas conversas paradas e decide continuar                      | `recovery/structured-agent-session-usage-limit-sweep.ts`                                  |
| Monta a mensagem de continuar                                         | `recovery/structured-agent-session-usage-limit-continue-message.ts`                       |
| Troca de IA na mesma conversa e leva o contexto                       | `targetSelection` no envio; `operations/structured-agent-session-target-selection.ts`     |
| Impede a IA antiga de continuar depois da troca                       | `cutPredatesProviderSwitch`, em `...-usage-limit-disposition.ts`                          |
| Recusa uma IA que não pede permissão, se a conversa exige             | `queuedPickApprovalRefusal`, em `operations/structured-agent-session-provider-handoff.ts` |

As pastas `recovery/` e `operations/` ficam em `src/main/native-chat/agent-session-wire/`.

## 3. Comportamento

### Regras

1. Só com **limite de uso confirmado**. Erro comum, falta de login ou interrupção não trocam de IA.
2. **Conta antes de IA:** se a troca automática de contas está ligada e outra conta da mesma IA serve, ela vem primeiro.
3. Vai para a **próxima** da lista depois da IA atual. Pula a que não está disponível ou que seria recusada por permissão.
4. **Só anda para a frente.** No fim da lista, espera o limite voltar, como hoje. Nunca dá voltas.
5. Se a IA atual não está na lista, começa pela primeira que for diferente dela.
6. **Uma tentativa por limite e por IA.** Resultado incerto nunca é reenviado.
7. Cancelar a continuação automática daquela conversa cancela também a troca.
8. Depois da troca, a IA antiga **não** continua quando o limite dela voltar.
9. A troca nunca aumenta permissões.
10. Conversa de bot, worker, automação ou conversa temporária não entra neste PR.

### Cenários de aceite

| #   | Dado                                                      | Quando                   | Então                                                                 |
| --- | --------------------------------------------------------- | ------------------------ | --------------------------------------------------------------------- |
| A1  | Lista vazia                                               | O Claude bate no limite  | Espera e continua na volta, igual a hoje                              |
| A2  | Lista Claude → Codex                                      | O Claude bate no limite  | O Codex continua na mesma conversa, com o pedido e o que já foi feito |
| A3  | A2 aconteceu                                              | O limite do Claude volta | O Claude não recebe nada                                              |
| A4  | Lista Claude → Codex → Antigravity, Codex não instalado   | O Claude bate no limite  | Vai para o Antigravity                                                |
| A5  | O Codex também bate no limite e é o último                | —                        | Para e espera a volta dele                                            |
| A6  | Outra conta do Claude tem uso, com troca de contas ligada | O Claude bate no limite  | Troca a conta, não a IA                                               |
| A7  | A conversa pede permissão e a próxima IA não sabe pedir   | O Claude bate no limite  | Não vai para ela; tenta a seguinte ou espera                          |
| A8  | A pessoa cancelou a continuação automática                | O Claude bate no limite  | Não troca                                                             |
| A9  | O app fecha durante a troca                               | Reabre                   | No máximo uma IA continua, e nenhuma mensagem sai duas vezes          |
| A10 | Limite sem hora de volta conhecida                        | O Claude bate no limite  | Troca do mesmo jeito                                                  |
| A11 | Falta de login                                            | —                        | Não troca                                                             |

### Tela

| Onde                                                             | O que aparece (textos em inglês, com tradução)                                                       |
| ---------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| Settings → Chat, junto de "Resume chats when usage limits reset" | "When a chat hits its usage limit, continue with" e uma lista ordenável; vazia: "Wait for the reset" |
| Aviso ao escolher a primeira IA                                  | "The conversation and the files it read are sent to that provider."                                  |
| Conversa                                                         | A linha que já existe, "Claude → Codex". Sem elemento novo                                           |
| Cartão de limite, no fim da lista                                | O que já existe hoje                                                                                 |

Usar os componentes e tokens de `docs/STYLEGUIDE.md`. Funciona por teclado e nos temas claro e escuro.

## 4. Como implementar

### Dados

Um ajuste do **computador que roda a conversa**, junto dos outros em `src/shared/settings/host-owned-settings.ts`:

```ts
/** Agents an ordinary chat moves to, in order, on a confirmed usage limit. Empty: wait for the reset. */
nativeChatUsageLimitFallbackAgents: StructuredAgentId[]
```

Ler sem confiar: descarta IA desconhecida e repetida; no máximo cinco. **Se o #75866 entrar antes**, usar a lista dele
(`sharedFallbackAgents`) em vez de criar outra. Essa é a pergunta principal para os mantenedores.

### Escolher a próxima (função pura, em `src/shared/`)

```ts
nextFallbackAgent({ order, current, canUse }): StructuredAgentId | undefined
```

### Enviar

1. `usageLimitContinueMutation` ganha `targetSelection` opcional. Ele precisa entrar **antes** da assinatura do envio
   (`payloadFingerprint`), não depois.
2. Arquivo novo em `recovery/`, com o envio para a próxima IA: usa a trava atual (`expectedRuntimeFence`) e, no `beforeRun`, relê o
   limite. Se mudou, desiste.
3. No `runUsageLimitContinueSweep`, a decisão entra **depois** de `canTry` e **antes** da espera pela hora da volta. A espera não vale
   para a troca. A troca de conta pendente tem prioridade.
4. As tentativas usam o mapa `attempts` que já existe, não um novo na memória.
5. O texto enviado à outra IA não deve dizer "same models". Cuidado: `isNativeChatUsageLimitContinue` reconhece a mensagem pelo
   **texto exato**. Um texto novo precisa entrar ali também, senão a conversa mostra a mensagem como se fosse da pessoa.

### Limites do código deles

- Arquivos com teto de linhas: o `sweep` já está perto. Pôr a lógica em arquivo novo.
- Sem `as`, sem comentários longos, textos por tradução, `pnpm check:changed` antes de enviar.
- Computador remoto: mostrar o ajuste só se ele anunciar que suporta, com uma capability nova, como as que já existem.

## 5. Testes

| Tipo                               | O quê                                                                                                |
| ---------------------------------- | ---------------------------------------------------------------------------------------------------- |
| Regra pura                         | A4, A5, IA repetida, desconhecida e fora da lista                                                    |
| Ciclo, com o host de teste deles   | A1, A3, A6, A8, A9 e envio incerto. São riscos de mensagem duplicada, que o guia deles aceita testar |
| Permissão                          | A7                                                                                                   |
| App aberto, com agentes de mentira | A2 e A3, como na nossa prova                                                                         |
| À mão, com limite real             | A2 com Claude e Antigravity, no Windows. **Só Matheus consegue**                                     |

## 6. O que a nossa prova já mostra

Branch `claude/peixe-6-prova-do-rodizio`, sobre a versão 1.4.214 de 20/12.

| Provado                                                        | Não provado                               |
| -------------------------------------------------------------- | ----------------------------------------- |
| A1, A2 e A3, com Claude e Pi de mentira; troca em cerca de 6 s | A4 a A11                                  |
| O histórico chega à outra IA                                   | IAs e limites reais                       |
| Uma linha de encaixe basta                                     | Windows, Mac, computador remoto e celular |

A prova **não serve como PR**: lê a lista de uma variável de ambiente, guarda tentativas só na memória, não checa permissão nem conta e não
tem tela. O arquivo do ciclo também mudou muito desde então; é para refazer sobre a `main` de hoje.

**Descartado:** o cartão "Pi atingiu o limite" era só a animação de saída. Some em 2 segundos e não aparece na troca manual.

## 7. Em quantos PRs

O guia pede PR pequeno e com um só assunto.

| #   | PR                                                  | Depende            |
| --- | --------------------------------------------------- | ------------------ |
| 0   | Conserto do nome no cartão, se o defeito existir    | —                  |
| 1   | Regra, envio e ajuste, com a lista vazia de fábrica | Resposta na #49828 |
| 2   | Lista no celular, se pedirem                        | 1                  |

## 8. Riscos

| Risco                                                 | Proteção                                                 |
| ----------------------------------------------------- | -------------------------------------------------------- |
| Duas IAs nos mesmos arquivos                          | A3 e A9; `cutPredatesProviderSwitch`                     |
| Mensagem duplicada                                    | Uma tentativa por limite; incerto não reenvia            |
| Conversa vai para outra empresa sem a pessoa perceber | Vazia de fábrica, aviso ao ligar, linha visível na troca |
| Gastar o limite de todas em sequência                 | Só anda para a frente; cinco no máximo                   |
| Colidir com o #75866                                  | Perguntar antes; não repetir a lista dele                |

Desfazer: reverter o PR devolve o comportamento de hoje. O ajuste salvo fica guardado sem efeito.

## 9. Passo a passo

```bash
git clone https://github.com/MathSMB/orca && cd orca
git checkout feat/chat-usage-limit-fallback   # nasceu do Orca limpo, NÃO do Peixe-espada
pnpm install && pnpm -C mobile install --frozen-lockfile
```

1. Abrir a issue (rascunho 1 em [RASCUNHOS.md](RASCUNHOS.md)) e esperar resposta.
2. Implementar a seção 4, com os testes da seção 5.
3. `pnpm check:changed`, depois `pnpm lint && pnpm typecheck && pnpm test && pnpm build`.
4. Gravar antes e depois, com dados de exemplo.
5. `git push -u origin feat/chat-usage-limit-fallback` e abrir o PR para `stablyai/orca:main`, com todas as seções do modelo deles, a issue
   ligada e a declaração de uso de IA.

### Pedido pronto para outra IA

> Leia `docs/peixe-espada/proposta-ao-orca/SPEC.md` na branch `claude/peixe-espada-base` de MathSMB/orca. Implemente o PR 1 na branch
> `feat/chat-usage-limit-fallback`, sem trazer nada do Peixe-espada. Siga o `AGENTS.md`. Confira antes se os arquivos citados ainda existem. Não
> publique nada no `stablyai/orca`: me mostre primeiro. Fale comigo em português simples.
