# Relatório geral, 29/12/2026

Releitura do projeto inteiro, com cada item conferido no código e os testes rodados de novo. Corrige o
[relatório de 25/12](RELATORIO-2026-12-25.md), que dava a V7 e a V11 como mais prontas do que estão.

![O app hoje](design/app-escuro.png)

## Onde está o código

| | |
| --- | --- |
| Pasta | `peixe-espada/` no fork do Orca |
| Branch | `claude/intelligent-wozniak-18o7vh` |
| Remoto | https://github.com/MathSMB/orca |
| Repositório próprio | Sem acesso até hoje |
| Tamanho | 13.232 linhas em `src/` |
| Testes | 31 automáticos e 18 fluxos no app aberto, todos passando hoje no Linux; a última CI passou também no Windows. Mac nunca rodou |

## Features por versão

Legenda: ✅ feito · 🚧 pela metade · ⏳ falta. Total: 87 ✅, 12 🚧, 5 ⏳, de 104.

### V1 · Uma janela com um terminal (9 de 9)

| # | Feature | Situação | Observação |
| --- | --- | --- | --- |
| 1.1 | App Electron com React e TypeScript abrindo uma janela | ✅ | — |
| 1.2 | Canal seguro entre a tela e o sistema (preload tipado e validado) | ✅ | — |
| 1.3 | Terminal com xterm.js e node-pty | ✅ | — |
| 1.4 | Terminal acompanha o tamanho da janela | ✅ | — |
| 1.5 | Copiar, colar e apagar palavra (`Ctrl+Backspace`) | ✅ | — |
| 1.6 | Clicar em link abre o navegador | ✅ | — |
| 1.7 | Cores, fonte Geist, botões e menus com shadcn/ui; tema claro e escuro | ✅ | — |
| 1.8 | Textos da tela fora do código, em português e inglês | ✅ | — |
| 1.9 | CI: tipos, estilo e build em cada PR | ✅ | — |

### V2 · Projetos e tarefas isoladas (11 de 12)

| # | Feature | Situação | Observação |
| --- | --- | --- | --- |
| 2.1 | Barra esquerda com largura ajustável (`Ctrl/Cmd+B`) | ✅ | — |
| 2.2 | Adicionar projeto por pasta | ✅ | — |
| 2.3 | Criar tarefa: worktree e branch próprias (`Ctrl/Cmd+N`) | ✅ | — |
| 2.4 | Cartão da tarefa: nome, branch, estado | ✅ | — |
| 2.5 | Trocar de tarefa sem matar o terminal da outra | ✅ | — |
| 2.6 | Renomear e apagar tarefa, avisando do que seria perdido | ✅ | — |
| 2.7 | Guardar e restaurar tudo ao reabrir | ✅ | — |
| 2.8 | Nomes com espaço e acento | ✅ | — |
| 2.9 | Clonar projeto por endereço | ✅ | Testado com um repositório real |
| 2.10 | Pasta que não é repositório Git | ✅ | — |
| 2.11 | Script de preparação ao criar a tarefa (`npm install`) | ✅ | — |
| 2.12 | Buscar, agrupar, fixar e ordenar | 🚧 | Busca, agrupa por projeto e fixa; falta ordenar arrastando |

### V3 · Abas e tela dividida (9 de 9)

| # | Feature | Situação | Observação |
| --- | --- | --- | --- |
| 3.1 | Abas: criar, fechar, renomear | ✅ | — |
| 3.2 | Reordenar arrastando | ✅ | — |
| 3.3 | Dividir para o lado e para baixo | ✅ | — |
| 3.4 | Ajustar o tamanho arrastando a linha | ✅ | — |
| 3.5 | Arrastar uma aba para criar divisão | ✅ | — |
| 3.6 | Um só sistema para aba de terminal, arquivo e navegador | ✅ | — |
| 3.7 | Reabrir aba fechada; fechar volta à última usada | ✅ | — |
| 3.8 | Atalhos para trocar de aba e de tarefa (1 a 9) | ✅ | — |
| 3.9 | Restaurar as divisões ao reabrir | ✅ | — |

### V4 · Agentes (8 de 10)

