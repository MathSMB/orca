# Plano para contribuir com o Orca: a conversa que passa para outra IA

29/12/2026. Baseado no Orca de hoje (`51b13d5f5`). Este é o documento principal; o detalhe das regras está na [SPEC.md](SPEC.md).
**Nada foi publicado no Orca.**

> ## Situação em 30/12
>
> Matheus decidiu trabalhar **só no Orca**, numa branch separada, e pediu avisos quando a IA muda. O Peixe-espada fica parado.
>
> **A função já está escrita** na branch `feat/chat-usage-limit-fallback`, em cima do Orca de 29/12, pelo caminho B (sozinha, sem depender do
> #75866). Nada foi enviado ao Orca.
>
> | Parte                                                                                                       | Situação                           |
> | ----------------------------------------------------------------------------------------------------------- | ---------------------------------- |
> | Linha de nós em Configurações → Chat e voz: uma IA por nó, com ordem; só a do começo de fábrica             | Pronta, testada                    |
> | Cada IA usa o último modelo escolhido nela, ou o padrão definido no Orca                                    | Pronta, testada com IA de mentira  |
> | A próxima IA assume na mesma conversa                                                                       | Pronta, testada com IAs de mentira |
> | O Claude volta: se a outra IA está trabalhando, ela termina antes; a **próxima mensagem** vai para o Claude | Pronta, testada                    |
> | Avisos "Pi assumiu" e "Claude voltou", dentro do app                                                        | Prontos, testados                  |
> | Notificação do computador, quando o Orca não está em foco                                                   | Escrita, **não testada**           |
> | Limite real, Windows, computador remoto, app fechado no meio da troca                                       | **Não testados**                   |
> | Tradução: inglês e português; os outros idiomas aparecem em inglês                                          | A completar, se o Orca pedir       |
>
> Como repetir a prova: arquivos em [provas](provas/). O que abaixo fala em "esperar resposta antes de programar" foi superado por esta decisão;
> **antes de abrir o PR**, a issue continua obrigatória.

## 1. A ideia

Hoje, quando o Claude bate no limite, a conversa para por horas. Queremos que ela continue sozinha na próxima IA da lista da pessoa.

O turno com horas, fila e relatório **não** entra: é grande demais para um PR de fora, e segue como diferencial do Peixe-espada.

## 2. O que a pesquisa mostrou

### Como o Orca aceita trabalho de fora

Amostra: 800 PRs aceitos entre 22 e 29/12.

| Fato                                 | Número                                             | O que fazer                                |
| ------------------------------------ | -------------------------------------------------- | ------------------------------------------ |
| Quem aparece 1 ou 2 vezes na amostra | 46 aceitos: 40 consertos, **nenhuma função nova**  | Não começar pela função                    |
| Desses 46, com issue ligada          | 45                                                 | Sempre ligar uma issue                     |
| Funções novas aceitas                | 49 no total; 40 delas de três pessoas muito ativas | Conversar antes                            |
| Tempo de quem é aceito               | Metade em cerca de 1 hora                          | Sem resposta em dias, é sinal de que parou |

O guia deles diz: PR de fora sem issue **não é revisado**, e só vale `Fixes #número`; `Refs` não conta. Também avisa que muitas vezes refazem
a ideia num PR deles, com crédito.

### Quem já pediu

| Issue                                                   | Pede                                                                         | Serve para nós?                                             |
| ------------------------------------------------------- | ---------------------------------------------------------------------------- | ----------------------------------------------------------- |
| [#49828](https://github.com/stablyai/orca/issues/49828) | Trocar de conta e de IA, mantendo a conversa                                 | Sim, mas é ampla demais para um `Fixes`                     |
| [#41937](https://github.com/stablyai/orca/issues/41937) | Seletor com reserva no limite                                                | Em parte                                                    |
| [#73165](https://github.com/stablyai/orca/issues/73165) | Trocar de **modelo** em qualquer conversa, na mesma conta                    | Vizinha da nossa: inclui conversa comum, mas não muda de IA |
| [#66156](https://github.com/stablyai/orca/issues/66156) | Automações passarem o contexto adiante                                       | Mostra o interesse                                          |
| [#36418](https://github.com/stablyai/orca/issues/36418) | Só trocar com limite confirmado, sem mensagem repetida nem cobrança surpresa | Boas regras; já estão na nossa especificação                |

### Quem já está fazendo

| PR                                                                                                           | O que faz                                                  | Relação conosco                                                                              |
| ------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------- | -------------------------------------------------------------------------------------------- |
| [#75866](https://github.com/stablyai/orca/pull/75866)                                                        | Reserva para **bots**                                      | **O mais importante.** Traz um motor que serve para qualquer conversa, mas só os bots o usam |
| [#75867](https://github.com/stablyai/orca/pull/75867), [#77411](https://github.com/stablyai/orca/pull/77411) | Workers; IA que parou de responder                         | Dependem do #75866                                                                           |
| [#82420](https://github.com/stablyai/orca/pull/82420)                                                        | Outro desenho para bots, com três modelos                  | Concorre com o #75866                                                                        |
| [#82373](https://github.com/stablyai/orca/pull/82373)                                                        | Avisa a IA **antes** do limite, para ela anotar onde parou | Combina muito: a próxima IA receberia um resumo melhor                                       |
| [#76888](https://github.com/stablyai/orca/pull/76888)                                                        | Voltar à conta preferida                                   | Modelo para "voltar à IA preferida"                                                          |

**Conclusão:** ninguém cobre a conversa comum, e o motor já está escrito por outra pessoa. O melhor é somar, não competir.

## 3. O que aprendemos nos testes

| Aprendizado                                                                                                         | Efeito no plano                                                            |
| ------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------- |
| O Orca já troca de IA na mesma conversa e leva o histórico                                                          | Não criar um "passador de contexto"                                        |
| Trocar sozinho funcionou em cerca de 6 s, com uma linha de encaixe                                                  | A mudança cabe num PR pequeno                                              |
| A IA antiga não acordou quando o limite dela voltou                                                                 | O maior risco já tem proteção deles                                        |
| O texto automático diz "use os mesmos modelos"                                                                      | Precisa de um texto próprio para a troca                                   |
| O aviso "Pi atingiu o limite" era só a animação de saída                                                            | **Não é defeito.** Retirado do plano                                       |
| O arquivo do ciclo mudou bastante em nove dias                                                                      | Atualizar a branch com frequência; PR pequeno                              |
| A prova funcionou também no Orca de hoje, em 6,4 s (30/12)                                                          | A ideia vale para a versão atual                                           |
| O contexto agora chega com o aviso "não aja sobre um pedido antigo, a menos que a mensagem peça"                    | O texto da troca precisa **pedir para continuar a tarefa**, de forma clara |
| O Orca de hoje precisa do `run-electron-vite-build.mjs`, que compila o `provider-exec`. Sem ele, nenhum agente abre | Usar sempre esse comando para montar                                       |

Todos os testes usaram IAs de mentira, no Linux: na versão de 20/12 e na de 29/12 (`51b13d5f5`).

## 4. Tecnologia

Tudo com o que o Orca já usa: TypeScript, Electron, React e o próprio sistema de ajustes. **Nenhuma biblioteca nova.**

| Parte                 | Tecnologia                               | Onde                                                |
| --------------------- | ---------------------------------------- | --------------------------------------------------- |
| Perceber o limite     | O leitor de limite que já existe         | `src/main/native-chat/agent-session-wire/recovery/` |
| Escolher a próxima IA | Função pura                              | `src/shared/`                                       |
| Trocar e continuar    | Envio com `targetSelection`              | `recovery/`                                         |
| Guardar a lista       | Ajuste do computador que roda a conversa | `src/shared/settings/host-owned-settings.ts`        |
| Tela                  | Componentes e cores do guia deles        | Settings → Chat                                     |

### Dois caminhos

|            | A. Em cima do #75866                                                                                                                                   | B. Sozinho                                  |
| ---------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------- |
| Como       | O encaixe `UsageLimitProviderFallback` já recebe as candidatas de cada conversa. Hoje devolve vazio sem bot; passaria a devolver a lista das conversas | Fazer o motor pequeno da [SPEC.md](SPEC.md) |
| Tamanho    | Bem pequeno                                                                                                                                            | Médio                                       |
| Já resolve | Envio incerto, IA que recusa, limite de tentativas, permissão                                                                                          | Teríamos de fazer                           |
| Risco      | Depende de o #75866 entrar                                                                                                                             | Pode ser recusado por repetir o #75866      |

**Recomendação: A**, com B como plano reserva, se os mantenedores disserem que não querem o #75866.

A escolha importa para o código: por isso a pergunta vem **antes** da programação.

## 5. Etapas

| #   | Etapa                                                      | Quem                     | Pronto quando                                                               |
| --- | ---------------------------------------------------------- | ------------------------ | --------------------------------------------------------------------------- |
| 0   | Branch limpa no fork                                       | ✅ Feito                 | `feat/chat-usage-limit-fallback` igual ao Orca de hoje                      |
| 1   | Repetir a prova na versão atual                            | ✅ Feito em 30/12        | Branch `claude/prova-rodizio-orca-de-hoje`; só no Linux, com IAs de mentira |
| 2   | Provar com limite real                                     | Matheus                  | Claude para, a outra IA continua                                            |
| 3   | Abrir uma issue só para a conversa comum, citando a #49828 | Matheus autoriza o texto | Issue com número                                                            |
| 4   | Esperar a resposta: caminho A ou B                         | Mantenedores             | Resposta, ou 7 dias                                                         |
| 5   | Programar                                                  | IA; Matheus revisa       | Cenários da especificação passando                                          |
| 6   | Gravar antes e depois; preencher o modelo                  | IA                       | Checagem deles passa                                                        |
| 7   | Abrir o PR                                                 | Matheus autoriza         | PR com `Fixes #número`                                                      |
| 8   | Responder à revisão                                        | IA, com Matheus          | Aceito, refeito por eles com crédito, ou fechado                            |

**Sem resposta em 7 dias:** um lembrete, depois seguimos só no Peixe-espada. Não insistir.

### Primeiro passo opcional: um conserto pequeno

Um conserto é o que mais entra e ensina o caminho. Candidatos no mesmo assunto ou no computador de Matheus (Windows com Antigravity):

| Issue                                                                                                            | Problema                                                                         | Situação dos PRs                                                                                          |
| ---------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------- |
| [#80119](https://github.com/stablyai/orca/issues/80119)                                                          | No Windows, o menu de uso do Antigravity trava e esconde as contas               | A issue segue aberta, mas já entrou um conserto (#80165). **Só pegar se ainda acontecer** na versão atual |
| [#76622](https://github.com/stablyai/orca/issues/76622)                                                          | Depois da troca de IA, a conversa aparece duas vezes no histórico (visto no Mac) | Uma tentativa fechada sem entrar. **Melhor candidato**, por ser do mesmo assunto; ainda não reproduzido   |
| [#78364](https://github.com/stablyai/orca/issues/78364), [#71449](https://github.com/stablyai/orca/issues/71449) | Antigravity lento no Windows; nome errado depois da troca                        | **Já têm PR aberto**: não pegar                                                                           |

Antes de pegar um, reproduzir o problema na versão atual. Não abrir conserto que já tenha PR.

## 6. Riscos

| Risco                                                | O que fazer                                                        |
| ---------------------------------------------------- | ------------------------------------------------------------------ |
| Eles fazem antes, ou de outro jeito                  | Bom resultado também: usamos no Peixe-espada, que acompanha o Orca |
| PR parado no meio de milhares                        | Prazo de 7 dias e só um lembrete                                   |
| Conflito com a versão deles, que muda todo dia       | Só programar depois da resposta                                    |
| Nome ou logo do Peixe-espada irem junto              | A branch nasce do Orca limpo                                       |
| Conversa ir para outra empresa sem a pessoa perceber | Lista vazia de fábrica, aviso ao ligar                             |

## 7. Sobre o "fork"

O fork [MathSMB/orca](https://github.com/MathSMB/orca) já serve: o GitHub permite abrir o PR dele direto para o Orca, e não dá para ter dois forks do
mesmo projeto na mesma conta. O Peixe-espada e esta contribuição ficam em branches separadas.

| Branch                              | Para quê                                          |
| ----------------------------------- | ------------------------------------------------- |
| `claude/peixe-espada-base`          | O nosso app                                       |
| `claude/peixe-6-prova-do-rodizio`   | A prova, só para consulta                         |
| `claude/prova-rodizio-orca-de-hoje` | A mesma prova no Orca de 29/12, só para consulta  |
| `feat/chat-usage-limit-fallback`    | O PR para o Orca. Nada do Peixe-espada entra aqui |

## 8. O que fica fora

Turno, fila, relatório, papéis por IA, bots, workers e tela própria no celular.
