# Rascunhos em inglês (não publicados)

## 1. Comentário na issue #49828

> **Em português:** conto que a conversa comum ficou de fora dos PRs atuais, mostro que uma prova pequena funciona usando a troca que
> eles já têm, e pergunto como preferem receber.

I'd like to help with the cross-provider part for **ordinary chats**. #75866 and #75867 cover bot chats and workers; as I read them, a
chat with no bot has no fallback candidates, so it still waits for the reset.

I tried a small proof on 1.4.214. On a confirmed usage limit, the existing sweep sends the usual continue with `targetSelection` set to
the next agent in an ordered list, so the in-chat agent switch does the rest. With stub agents (Claude hits a limit that resets in
45 s, then Pi):

- the chat moved about 6 s after the limit, with the prior conversation carried over;
- after the reset, Claude was not continued, so only one agent worked in the folder;
- with no list configured, today's behavior was unchanged.

Not tested yet: live provider limits, Windows, SSH hosts, a restart in the middle of a move.

Before I write a PR: would you want this for ordinary chats? If so, should it reuse the shared list from #75866 (and wait for it), or
stand alone with an empty, opt-in list?

_This was investigated with an AI coding agent._

## 2. PR, só depois de resposta (esqueleto do modelo deles)

**Title:** feat(native-chat): move an ordinary chat to the next agent on a usage limit

- **ELI5:** If the agent in a chat runs out of usage, the chat can carry on with the next agent you chose, instead of waiting for hours.
- **Problem:** An ordinary chat stops at a usage limit until the reset, even when another signed-in agent could go on. Moving it takes
  a manual switch.
- **What Changed:** An opt-in ordered list. On a confirmed limit, the sweep sends the continue with a target agent through the
  existing in-chat switch. An empty list keeps today's behavior.
- **Why:** Reuses the switch, its context handoff and its guard against continuing a cut that predates a switch.
- **Linked Issue:** Refs #49828
- **Visual Proof:** before and after, com dados de exemplo.
- **Testing:** preencher só com o que foi testado, por sistema.
- **Performance:** None, because it only runs for a chat already stopped at a usage limit.
- **Risk:** Medium. The conversation goes to another provider the person listed; a wrong move could leave the chat on an agent they did
  not expect. A plain revert restores waiting.
- **AI Disclosure:** dizer qual agente e modelo foram usados.

## 3. PR pequeno do aviso, se o defeito existir na versão atual

**Title:** fix(native-chat): name the agent that hit the usage limit after a chat switches agents