| # | Feature | Situação | Observação |
| --- | --- | --- | --- |
| 4.1 | Detectar se o Claude Code está instalado | ✅ | — |
| 4.2 | Abrir o agente com um clique, já com o pedido | ✅ | — |
| 4.3 | Estado pelos ganchos do Claude: trabalhando, esperando, terminou | ✅ | Confirmado com o Claude real |
| 4.4 | Indicador na aba e no cartão da tarefa | ✅ | — |
| 4.5 | Notificação do sistema que leva ao painel certo | 🚧 | O código existe; ninguém viu a notificação aparecer |
| 4.6 | "Precisa de você" e não lidos em negrito | ✅ | — |
| 4.7 | Segundo agente: Codex | 🚧 | O app abre o Codex, mas nunca foi testado com ele |
| 4.8 | Agente personalizado | ✅ | Cadastra e aparece no menu; não testado abrindo um agente de verdade |
| 4.9 | Uso e limites na barra de status | ✅ | — |
| 4.10 | Continuar conversas antigas | ✅ | — |

### V5 · Arquivos e editor (12 de 13)

| # | Feature | Situação | Observação |
| --- | --- | --- | --- |
| 5.1 | Barra direita com ícones (`Ctrl/Cmd+L`) | ✅ | — |
| 5.2 | Explorador de arquivos | ✅ | — |
| 5.3 | Criar, renomear, mover e apagar | ✅ | — |
| 5.4 | Atualizar sozinho quando algo muda no disco | ✅ | — |
| 5.5 | Editor Monaco em aba, com salvar | ✅ | — |
| 5.6 | Aba de prévia, como no VS Code | ✅ | — |
| 5.7 | Arquivo mudou por fora enquanto você edita | ✅ | — |
| 5.8 | Ir para arquivo (`Ctrl/Cmd+P`) | ✅ | — |
| 5.9 | Buscar no projeto (`Ctrl/Cmd+Shift+F`) com ripgrep | ✅ | — |
| 5.10 | Clicar em `arquivo:linha` no terminal abre o editor | ✅ | — |
| 5.11 | Arrastar arquivo para o agente | ✅ | — |
| 5.12 | Ver imagem, PDF e Markdown | 🚧 | Imagem e Markdown sim; PDF não |
| 5.13 | Paleta geral (`Ctrl/Cmd+K`) | ✅ | — |

### V6 · Git e revisão (11 de 12)

| # | Feature | Situação | Observação |
| --- | --- | --- | --- |
| 6.1 | Lista de mudanças com estado de cada arquivo | ✅ | — |
| 6.2 | Diferença lado a lado e em linha | ✅ | — |
| 6.3 | Editar dentro da diferença | ✅ | — |
| 6.4 | Preparar e desfazer | ✅ | — |
| 6.5 | Commitar pelo painel | ✅ | — |
| 6.6 | Enviar, puxar e sincronizar | ✅ | — |
| 6.7 | Comparar com a branch de origem | ✅ | — |
| 6.8 | Ver e resolver conflitos | ✅ | — |
| 6.9 | Todos os arquivos numa página, com árvore | 🚧 | Tudo numa página sim; sem árvore de pastas |
| 6.10 | Comentar linhas e mandar ao agente | ✅ | — |
| 6.11 | Mensagem de commit pela IA | ✅ | Confirmado com o Claude real |
| 6.12 | Histórico em grafo | ✅ | — |

### V7 · Terminal que não morre (5 de 8)

| # | Feature | Situação | Observação |
| --- | --- | --- | --- |
| 7.1 | Terminais num processo separado do app | ✅ | — |
| 7.2 | Fechar e abrir o app reencontra o agente trabalhando | ✅ | — |
| 7.3 | Guardar o histórico da tela com limite | ✅ | — |
| 7.4 | Terminal escondido não desenha, mas não perde nada | ✅ | — |
| 7.5 | Conversar com versões diferentes do processo após atualizar | 🚧 | Encerra o processo antigo se estiver parado; se houver agente nele, ele some da tela |
| 7.6 | Reconhecer painel travado e religar | ⏳ | Não existe |
| 7.7 | Pôr tarefa para dormir e acordar | ✅ | — |
| 7.8 | Ver memória e processador por tarefa | 🚧 | Só memória; falta processador |

### V8 · GitHub (7 de 8)

| # | Feature | Situação | Observação |
| --- | --- | --- | --- |
| 8.1 | Estado do PR no cartão da tarefa | ✅ | — |
| 8.2 | Painel de checagens da CI | ✅ | — |
| 8.3 | Mandar a falha para o agente | ✅ | — |
| 8.4 | Comentários do PR | ✅ | — |
| 8.5 | Criar PR | ✅ | Testado com um GitHub simulado |
| 8.6 | Fazer o merge | ✅ | Testado com um GitHub simulado |
| 8.7 | Listar issues e criar tarefa a partir de uma | ✅ | — |
| 8.8 | Economizar chamadas com cache | 🚧 | Só no cartão da tarefa, a cada dois minutos |

### V9 · Chat (7 de 8)

