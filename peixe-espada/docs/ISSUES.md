# Issues do Peixe-espada

Objetivo: uma IDE **muito parecida com o Orca** (que segue VS Code e Cursor), no visual e no uso.
Funcionalidade nova só depois da fase 4.

**De onde veio esta lista:** da leitura do código do Orca (v1.4.214), do guia de estilo dele, dos
comentários do código, que citam mais de mil números de issues e PRs, e de issues públicas achadas
por busca. A lista completa de issues do projeto original não foi lida: faltou acesso à API.

**Como ler:** "Tropeço" é um problema que o Orca já teve ali. "Ver" é onde olhar no código dele
(MIT: dá para aproveitar trechos mantendo o aviso de copyright; nome e logo, não).

## A tela

```text
┌──┬───────────────┬─────────────────────────┬─────────────────────┬──────────────┐
│  │ Buscar        │ [aba] [aba] +        …  │ [aba] +          …  │ ▤ ⌕ ⎇ ✓     │
│T │ Projetos    + │                         │                     │ arquivos,    │
│R │  acme-web     │  terminal, chat,        │  outro painel       │ busca, git,  │
│I │   ▸ tarefa 1  │  editor, diff ou        │  dividido           │ checagens    │
│L │   ▸ tarefa 2  │  navegador              │                     │              │
│H │  acme-api     │                         │                     │              │
│O │   ▸ tarefa 3  │                         │                     │              │
├──┴───────────────┴─────────────────────────┴─────────────────────┴──────────────┤
│ uso dos agentes · branch · avisos                                               │
└─────────────────────────────────────────────────────────────────────────────────┘
```

Regras do visual: cinza neutro, cor só para estado; fonte Geist na interface e monoespaçada no
código; ícones Lucide; abas em pílula de 26 px; barra lateral a partir de 220 px; tema claro e escuro.

## Fase 0 · Base

### 1. Criar o app de desktop
Electron, React, TypeScript, Tailwind e shadcn/ui, como o Orca.
- **Pronto quando:** abre no Mac, no Windows e no Linux, e a CI gera os três.
- **Ver:** `electron.vite.config.ts`, `package.json`

### 2. Separar a interface do que mexe no computador
A tela pede; o processo principal executa. Canais com tipos e entrada validada.
- **Pronto quando:** a tela não tem acesso direto a Node, e nenhum pedido inválido passa.
- **Ver:** `src/preload`, `src/main/ipc`

### 3. Sistema visual
Cores, fontes, raios, temas claro e escuro, botões, menus, diálogos.
- **Pronto quando:** existe uma página com todos os componentes nos dois temas.
- **Ver:** `docs/STYLEGUIDE.md`, `src/renderer/src/assets/main.css`, `src/renderer/src/components/ui`

