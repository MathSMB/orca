# Plano do Peixe-espada

Objetivo: **aprender construindo** uma IDE muito parecida com o Orca, uma versão por vez. O
diferencial entra na V12, quando a base já for nossa.

## Onde estamos (25/12/2026)

| Versão | Estado | O que ainda falta |
| --- | --- | --- |
| V1 Terminal | Pronta | — |
| V2 Projetos e tarefas | Pronta | Ordenar arrastando (2.12) |
| V3 Abas e divisão | Pronta | — |
| V4 Agentes | Pronta | Estado detalhado só para o Claude |
| V5 Arquivos e editor | Pronta | Ver PDF dentro do app |
| V6 Git e revisão | Pronta | A página de revisão mostra uma lista, sem árvore de pastas (6.9) |
| V7 Terminal que não morre | Pronta | Reconhecer e religar painel travado (7.6) |
| V8 GitHub | Pronta | Cache mais esperto (8.8); criar PR foi testado com um GitHub simulado |
| V9 Chat | Pronta | Outros agentes por ACP (9.8) |
| V10 Navegador | Quase | O agente controlar o navegador (10.7) |
| V11 Acabamento | Parcial | Atualização automática (11.4), teste de oito horas (11.5), primeira abertura guiada passo a passo (11.7), assinatura do instalador |
| V12 Diferencial | Não começou | Decisão sua |

Para estudar o que foi feito: [APRENDER.md](APRENDER.md).

## De onde veio

Li o histórico completo do Orca (35.025 commits, de 16/03 a 20/12/2026) e montei duas bases:

| Arquivo | O que tem |
| --- | --- |
| [orca/issues-fechadas.csv](orca/issues-fechadas.csv) | **4.930 issues** que o histórico cita como resolvidas: número, data, área e o que resolveu |
| [orca/funcoes.csv](orca/funcoes.csv) | **3.317 funções** adicionadas: data, área, descrição e PR |

O texto de cada linha é o do commit que resolveu, não o título original da issue. A área foi
separada automaticamente e pode errar. Issues ainda abertas não aparecem.

## O que o histórico ensina