| # | Feature | Situação | Observação |
| --- | --- | --- | --- |
| 9.1 | Mensagens com Markdown e código | ✅ | — |
| 9.2 | Resposta aparecendo aos poucos sem travar | ✅ | — |
| 9.3 | Cartões do que o agente fez | ✅ | — |
| 9.4 | Aprovar ou negar permissão | ✅ | Confirmado com o Claude real |
| 9.5 | Escolher modelo, citar arquivo com `@`, comandos com `/` | ✅ | — |
| 9.6 | Colar imagem | ✅ | — |
| 9.7 | Alternar entre chat e terminal na mesma conversa | ✅ | — |
| 9.8 | Outros agentes por ACP | ⏳ | Não existe |

### V10 · Navegador embutido (6 de 7)

| # | Feature | Situação | Observação |
| --- | --- | --- | --- |
| 10.1 | Aba de navegador com endereço, voltar e recarregar | ✅ | — |
| 10.2 | Links do app abrem nela | ✅ | Só endereços locais; os outros abrem no seu navegador, por escolha |
| 10.3 | Perceber portas abertas e oferecer abrir | ✅ | — |
| 10.4 | Pegar elemento e mandar ao agente | ✅ | Funciona; com a tela dividida, a barra do pedido fica espremida (defeito visual) |
| 10.5 | Ferramentas de desenvolvedor | ✅ | — |
| 10.6 | Simular tamanho de celular | ✅ | — |
| 10.7 | O agente controla o navegador | ⏳ | Não existe |

### V11 · Pronto para outras pessoas (2 de 8)

| # | Feature | Situação | Observação |
| --- | --- | --- | --- |
| 11.1 | Configurações com busca | ✅ | — |
| 11.2 | Atalhos personalizáveis | ✅ | — |
| 11.3 | Instaladores para Mac, Windows e Linux | 🚧 | Só Windows, sem assinatura; falta Mac e Linux |
| 11.4 | Atualização automática que não mata agente | ⏳ | Não existe |
| 11.5 | Dez agentes por oito horas sem a memória crescer | ⏳ | Nunca foi feito |
| 11.6 | Acessibilidade: teclado e leitor de tela | 🚧 | Teclado e verificação automática sim; nunca testado com leitor de tela |
| 11.7 | Primeira abertura guiada | 🚧 | Só uma tela de boas-vindas e o botão de instalar o Claude |
| 11.8 | Guia de contribuição e modelos de issue | 🚧 | Guia sim; faltam os modelos de issue |

### V12 · O nosso diferencial
⏳ Não começou. A escolha é de Matheus, depois de usar o app.

### Mais tarde
⏳ Orquestração de agentes, celular, bots, SSH e WSL.

## A Forja está sendo usada por inteiro?

**Não.** A cópia usada está 32 commits atrás da atual, que tem 22 skills.

| Skill | Usada? | O que aconteceu |
| --- | --- | --- |
| `features` | Sim | Este relatório |
| `brainstorm` | Em parte | A pesquisa e a escolha de tecnologias; sem o relatório final no formato dela |
| `grill` | Em parte | Só na V1 |
| `rfc` | Em parte | V1 completa. Da V2 em diante o código veio antes da aprovação, sem PRD e sem issues no GitHub |
| `commit` | Em parte | Mensagens no padrão; nenhum PR, e vários commits passaram de mil linhas |
| `setup-quality-gate`, `testes`, `seguranca` | Não | Combinado para a V2; já estamos na V11 |
| `registrar-aprendizado` | Não | Duas falhas do gate foram achadas em dezembro e não foram registradas |
| `release`, `gravar-demo`, `observabilidade`, `orquestrar-ias`, `babysit-pr`, `alerta-de-uso` | Não | As duas primeiras fazem falta; `babysit-pr` depende de PR |
| `deploy` | Não se aplica | É para sites; aqui se distribui um instalador |
| `tempo`, `spec`, `design`, `regras-de-negocio`, `analise`, `issue-para-pr` | Não | Não estavam na cópia usada. `tempo` é a feita para períodos autônomos |

## Defeito achado hoje
Com a tela dividida, a barra do "apontar e pedir" espreme o campo de texto, e o botão de fechar sai da tela.

## Ordem sugerida
1. Acesso ao repositório `peixe-espada`.
2. Atualizar a Forja e instalar quality gate, testes e segurança nele.
3. Confirmar as seis decisões pendentes e a RFC-0002.
4. Corrigir o defeito acima e fechar as features pela metade, uma por PR, com `spec`.
5. Matheus usar o app por uma semana; daí sai a V12.
