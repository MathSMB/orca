# RFC-0001: Peixe-espada sobre o Orca

- **Status:** Aprovada por Matheus em 29/12/2026 ("pode seguir conforme o planejado")
- **Data:** 29/12/2026
- **Prazo previsto:** não estimado. As duas primeiras entregas servem de medida para as outras.
- **PRD:** [PRD-0001](../prd/PRD-0001-trabalho-longo.md) · **Visual:** [aprovado](../VISUAL.md) · **Inventário:** [todas as funções](../INVENTARIO.md)

## Em poucas palavras

Pegamos o Orca inteiro, trocamos nome e visual e acrescentamos um motor que passa o trabalho de uma IA para outra quando
o limite acaba. O nosso código fica em pastas separadas, para continuarmos recebendo as novidades do Orca.

## Contexto e problema

O Orca já espera o limite voltar e já troca de conta da mesma IA. Passar para outra IA depende de um clique
("Hand off"). Sem ninguém no computador, o trabalho para. Além disso, um fork que mantém nome, pasta de dados e
atualização do Orca briga com o Orca instalado e pode ser substituído por ele.

## Objetivos

1. App com nome, ícone e visual próprios, que convive com o Orca no mesmo computador.
2. Intercalar IAs quando o limite acaba. De fábrica, continua no clique.
3. Papéis por IA e turnos com horário, fila e relatório.
4. Todas as funções do Orca continuam, menos as que dependem dos servidores dele.
5. Receber as novidades do Orca com pouco conflito.

## Não objetivos

Servidor próprio, celular fora da rede local, escolher a IA mais barata, merge automático, várias máquinas no turno.

## Escolhas técnicas

| Escolha                 | Recomendada                        | Alternativas                  | Prós                                 | Contras                         | Custo                          | Trocar depois | Resposta do usuário                                       |
| ----------------------- | ---------------------------------- | ----------------------------- | ------------------------------------ | ------------------------------- | ------------------------------ | ------------- | --------------------------------------------------------- |
| T1 · Novidades do Orca  | Continuar recebendo                | Congelar                      | Correções de graça                   | Trabalho para juntar            | Gratuito                       | Caro          | "O T1 receber"                                            |
| T2 · Passar de IA       | Conversa nova por trás, com resumo | Trocar a IA na mesma conversa | Usa o que já existe                  | O resumo pode perder um detalhe | Gasta limite para ler o resumo | Caro          | "conversa nova por trás com resumo"                       |
| T3 · Fila e histórico   | Arquivo SQLite nosso               | Banco do Orca                 | Atualização deles não quebra o nosso | Dois arquivos para cuidar       | Gratuito                       | Médio         | "pode ser no arquivo nosso"                               |
| T4 · Turno              | App aberto ou minimizado           | Programa sempre ligado        | Simples                              | Não roda com o app fechado      | Gratuito                       | Médio         | "pode ser como sugerido"                                  |
| T5 · Onde intercalar    | Chat primeiro                      | Terminal também               | O app entende melhor o chat          | O terminal fica para depois     | Gratuito                       | Barato        | "segue o jeito que você falou, depois coloca um lembrete" |
| T6 · Servidores do Orca | Desligar, sem apagar               | Continuar usando              | Dados não passam por outra empresa   | Perde o celular fora de casa    | Gratuito                       | Barato        | "Sim, deixa desligado"                                    |

## Proposta

### 1. Onde mora o nosso código

| Pasta                | O que tem                                             |
| -------------------- | ----------------------------------------------------- |
| `src/peixe/regras/`  | Regras puras: próxima IA, quando voltar, quando parar |
| `src/peixe/sistema/` | Rodízio, papéis, turno e banco                        |
| `src/peixe/tela/`    | Os dois modos, Todas as ferramentas e Turnos          |
| `src/peixe/marca/`   | Nome, ícone, endereços e o que está desligado         |

No código do Orca, só **pontos de encaixe**: linhas curtas que chamam o nosso. Um teste lista esses pontos e falha se uma
atualização apagar algum. Atualização do Orca entra por uma branch própria, uma versão por vez, com as mesmas conferências.

### 2. Marca e instalação

| Item                 | Hoje                                       | Peixe-espada                                                       |
| -------------------- | ------------------------------------------ | ------------------------------------------------------------------ |
| Identificação do app | `com.stablyai.orca`                        | Uma nossa                                                          |
| Pasta de dados       | A do Orca                                  | Uma nossa, e nada é importado sem pedir                            |
| Links do sistema     | `orca://`                                  | `peixe-espada://`                                                  |
| Atualização          | Versões do Orca no GitHub                  | Desligada, até termos as nossas                                    |
| Textos               | "Orca" em mais de 2 mil linhas de tradução | Troca do nome ao carregar a tradução, sem editar os arquivos deles |