1. **Eles começaram minúsculos.** Dá para ler o Orca do começo inteiro:

   | Marco | Data | Linhas | Ler |
   | --- | --- | --- | --- |
   | Primeiro terminal | 16/03 | 927 | [2b8a543e](https://github.com/MathSMB/orca/tree/2b8a543e/src) |
   | Versão 1.0.1 | 19/03 | 10.768 | [80d005dd](https://github.com/MathSMB/orca/tree/80d005dd/src) |
   | Arquivos, Git e editor | 22/03 | 15.624 | [c0eaf328](https://github.com/MathSMB/orca/tree/c0eaf328/src) |
   | Ir para arquivo | 28/03 | 24.633 | [a4356824](https://github.com/MathSMB/orca/tree/a4356824/src) |
   | Navegador | 10/04 | 58.760 | [c6ff6da3](https://github.com/MathSMB/orca/tree/c6ff6da3/src) |
   | Terminal que sobrevive | 17/04 | 109.502 | [fd4f986c](https://github.com/MathSMB/orca/tree/fd4f986c/src) |

2. **A versão 1.0 saiu em três dias** com terminal, projetos, tarefas, abas e temas. Usar cedo valeu
   mais do que planejar tudo.
3. **Consertar custa mais que criar.** Em dezembro foram 5.527 commits de correção e 577 de função nova.
4. **O que deixaram para depois saiu caro.** A tradução entrou em junho e já soma mais de mil
   commits. Windows com WSL, quase mil. Vamos separar os textos do código desde a V1.
5. **Agentes são a parte que mais quebra:** 723 issues, porque cada CLI muda o tempo todo.
   Começamos com uma só.

## Como estudar cada versão

1. Leia o **"Ler antes"** no Orca do começo, não no atual.
2. Faça as issues na ordem. Cada uma cabe num PR pequeno.
3. Antes de fechar, filtre a área em `issues-fechadas.csv` e tente quebrar o nosso do mesmo jeito.
4. Escreva em três linhas o que aprendeu.

As datas mostram quando cada coisa nasceu no Orca.

---

## V1 · Uma janela com um terminal
**Você aprende:** como funciona um app de desktop, e por que a tela não pode mexer direto no computador.
**Ler antes:** [as 927 linhas do primeiro terminal](https://github.com/MathSMB/orca/tree/2b8a543e/src).

| # | Issue | No Orca |
| --- | --- | --- |
| 1.1 | App Electron com React e TypeScript abrindo uma janela | 16/03 |
| 1.2 | Canal seguro entre a tela e o sistema (preload tipado e validado) | 16/03 |
| 1.3 | Terminal com xterm.js e node-pty | 16/03 |
| 1.4 | Terminal acompanha o tamanho da janela | 19/03 |
| 1.5 | Copiar, colar e apagar palavra (`Ctrl+Backspace`) | 19/03 |
| 1.6 | Clicar em link abre o navegador | 19/03 |
| 1.7 | Cores, fonte Geist, botões e menus com shadcn/ui; tema claro e escuro | 16/03 |
| 1.8 | Textos da tela fora do código, em português e inglês | 09/06 (tarde demais) |
| 1.9 | CI: tipos, estilo e build em cada PR | 16/03 |

**Pronto quando:** `vim`, `htop` e o Claude Code funcionam dentro dela.
**Tropeço deles:** terminal saía errado no Linux, e ouvintes vazavam a cada terminal aberto (PRs #5 e #6).

## V2 · Projetos e tarefas isoladas
**Você aprende:** Git por dentro (worktrees), estado global da interface e como guardar dados.
**Ler antes:** `src/main/git/worktree.ts` (94 linhas) e `repo.ts` na [1.0.1](https://github.com/MathSMB/orca/tree/80d005dd/src).

| # | Issue | No Orca |
| --- | --- | --- |
| 2.1 | Barra esquerda com largura ajustável (`Ctrl/Cmd+B`) | 18/03 |
| 2.2 | Adicionar projeto por pasta | 17/03 |
| 2.3 | Criar tarefa: worktree e branch próprias (`Ctrl/Cmd+N`) | 17/03 |
| 2.4 | Cartão da tarefa: nome, branch, estado | 18/03 |
| 2.5 | Trocar de tarefa sem matar o terminal da outra | 18/03 |
| 2.6 | Renomear e apagar tarefa, avisando do que seria perdido | 24/03 |
| 2.7 | Guardar e restaurar tudo ao reabrir | 18/03 |
| 2.8 | Nomes com espaço e acento | 22/03 |
| 2.9 | Clonar projeto por endereço | 07/04 |
| 2.10 | Pasta que não é repositório Git | 07/04, PR #356 |
| 2.11 | Script de preparação ao criar a tarefa (`npm install`) | 08/04 |
| 2.12 | Buscar, agrupar, fixar e ordenar | 15/04 |

**Pronto quando:** três tarefas do mesmo projeto rodam ao mesmo tempo sem se misturar.
**Tropeço deles:** criar várias ao mesmo tempo disputa a trava do Git (#2259).

## V3 · Abas e tela dividida
**Você aprende:** estruturas em árvore (cada divisão tem dois filhos) e arrastar e soltar.
**Ler antes:** `TabBar.tsx` e `TerminalPane.tsx` na 1.0.1.

| # | Issue | No Orca |
| --- | --- | --- |
| 3.1 | Abas: criar, fechar, renomear | 17/03 |
| 3.2 | Reordenar arrastando | 24/03 |
| 3.3 | Dividir para o lado e para baixo | 18/03 |
| 3.4 | Ajustar o tamanho arrastando a linha | 22/03, PR #22 |
| 3.5 | Arrastar uma aba para criar divisão | 16/04 |
| 3.6 | Um só sistema para aba de terminal, arquivo e navegador | 07/04 |
| 3.7 | Reabrir aba fechada; fechar volta à última usada | 17/04 |
| 3.8 | Atalhos para trocar de aba e de tarefa (1 a 9) | 08/04 |
| 3.9 | Restaurar as divisões ao reabrir | 18/03 |

**Pronto quando:** quatro painéis em grade voltam iguais depois de fechar o app.
**Tropeço deles:** ao fechar um grupo, o foco ia para o lugar errado (#61415).

## V4 · Agentes
**Você aprende:** conversar com programas de terceiros, máquinas de estado e notificações.
**Ler antes:** o detector pelo título do terminal, de 28/03 (PR #178), e depois a troca por ganchos, em 24/04.

| # | Issue | No Orca |
| --- | --- | --- |
| 4.1 | Detectar se o Claude Code está instalado | 21/04 |
| 4.2 | Abrir o agente com um clique, já com o pedido | 21/04 |
| 4.3 | Estado pelos ganchos do Claude: trabalhando, esperando, terminou | 24/04 |
| 4.4 | Indicador na aba e no cartão da tarefa | 24/04 |
| 4.5 | Notificação do sistema que leva ao painel certo | 06/04 |
| 4.6 | "Precisa de você" e não lidos em negrito | 01/05 |
| 4.7 | Segundo agente: Codex | 24/04 |
| 4.8 | Agente personalizado | depois |
| 4.9 | Uso e limites na barra de status | 11/04, PR #483 |
| 4.10 | Continuar conversas antigas | 10/06 |

**Pronto quando:** você trabalha em outra tarefa e é avisado só quando precisam de você.
**Tropeço deles:** queda de conexão aparecia como "terminou" (#9151). Na dúvida, diga "não sei".

## V5 · Arquivos e editor
**Você aprende:** listas enormes sem travar, observar o disco e tratar edição ao mesmo tempo.
**Ler antes:** o [Orca de 22/03](https://github.com/MathSMB/orca/tree/c0eaf328/src), PR #21, que trouxe tudo isso junto.

| # | Issue | No Orca |
| --- | --- | --- |
| 5.1 | Barra direita com ícones (`Ctrl/Cmd+L`) | 22/03 |
| 5.2 | Explorador de arquivos | 22/03 |
| 5.3 | Criar, renomear, mover e apagar | 29/03 |
| 5.4 | Atualizar sozinho quando algo muda no disco | 10/04 |
| 5.5 | Editor Monaco em aba, com salvar | 22/03 |
| 5.6 | Aba de prévia, como no VS Code | 26/03 |
| 5.7 | Arquivo mudou por fora enquanto você edita | 05/04 |
| 5.8 | Ir para arquivo (`Ctrl/Cmd+P`) | 28/03, PR #177 |
| 5.9 | Buscar no projeto (`Ctrl/Cmd+Shift+F`) com ripgrep | 23/03, PR #78 |
| 5.10 | Clicar em `arquivo:linha` no terminal abre o editor | 23/03 |
| 5.11 | Arrastar arquivo para o agente | 24/03, PR #82 |
| 5.12 | Ver imagem, PDF e Markdown | 28/03 a 07/04 |
| 5.13 | Paleta geral (`Ctrl/Cmd+K`) | 10/04, PR #469 |

**Pronto quando:** você faz uma correção pequena sem abrir outro editor.
**Tropeço deles:** perder rascunho quando o agente grava o mesmo arquivo (#7265).

## V6 · Git e revisão
**Você aprende:** o modelo do Git (índice, base, mesclagem) e como mostrar diferenças.
**Ler antes:** a primeira versão do painel, no Orca de 22/03.

| # | Issue | No Orca |
| --- | --- | --- |
| 6.1 | Lista de mudanças com estado de cada arquivo | 22/03 |
| 6.2 | Diferença lado a lado e em linha | 22/03 |
| 6.3 | Editar dentro da diferença | 25/03, PR #107 |
| 6.4 | Preparar e desfazer | 27/03 |
| 6.5 | Commitar pelo painel | 03/05 |
| 6.6 | Enviar, puxar e sincronizar | 07/05 |
| 6.7 | Comparar com a branch de origem | 28/03 |
| 6.8 | Ver e resolver conflitos | 29/03 |
| 6.9 | Todos os arquivos numa página, com árvore | 16/05 |
| 6.10 | Comentar linhas e mandar ao agente | 08/05 |
| 6.11 | Mensagem de commit pela IA | 15/05, PR #1487 |
| 6.12 | Histórico em grafo | 16/05, PR #1969 |

**Pronto quando:** você revisa o trabalho do agente, comenta e ele corrige, sem sair do app.
**Tropeço deles:** chamar o Git demais: 17 mil processos numa sessão (#53209).

## V7 · Terminal que não morre
**Você aprende:** processos em segundo plano, protocolos e recuperação de falhas. É a mais difícil.
**Ler antes:** o [Orca de 17/04](https://github.com/MathSMB/orca/tree/fd4f986c/src), PR #729.

| # | Issue | No Orca |
| --- | --- | --- |
| 7.1 | Terminais num processo separado do app | 17/04 |
| 7.2 | Fechar e abrir o app reencontra o agente trabalhando | 17/04 |
| 7.3 | Guardar o histórico da tela com limite | 17/04 |
| 7.4 | Terminal escondido não desenha, mas não perde nada | depois |
| 7.5 | Conversar com versões diferentes do processo após atualizar | depois |
| 7.6 | Reconhecer painel travado e religar | depois |
| 7.7 | Pôr tarefa para dormir e acordar | 20/04 e 15/06 |
| 7.8 | Ver memória e processador por tarefa | 26/04 |

**Pronto quando:** dez terminais ativos não atrasam a digitação, e matar a janela não mata o agente.
**Tropeço deles:** painel congelado com o processo vivo (#41931, #37822).

## V8 · GitHub
**Você aprende:** APIs, cache e limites de uso.
**Ler antes:** `src/main/github/client.ts` na 1.0.1 (168 linhas).

| # | Issue | No Orca |
| --- | --- | --- |
| 8.1 | Estado do PR no cartão da tarefa | 18/03 |
| 8.2 | Painel de checagens da CI | 28/03 |
| 8.3 | Mandar a falha para o agente | depois |
| 8.4 | Comentários do PR | 07/04 |
| 8.5 | Criar PR | 15/05 e 16/06 |
| 8.6 | Fazer o merge | 26/03 |
| 8.7 | Listar issues e criar tarefa a partir de uma | 17/04 |
| 8.8 | Economizar chamadas com cache | 26/03, PR #127 |

**Pronto quando:** da issue ao merge sem abrir o navegador.
**Tropeço deles:** o diff mostrava como removido o que era novo na base (#68897).

## V9 · Chat
**Você aprende:** fluxo de dados em tempo real e protocolos de agente (ACP).
**Ler antes:** os commits `native-chat` a partir de 29/06.

| # | Issue | No Orca |
| --- | --- | --- |
| 9.1 | Mensagens com Markdown e código | 29/06 |
| 9.2 | Resposta aparecendo aos poucos sem travar | depois |
| 9.3 | Cartões do que o agente fez | depois |
| 9.4 | Aprovar ou negar permissão | depois |
| 9.5 | Escolher modelo, citar arquivo com `@`, comandos com `/` | depois |
| 9.6 | Colar imagem | 29/06 |
| 9.7 | Alternar entre chat e terminal na mesma conversa | 29/06 |
| 9.8 | Outros agentes por ACP | 07/10, PR #26401 |

**Pronto quando:** dá para passar o dia no chat sem sentir falta do terminal.
**Tropeço deles:** é a área que mais deu trabalho em 2026 depois do celular: 877 commits de correção.

## V10 · Navegador embutido
**Você aprende:** isolar páginas de terceiros com segurança.
**Ler antes:** o [Orca de 10/04](https://github.com/MathSMB/orca/tree/c6ff6da3/src), PR #430.

| # | Issue | No Orca |
| --- | --- | --- |
| 10.1 | Aba de navegador com endereço, voltar e recarregar | 10/04 |
| 10.2 | Links do app abrem nela | 10/04 |
| 10.3 | Perceber portas abertas e oferecer abrir | depois |
| 10.4 | Pegar elemento e mandar ao agente | 10/04 |
| 10.5 | Ferramentas de desenvolvedor | depois |
| 10.6 | Simular tamanho de celular | 02/05 |
| 10.7 | O agente controla o navegador | 20/04, PR #856 |

**Pronto quando:** você vê seu app, aponta um erro e o agente corrige.

## V11 · Pronto para outras pessoas
**Você aprende:** distribuir software, medir desempenho e receber contribuições.

| # | Issue | No Orca |
| --- | --- | --- |
| 11.1 | Configurações com busca | 18/03 |
| 11.2 | Atalhos personalizáveis | 21/05, PR #2581 |
| 11.3 | Instaladores para Mac, Windows e Linux | 19/03 |
| 11.4 | Atualização automática que não mata agente | 30/03 |
| 11.5 | Dez agentes por oito horas sem a memória crescer | depois |
| 11.6 | Acessibilidade: teclado e leitor de tela | depois |
| 11.7 | Primeira abertura guiada | depois |
| 11.8 | Guia de contribuição e modelos de issue | 13/04 |

**Pronto quando:** alguém que você não conhece instala e usa por uma semana.
**Tropeço deles:** memória esgotada com muitos agentes (#29899, #19831).

## V12 · O nosso diferencial
A base já será nossa, e você terá usado o app todo dia. A escolha sai do que mais fizer falta. O
protótipo das camadas e do "apontar e falar" está guardado em [`prototipo/`](../prototipo/README.md).

## Fica para depois

| Assunto | Issues no histórico | Por que esperar |
| --- | --- | --- |
| Orquestração, linha de comando e automação | 445 | Precisa da V4 e da V7 firmes |
| Celular | 236 | É outro app inteiro |
| Bots e conectores | 229 | Precisa de servidor |
| SSH e servidor remoto | 194 | Multiplica cada caso por dois |
| WSL | 130 com Windows | Só com alguém usando no dia a dia |

## Números por área

Issues resolvidas citadas no histórico: Agentes 723 · Visual e idioma 465 · Orquestração 445 ·
Terminal 372 · Projetos e tarefas 305 · Chat 290 · Editor 281 · PR e tarefas externas 248 ·
Celular 236 · Outros 230 · Bots 229 · SSH 194 · Navegador 181 · Controle de versão 178 ·
Arquivos e busca 152 · Windows e WSL 130 · Instalação 84 · Limites e contas 72 ·
Estado e desempenho 69 · Abas 46.