### 4. Guardar o estado sem perder nada
Projetos, tarefas, abas e tamanhos em SQLite.
- **Pronto quando:** fechar à força e reabrir devolve tudo no lugar.
- **Tropeço:** diferenciar banco ocupado de banco corrompido (#27333).
- **Ver:** `src/main/persistence`

## Fase 1 · Esqueleto que já parece o Orca

### 5. Moldura da janela
Trilho de ícones, barra esquerda, centro, barra direita e barra de status, com largura ajustável.
- **Pronto quando:** `Ctrl/Cmd+B` e `Ctrl/Cmd+L` escondem as barras, e as larguras são lembradas.
- **Ver:** `src/renderer/src/components/app-rail`, `sidebar`, `right-sidebar`, `status-bar`

### 6. Projetos na barra esquerda
Adicionar pasta ou clonar repositório; agrupar, recolher e reordenar.
- **Pronto quando:** funciona também com pasta que não é repositório Git.
- **Ver:** `src/renderer/src/components/sidebar/project-admission`

### 7. Criar tarefa em worktree
Diálogo com projeto, nome, branch de origem e agente (`Ctrl/Cmd+N`).
- **Pronto quando:** cria pasta e branch próprias e já abre o agente.
- **Tropeço:** criações ao mesmo tempo no mesmo repositório disputam a trava do Git (#2259).
- **Ver:** `src/renderer/src/components/new-workspace`

### 8. Cartão da tarefa
Nome, agentes, tempo desde a última atividade e "Precisa de você".
- **Pronto quando:** dá para renomear, fixar e apagar pelo menu.
- **Tropeço:** com muitas tarefas, redesenhar cada linha trava a tela (PR #43924).
- **Ver:** `src/renderer/src/components/sidebar/workspace-card`

### 9. Abas
Criar, fechar, reabrir, renomear, arrastar e fixar.
- **Pronto quando:** cada tarefa lembra as próprias abas.
- **Ver:** `src/renderer/src/components/tab-bar`

### 10. Dividir a tela
Arrastar uma aba para a borda divide em lados ou em cima e embaixo.
- **Pronto quando:** dá para aninhar divisões, ajustar o tamanho e reabrir igual.
- **Ver:** `src/renderer/src/components/tab-group`

## Fase 2 · Terminal e agentes

### 11. Terminal de verdade
xterm.js e node-pty: cores, links, busca, copiar e colar, divisão.
- **Pronto quando:** Claude Code, Codex, `vim` e `htop` funcionam sem falhas visuais.
- **Ver:** `src/renderer/src/components/terminal-pane`, `src/main/pty`

### 12. Terminal sobrevive ao fechar o app
Os terminais rodam num processo separado.
- **Pronto quando:** fechar e abrir o app mostra o agente ainda trabalhando.
- **Tropeço:** painel mostra texto velho e não aceita digitação, com o processo vivo (#41931, #37822).
- **Ver:** `src/main/daemon`

### 13. Terminal escondido não gasta nem trava
- **Pronto quando:** dez terminais com saída constante não atrasam a digitação no visível.
- **Tropeço:** a rolagem congelava ao voltar para uma sessão em segundo plano (#20591).
- **Ver:** `src/renderer/src/components/terminal-pane/parking`

### 14. Detectar e abrir agentes
Encontrar as CLIs instaladas e abrir com um clique; agente padrão nas configurações.
- **Pronto quando:** Claude Code, Codex e OpenCode funcionam, e dá para cadastrar outro.
- **Ver:** `src/shared/agent-launch`, `src/main/preflight`

### 15. Saber o estado do agente
Trabalhando, esperando você, terminou, falhou.
- **Pronto quando:** o estado vem dos ganchos do agente, não de adivinhar o texto.
- **Tropeço:** queda de conexão aparecia como "terminou" (#9151).
- **Ver:** `src/main/agent-hooks`, `src/shared/agent-status`

### 16. Avisar quando precisa de você
Notificação do sistema e lista de pendências.
- **Pronto quando:** clicar no aviso abre o painel certo, e nada avisa sobre o que já está na tela.
- **Ver:** `src/main/notifications`, `src/renderer/src/components/activity`

### 17. Continuar conversas antigas
Histórico por projeto, com busca e retomada.
- **Pronto quando:** uma conversa do Claude ou do Codex volta depois de reiniciar o computador.
- **Ver:** `src/main/ai-vault`

## Fase 3 · Arquivos e Git

### 18. Explorador de arquivos (`Ctrl/Cmd+Shift+E`)
Árvore, criar, renomear, apagar, arrastar para o agente.
- **Pronto quando:** abre um projeto grande sem travar e percebe mudanças feitas por fora.
- **Tropeço:** nomes com acento no Mac não eram localizados (#64892).
- **Ver:** `src/renderer/src/components/right-sidebar/file-explorer`

### 19. Editor de código
Monaco, com busca, substituição e temas.
- **Pronto quando:** salva, avisa do que não foi salvo e trata mudança externa sem perder texto.
- **Tropeço:** o agente grava o arquivo enquanto você edita (#7265).
- **Ver:** `src/renderer/src/components/editor`

### 20. Ir para arquivo (`Ctrl/Cmd+P`)
- **Pronto quando:** responde na hora em projetos com dezenas de milhares de arquivos.
- **Ver:** `src/shared/file-search`

### 21. Buscar no projeto (`Ctrl/Cmd+Shift+F`)
- **Pronto quando:** usa ripgrep, respeita o `.gitignore` e abre no lugar certo.
- **Ver:** `src/main/ripgrep`

### 22. Paleta geral (`Ctrl/Cmd+K`)
Pular para tarefas, abas, arquivos e ações.
- **Pronto quando:** toda ação do app está nela, com o atalho ao lado.
- **Ver:** `src/renderer/src/components/cmd-j`

### 23. Controle de versão (`Ctrl/Cmd+Shift+G`)
Mudanças, preparar, commitar, enviar, comparar com a base.
- **Pronto quando:** cobre o dia a dia sem abrir o terminal e mostra o motivo real das falhas.
- **Tropeço:** disparou mais de 17 mil processos do Git numa sessão (#53209).
- **Ver:** `src/renderer/src/components/right-sidebar/source-control`, `src/main/git`

### 24. Ver diferenças
Lado a lado ou em linha, todos os arquivos numa página.
- **Pronto quando:** mostra só o que a branch mudou.
- **Tropeço:** commits novos da base apareciam como removidos (#68897).
- **Ver:** `src/renderer/src/components/editor/combined-diff`

### 25. Comentar no diff e mandar ao agente
- **Pronto quando:** várias notas vão juntas, com arquivo e linha, e sobrevivem a reabrir o app.
- **Ver:** `src/renderer/src/components/diff-comments`

### 26. Pull request e checagens
Criar PR, ver a CI e mandar a falha para o agente.
- **Pronto quando:** funciona no GitHub com a `gh` já conectada.
- **Ver:** `src/main/github`, `src/renderer/src/components/right-sidebar/checks-panel`

## Fase 4 · Experiência completa

### 27. Chat no lugar do terminal
Conversa com cartões de ferramentas e pedidos de permissão; alterna com o terminal.
- **Pronto quando:** trocar entre os dois mantém a mesma conversa.
- **Ver:** `src/renderer/src/components/native-chat`, `src/main/native-chat`, `src/main/acp`

### 28. Navegador embutido
Abas, endereço, ferramentas de desenvolvedor e "pegar elemento" para o agente.
- **Pronto quando:** abre o `localhost` do projeto e manda o elemento ao agente.
- **Ver:** `src/renderer/src/components/browser-pane`, `src/main/browser`

### 29. Configurações
Aparência, terminal, editor, agentes, Git, atalhos, com busca.
- **Pronto quando:** toda opção vale sem reiniciar.
- **Ver:** `src/renderer/src/components/settings`

### 30. Atalhos personalizáveis
- **Pronto quando:** avisa conflito e não rouba teclas do terminal.
- **Ver:** `src/shared/keybindings`

### 31. Uso e limites dos agentes na barra de status
- **Pronto quando:** mostra quanto falta e quando renova, para Claude e Codex.
- **Ver:** `src/main/rate-limits`, `src/renderer/src/components/status-bar/usage`

### 32. Tarefas do GitHub viram trabalho
Listar issues e abrir uma tarefa a partir de uma.
- **Ver:** `src/renderer/src/components/task-page`

### 33. Português e inglês
- **Pronto quando:** nenhum texto fica fixo no código.
- **Ver:** `src/renderer/src/i18n`

### 34. Instaladores e atualização automática
- **Pronto quando:** atualizar não mata agente em andamento.
- **Tropeço:** o serviço antigo de terminal sobrevivia à atualização e travava painéis (#41931).

### 35. Desempenho com muitas tarefas
- **Pronto quando:** dez agentes por oito horas não fazem a memória crescer sem parar.
- **Tropeço:** memória esgotada e travamentos (#29899, #19831, #38522).

## Depois

Orquestração entre agentes · linha de comando · SSH e servidor próprio · automações · bots ·
plugins · app de celular · Linear, Jira e GitLab · ditado · emuladores.

**Funcionalidade nova:** as camadas e o "apontar e falar" já têm um protótipo em `src/`, guardado
para essa hora.

## Ordem sugerida

1 → 3 → 5 → 6 → 7 → 9 → 11 → 14. Com essas oito, o app já abre, parece o Orca e roda o Claude numa
tarefa isolada. O resto cresce em volta.