**Atenção:** o Orca também usa a pasta `~/.orca`, a pasta `~/.agents` e o comando `orca`. A primeira entrega levanta todos
esses lugares antes de mudar, para os dois não se atrapalharem. A licença MIT e o crédito ao Orca continuam no app, e o
nome e o logo deles saem.

### 3. Servidores do Orca desligados

Uma chave única desliga login, relay, notificação no celular, conectores, links públicos, envio de comentários e avisos
de novidades. Os botões ficam visíveis, apagados, com a frase "Depende dos servidores do Orca". A lista de extensões
perigosas continua sendo baixada, por segurança. Um teste abre o app e falha se ele procurar os endereços desligados.

### 4. Visual

Os modos Agentes e Editor são duas arrumações das **mesmas** peças do Orca: abas, terminal, chat e painéis não são
refeitos. O ponto de encaixe é `AppWorkspaceShell`. O modo fica salvo por projeto. Durante a construção, uma opção
permite voltar à arrumação do Orca.

### 5. Rodízio

```mermaid
sequenceDiagram
    participant C as Claude
    participant R as Rodízio
    participant O as Orca
    participant G as Gemini (Antigravity)
    C->>R: limite acabou, volta às 03:00
    R->>R: o que você escolheu? Intercalar
    R->>O: cancela o "continuar sozinho" do Claude
    R->>R: anota a passagem no banco
    R->>O: abre conversa nova na mesma pasta, com o resumo
    O->>G: continue daqui
    G->>R: terminou a tarefa
    R->>O: o Claude já voltou? A próxima tarefa é dele
```

- **Aviso de limite:** o Orca já guarda a conversa parada e a hora da volta (`usageLimitContinue`). O rodízio escuta isso.
- **Resumo:** o mesmo do botão "Hand off" (`agentSession.continuationContext`), montado do lado do sistema.
- **Uma IA por pasta:** antes de abrir a próxima, o rodízio cancela a continuação automática da anterior. Sem isso, as duas
  mexeriam nos mesmos arquivos às 03:00. É a regra mais importante desta RFC e ganha teste próprio.
- **Troca de conta vem antes:** com a troca de contas do Orca ligada, ela tenta primeiro. Só depois muda a IA.
- **Todas sem limite:** espera a primeira que voltar. Sem hora conhecida, tenta de novo de tempos em tempos.
- **Crédito pago:** só com uma autorização à parte.
- **Na tela:** as conversas aparecem como uma só, com a linha "Limite acabou às 00:50 → Gemini continuou daqui".

### 6. Papéis

Um papel é um nome, uma IA e uma instrução curta. Usa a orquestração do Orca, que já entrega tarefa e recebe resultado.
Primeiros: programar e revisar. Quem escreveu não revisa.

### 7. Turno

| Estado da tarefa | Significa                             |
| ---------------- | ------------------------------------- |
| Na fila          | Ainda não começou                     |
| Trabalhando      | Uma IA está nela                      |
| Esperando limite | Nenhuma IA da lista pode agora        |
| Precisa de você  | Dúvida ou permissão; as outras seguem |
| Pronta           | Terminou, com os testes que rodou     |
| Parou            | Falhou três vezes ou acabou o horário |

O turno só começa com um clique. Na hora final, não abre tarefa nova e pede para a atual salvar e parar. Se o app fechar,
ao reabrir ele confere a pasta antes de continuar.

### Dados (arquivo `peixe-espada.db`)

| Tabela          | Guarda                                                   |
| --------------- | -------------------------------------------------------- |
| `turno`         | Horário, ordem das IAs, estado                           |
| `tarefa`        | Pedido, pasta, branch, papel, estado, ordem              |
| `passagem`      | De qual IA para qual, quando, por quê, as duas conversas |
| `acontecimento` | A linha do tempo, que vira o relatório                   |

Conversas não são copiadas para lá: ficam só as referências.

## Alternativas consideradas

| Alternativa                          | Por que não                                                                                            |
| ------------------------------------ | ------------------------------------------------------------------------------------------------------ |
| Continuar a versão feita do zero     | Repetia problemas que o Orca já resolveu                                                               |
| Fazer tudo como extensão do Orca     | Extensões não alcançam a tela principal nem o controle de limite, pelo que vi; e o app não seria nosso |
| Enviar o rodízio para o Orca oficial | Possível no futuro, mas dependeria deles aceitarem                                                     |

## Análise de impacto

