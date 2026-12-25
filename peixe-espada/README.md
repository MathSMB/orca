# Peixe-espada

Uma IDE de código aberto para trabalhar com vários agentes de IA ao mesmo tempo, construída do zero e em
público, para aprender. O ponto de partida é o [Orca](https://github.com/stablyai/orca): mesma ideia, código
próprio.

![O app no tema escuro: tarefas à esquerda, conversa com o Claude e o código mudado no centro, Git à direita](docs/design/app-escuro.png)

## O que já faz
- **Tarefas isoladas:** cada uma com sua cópia do projeto e sua branch. Agentes não se atropelam.
- **Agentes:** Claude Code, Codex, Gemini, OpenCode, Cursor, Copilot ou o seu. Do Claude, mostra se está
  trabalhando, se terminou ou se precisa de você.
- **Chat ou terminal** na mesma conversa com o Claude.
- **Feche a janela:** os agentes podem continuar trabalhando.
- **Editor, busca e Git** completos, com comentários no código que vão direto para o agente.
- **GitHub:** da issue ao merge.
- **Navegador embutido:** aponte um elemento da página e diga o que mudar.
- Português e inglês, claro e escuro, atalhos ao seu gosto.

## Rodar

```bash
pnpm install
pnpm dev
```

Precisa de Node 24, pnpm e Git. Para os agentes, instale o [Claude Code](https://code.claude.com/docs/en/setup)
de linha de comando; para o GitHub, o [`gh`](https://cli.github.com).

**Para atualizar no Windows:** em Configurações → Sobre, use **Encerrar tudo** antes de trocar os arquivos. Se
você escolheu "Deixar rodando", o processo dos terminais ainda estará usando o programa.

## Entender

| Leia | Para quê |
| --- | --- |
| [Aprender](docs/APRENDER.md) | Um caminho por versão, com exercícios |
| [Plano](docs/PLANO.md) | O que está pronto e o que falta |
| [Decisões](docs/decisoes.md) | O que foi decidido, por quem e por quê |
| [Contribuindo](CONTRIBUINDO.md) | Como mandar uma mudança |

**Ainda não:** atualização automática, instalador assinado e celular. É uma versão inicial: use em projetos
com Git, com commits em dia.

[MIT](LICENSE). Sem ligação com o Orca. Veja [NOTICE](NOTICE).
