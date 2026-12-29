# Inventário: nenhuma função do Orca pode sumir

Tirado do código do Orca 1.4.214 em 29/12/2026. É a lista de conferência do visual novo: uma linha só é marcada depois de
abrir a função no app novo. Fontes: `ui-chrome-types.ts`, `app-rail-destinations.ts`, `settings-pages.ts`,
`src/shared/keybindings/`.

## Páginas

| Página                                                      | Lugar novo             | Conferida |
| ----------------------------------------------------------- | ---------------------- | --------- |
| Workspaces, terminal e chat                                 | Modos Agentes e Editor | [ ]       |
| Issues e PRs (`tasks`)                                      | Menu da esquerda       | [ ]       |
| Automações                                                  | Menu da esquerda       | [ ]       |
| Atividade                                                   | Sino, no topo          | [ ]       |
| Artefatos, habilidades, extensões, celular, espaço em disco | Todas as ferramentas   | [ ]       |
| Quadro de tarefas                                           | Todas as ferramentas   | [ ]       |
| Configurações                                               | Embaixo, à esquerda    | [ ]       |

## Painel da direita (13)

| Painel                                                              | Lugar novo                                                     | Conferido |
| ------------------------------------------------------------------- | -------------------------------------------------------------- | --------- |
| Arquivos, busca, mudanças, verificações, verificações de PR, portas | Abas do painel no modo Agentes; barra de ícones no modo Editor | [ ]       |
| Conversas antigas (`vault`), workspaces ligados                     | Botão + do painel e Todas as ferramentas                       | [ ]       |
| Bots: atividade, automações, conectores, conversas, pessoas         | Painel da direita, com um bot aberto                           | [ ]       |
| Painéis de extensões                                                | Botão + do painel                                              | [ ]       |

## Barra de baixo (17)

Limites de Claude, Codex, Gemini, Antigravity, OpenCode, Kimi, MiniMax, Grok, Cursor, Copilot, ZCode, Muse e DeepSeek;
SSH; memória e processador; portas; autoria da linha. Todos continuam na barra de baixo. [ ]

## Configurações

Mesmas páginas: geral, extensões, agentes, contas, bots, chat e voz, orquestração, automações, navegador e uso do
computador, habilidades e MCP, servidores, celular, integrações, compartilhamento, workspaces, terminal, Git e revisão,
aparência, notificações, atalhos, privacidade, experimental, uso. [ ]

## Ações com atalho (108)

Os atalhos não mudam. `Ctrl K` e `Ctrl N` já fazem no Orca o que o desenho pede.

| Grupo               | Ações                                                                                                                                                                                                                                                                                                              | Onde ficam                            |
| ------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------- |
| `app`               | forceReload, settings                                                                                                                                                                                                                                                                                              | Menu do app e Configurações           |
| `botItem`           | back, next, previous                                                                                                                                                                                                                                                                                               | Bots                                  |
| `browser`           | annotateElement, back, find, focusAddressBar, forward, grabElement, hardReload, reload, showHistory                                                                                                                                                                                                                | Aba Navegador                         |
| `chat`              | find                                                                                                                                                                                                                                                                                                               | Conversa                              |
| `dashboard`         | toggle                                                                                                                                                                                                                                                                                                             | Todas as ferramentas                  |
| `editor`            | addReviewNote, copyContext, find, goToSymbolInWorkspace, markdownPreview, navigateBack, navigateForward, nextChange, previousChange, replace, save, toggleChangesView, toggleWordWrap                                                                                                                              | Modo Editor e abas de arquivo         |
| `fileExplorer`      | copyPath, copyRelativePath, delete, redo, toggleDotfiles, undo                                                                                                                                                                                                                                                     | Arquivos                              |
| `floatingTerminal`  | toggle                                                                                                                                                                                                                                                                                                             | Barra de baixo e Todas as ferramentas |
| `floatingWorkspace` | maximize, minimize                                                                                                                                                                                                                                                                                                 | Barra de baixo e Todas as ferramentas |
| `page`              | search                                                                                                                                                                                                                                                                                                             | Página aberta                         |
| `settings`          | search                                                                                                                                                                                                                                                                                                             | Configurações                         |
| `sidebar`           | checks, childWorkspaces, explorer, focusWorktreeList, left, ports, projects, right, search, sleepingWorkspaces, sourceControl                                                                                                                                                                                      | Menu da esquerda e painel da direita  |
| `sourceControl`     | sendReviewNotes                                                                                                                                                                                                                                                                                                    | Mudanças                              |
| `tab`               | close, closeAll, moveLeft, moveRight, newAgent, newBrowser, newBrowserSplitRight, newMarkdown, newSimulator, newTerminal, nextAllTypes, nextSameType, nextTerminal, openMarkdown, openQuickCommandsMenu, previousAllTypes, previousRecent, previousSameType, previousTerminal, rename, reopenClosed, selectByIndex | Botão + e barra de abas               |
| `terminal`          | clear, clearPaneTitle, closePane, copySelection, copySessionId, equalizePaneSizes, expandPane, focusNextPane, focusPreviousPane, paste, search, selectAll, setTitle, splitDown, splitRight, switchInputSource, toggleNativeChat                                                                                    | Aba Terminal                          |
| `view`              | plugins, tasks                                                                                                                                                                                                                                                                                                     | Menu da esquerda                      |
| `voice`             | dictation                                                                                                                                                                                                                                                                                                          | Campo de pedir                        |
| `workspace`         | create, delete, openBoard, rename, selectByIndex                                                                                                                                                                                                                                                                   | Menu da esquerda                      |
| `worktree`          | history, history, navigateDown, navigateUp, palette, quickOpen                                                                                                                                                                                                                                                     | Ctrl K, Ctrl P e menu da esquerda     |
| `zoom`              | in, out, reset                                                                                                                                                                                                                                                                                                     | Menu do app                           |

## Desligadas, sem apagar (T6)

Celular fora da rede local, notificação no celular, conta Orca, links públicos, conectores pela nuvem e envio de
comentários ou erros. Ver a [RFC-0001](rfc/RFC-0001-peixe-espada-sobre-o-orca.md).
