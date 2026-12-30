# Rascunhos em inglês (não publicados)

## 1. Issue nova: só a conversa comum

> **Em português:** peço que uma conversa comum também possa seguir para a próxima IA quando o limite acaba. Conto que os PRs atuais cobrem só
> bots e workers, mostro a prova e pergunto se devemos aproveitar o motor do #75866 ou fazer separado.

**Title:** [Feature]: Let an ordinary chat continue on another agent when it hits a usage limit

**Problem or use case**

When an ordinary chat (no bot, no worker) hits its usage limit, it waits for the reset, often for hours, even when another signed-in agent
could go on. The chat can already switch agents in place, but someone has to be there to do it.

#49828 asks for this among other things. #75866 and #75867 cover bot chats and workers; as I read #75866, a chat with no bot gets no fallback
candidates.

**Proposed solution**

An opt-in, ordered list of agents for ordinary chats, empty by default. On a confirmed usage limit, the chat continues on the next agent in
the list through the existing in-chat switch. It only moves forward through the list, never widens permissions, and waits for the reset as
it does today once the list runs out.

**What I tried**

A small proof on `main` at 51b13d5f5 with stub agents on Linux (Claude hits a limit that resets in 45 s, then Pi): the chat moved about 6 s after the limit with
its conversation carried over, and Claude was not continued after the reset. Not tested: live limits, Windows, SSH hosts, a restart in the
middle of a move.

**Question for maintainers**

I'd like to send a PR. Should ordinary chats reuse the engine and shared list from #75866 (its `candidates()` seam looks like a natural
place), or would you rather have a separate, smaller change?

_This was investigated with an AI coding agent._

## 2. PR, só depois de resposta (esqueleto do modelo deles)

**Title:** feat(native-chat): continue an ordinary chat on the next agent after a usage limit

- **Linked Issue:** `Fixes #<a issue nova>`. `Refs` não conta para quem é de fora.
- **ELI5:** If the agent in a chat runs out of usage, the chat can carry on with the next agent you chose, instead of waiting for hours.
- **Problem:** An ordinary chat stops at a usage limit until the reset, even when another signed-in agent could go on.
- **What Changed:** preencher conforme o caminho escolhido, A ou B.
- **Why:** Reuses the in-chat switch, its context handoff and its guard against continuing a cut that predates a switch.
- **Visual Proof:** antes e depois, com dados de exemplo.
- **Testing:** só o que foi testado de verdade, por sistema.
- **Performance:** None, because it only runs for a chat already stopped at a usage limit.
- **Risk:** Medium. The conversation goes to another provider the person listed. A plain revert restores waiting.
- **AI Disclosure:** dizer qual agente e modelo foram usados.
