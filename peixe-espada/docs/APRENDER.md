# Aprender com o Peixe-espada

Um caminho por versão: o que ler, a ideia principal e um exercício. Faça na ordem. Cada exercício
leva de 15 a 60 minutos e tem um jeito de conferir se deu certo.

**Antes de começar:** Node 24 e pnpm. Depois, `pnpm install` e `pnpm dev`. O app abre e se atualiza
sozinho quando você salva um arquivo da pasta `src/tela`.

## O mapa

```mermaid
flowchart LR
  T["Tela · src/tela"] <-->|contrato| S["Sistema · src/sistema"]
  S <-->|soquete com senha| H["Hospedeiro · src/hospedeiro"]
  H --> P["PowerShell, Claude Code"]
  C["src/comum"] -.regras puras.-> T & S & H
```

| Pasta | Pode mexer no computador? | Morre ao fechar a janela? |
| --- | --- | --- |
| `src/tela` | Não | Sim |
| `src/sistema` | Sim | Sim |
| `src/hospedeiro` | Sim, só terminais e agentes | **Não** |
| `src/comum` | Não: só contas e regras, fáceis de testar | — |

---

## V1 · Terminal
**Leia:** `comum/contrato.ts` (o começo), `ponte/index.ts`, `sistema/ponte.ts`, `hospedeiro/vazao.ts`.
**Ideia:** a tela só pede. O sistema confere cada pedido antes de obedecer.
**Exercício:** crie o pedido `app:hora`, que devolve a hora do computador, e mostre-a na barra de baixo.
São três lugares: o contrato, o atendente em `sistema/index.ts` e a tela.
**Confira:** apague o atendente. O TypeScript precisa reclamar antes de você abrir o app.

## V2 · Tarefas
**Leia:** `sistema/projetos.ts`, começando por `criar` e `apagarCopia`; `sistema/git.ts`.
**Ideia:** um *worktree* é uma segunda pasta do mesmo repositório, em outra branch.
**Exercício:** no terminal, dentro de um projeto seu, rode `git worktree add ../teste -b teste`, edite um
arquivo lá e veja que a pasta original não mudou. Depois ache no código a linha que faz o mesmo.
**Confira:** `git worktree list` mostra as duas pastas. Desfaça com `git worktree remove ../teste`.

## V3 · Tela dividida
**Leia:** `comum/layout.ts` e `test/layout.test.ts`.
**Ideia:** a tela é uma árvore. Dividir troca uma folha por um galho com duas folhas.
**Exercício:** escreva a função `trocarLados(layout, divisaoId)`, que inverte `a` e `b`.
**Confira:** acrescente-a ao teste das 3.000 operações sorteadas. Nenhuma aba pode sumir.

## V4 · Agentes
**Leia:** `comum/agentes.ts` (`lerGancho`) e `hospedeiro/agentes.ts`.
**Ideia:** o Claude avisa o que está fazendo por uma chamada local. Quem não avisa aparece só como
"aberto", porque informação errada é pior que nenhuma.
**Exercício:** faça o cartão mostrar há quantos minutos o agente está trabalhando. O dado já existe: `desde`.
**Confira:** peça algo demorado ao Claude e veja o número subir.

## V5 · Arquivos
**Leia:** `sistema/caminhos.ts`, `sistema/arquivos.ts` (`gravar`) e `tela/lib/documentos.ts`.
**Ideia:** duas pessoas editam o mesmo arquivo: você e o agente. Antes de gravar, confira se ele ainda é
o que você leu.
**Exercício:** no `caminhoSeguro`, apague a parte que confere o caminho real e rode `pnpm test`.
**Confira:** o teste "nem por atalho" falha. Entenda por quê e desfaça.

## V6 · Git
**Leia:** `comum/mudancas.ts` e `sistema/mudancas.ts` (`separacao` e `comparar`).
**Ideia:** "o que eu mudei?" depende de comparar com quê: o que está preparado, o último commit ou o
ponto em que a branch nasceu.
**Exercício:** mostre no painel quantas linhas entraram e saíram de cada arquivo (`git diff --numstat -z`).
**Confira:** compare com `git diff --stat` no terminal.

## V7 · Terminal que não morre
**Leia:** `hospedeiro/index.ts`, `sistema/hospedeiro.ts` e `reanexar` em `hospedeiro/terminais.ts`.
**Ideia:** quem segura o terminal é outro processo. A janela só se conecta a ele.
**Exercício:** abra um terminal, rode `ping -t localhost`, feche o app escolhendo "Deixar rodando" e abra
de novo. Depois ache no Gerenciador de Tarefas qual processo ficou vivo.
**Confira:** o `ping` continuou contando enquanto a janela estava fechada.

## V8 · GitHub
**Leia:** `sistema/github.ts`.
**Ideia:** o app não guarda sua senha. Ele pede ao `gh`, que já está conectado à sua conta.
**Exercício:** na lista de issues, mostre também as etiquetas. O GitHub já as manda em `labels`.
**Confira:** compare com a página de issues.

## V9 · Chat
**Leia:** `comum/chat.ts` e `test/chat.test.ts`.
**Ideia:** a conversa é uma lista de mensagens pequenas. Cada uma vira "o que muda", e o resto fica igual.
**Exercício:** mostre no fim de cada resposta quanto tempo ela levou (`duration_ms`, na mensagem `result`).
**Confira:** escreva um teste com uma mensagem `result` antes de mexer na tela.

## V10 · Navegador
**Leia:** `sistema/navegador.ts` e `sistema/apontar.ts`.
**Ideia:** uma página de fora é um estranho dentro de casa. Ela não recebe chave nenhuma.
**Exercício:** acrescente um tamanho "tablet", com 820 de largura.
**Confira:** abra um site que muda de formato e alterne entre os três.

## V11 · Acabamento
**Leia:** `esquemaMudancaDeConfig`, em `comum/contrato.ts`.
**Ideia:** um defeito real: mudar o tema apagava os atalhos, porque o validador completava com os
valores padrão o que não tinha sido enviado. Nada dava erro.
**Exercício:** troque `esquemaMudancaDeConfig` por `esquemaConfig.partial()` e rode `pnpm test`.
**Confira:** leia a falha, explique com suas palavras e desfaça.