|                 | Direto                                                     | Indireto                                                       |
| --------------- | ---------------------------------------------------------- | -------------------------------------------------------------- |
| **Técnico**     | Tela principal, controle de limite, instalador, banco novo | Cada atualização do Orca exige juntar e conferir               |
| **Não técnico** | Você ganha autonomia; perde celular fora de casa           | O projeto passa pelas empresas das IAs que você puser na lista |

## Segurança e dados

- Sozinho: editar, testar e salvar na branch da tarefa. O que não estiver nessa lista estaciona em "Precisa de você".
- **Limite honesto:** rodar testes é rodar código do projeto. Um teste mal escrito pode fazer mais do que testar. A lista
  reduz o risco, não elimina. Isolar de verdade fica em "Para depois".
- Ao pôr uma IA na lista, o app avisa que a conversa e os arquivos lidos vão para aquela empresa.
- Nenhuma senha no nosso banco. Os logins continuam com cada IA.

## Desempenho

O rodízio reage a avisos do Orca, sem ficar perguntando o tempo todo. A abertura do app não pode ficar mais lenta que a do
Orca na mesma máquina; a primeira entrega mede os dois.

## Observabilidade

A linha do tempo do turno é o registro. Nada é enviado para fora.

## Testes

| O quê                         | Como                                                        |
| ----------------------------- | ----------------------------------------------------------- |
| Duas IAs nunca na mesma pasta | Teste com limite simulado, inclusive fechando o app no meio |
| Próxima IA, volta e parada    | Teste das regras puras                                      |
| Endereços desligados          | Teste no app aberto                                         |
| Nenhuma função sumiu          | Lista do inventário, item por item, com foto                |
| **Limite real**               | Só você consegue: um turno com Claude e Gemini de verdade   |

## CI e entrega

O Orca tem 61 rotinas no GitHub, várias só para a empresa dele. Ligamos apenas as que servem: tipos, estilo, testes e
instalador do Windows. O quality gate da Forja entra na primeira entrega. O instalador sai sem assinatura, e o Windows
mostra um aviso ao instalar.

## Plano de entrega

Um PR pequeno por linha, para a branch `claude/peixe-espada-base`. A `main` do seu fork não muda.

| #   | Entrega                                           | Pronta quando                                                    |
| --- | ------------------------------------------------- | ---------------------------------------------------------------- |
| 1   | Quality gate, rotinas e medida de abertura        | Um PR com erro proposital é barrado                              |
| 2   | Nome, ícone, pasta própria, atualização desligada | Abre ao lado do Orca no Windows sem misturar dados               |
| 3   | Servidores do Orca desligados                     | O teste não vê nenhum endereço deles, fora a lista de extensões  |
| 4   | Modo Agentes                                      | Uma tarefa inteira feita nele                                    |
| 5   | Modo Editor e Todas as ferramentas                | Inventário todo marcado                                          |
| 6   | Prova do rodízio, sem tela                        | Limite simulado: Claude passa para o Antigravity e nada se perde |
| 7   | Rodízio na conversa, com a escolha e a volta      | Um limite real passa sem clique                                  |
| 8   | Papéis                                            | O Gemini revisa sozinho o que o Claude fez                       |
| 9   | Turno: fila, horário e parada                     | Três tarefas em sequência, com o app fechado no meio             |
| 10  | Turno: tela e relatório                           | Você entende a noite só pelo relatório                           |
| 11  | Codex, depois Kimi, Qwen, GLM e DeepSeek          | Cada uma recebe e passa a vez                                    |

**Para depois:** intercalar no terminal (lembrete seu), isolar os comandos do turno, celular fora de casa, Mac e Linux.

## Riscos

| Risco                                                      | O que fazemos                                                       |
| ---------------------------------------------------------- | ------------------------------------------------------------------- |
| Atualização do Orca quebra os encaixes                     | Poucos encaixes, com teste em cada um                               |
| O Antigravity não aceitar limitar permissões como o Claude | A entrega 6 descobre isso antes de fazer a tela                     |
| O resumo perder contexto                                   | Os arquivos e o Git são a verdade; a IA nova confere antes de mexer |
| Duas IAs gastarem o limite mais rápido                     | O relatório mostra quem gastou                                      |

## Perguntas em aberto

Nenhuma que impeça começar. As issues estão desligadas no seu fork; sem ligá-las, este plano fica só neste arquivo.

## Contribuir com o Orca

Pedido de Matheus: se der certo aqui, propor o rodízio ao Orca oficial. Por isso `src/peixe/regras` e o motor do rodízio não
usam nome, visual nem banco com a nossa marca. O PR para o Orca só é aberto depois da entrega 7, com um limite real provado,
e com um novo sim de Matheus antes de publicar.

## Histórico

- 29/12/2026: aprovada; acrescentada a seção "Contribuir com o Orca".
