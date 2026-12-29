# Peixe-espada: ponto de partida

29/12/2026. O Peixe-espada passa a ser um fork do Orca, por decisão de Matheus: refazer função por função repetia
problemas que o Orca já resolveu. A versão refeita do zero continua na branch `claude/intelligent-wozniak-18o7vh`,
para estudo.

- Base: Orca 1.4.214, commit `ef0b7856`, licença MIT. O aviso de copyright em `LICENSE` precisa ficar.
- Branch: `claude/peixe-espada-base`. A `main` do fork não é alterada.
- Conferido: compila e abre no Linux; passaram os fluxos de abrir, editar e salvar um arquivo e de rodar um comando no terminal.
  Não testado: Windows, Mac, instalador.

## Trabalhar por mais horas: o que o Orca já tem

| O que você pediu                 | No Orca                                                   | Onde                                                                       |
| -------------------------------- | --------------------------------------------------------- | -------------------------------------------------------------------------- |
| Continuar quando o limite volta  | Já tem, ligado de fábrica, no chat                        | `src/shared/native-chat/settings/native-chat-usage-limit-auto-continue.ts` |
| Trocar de conta quando uma acaba | Já tem, desligado de fábrica, só entre contas da mesma IA | `src/shared/agent-accounts/automatic-switch-providers.ts`                  |
| Trocar de uma IA para outra      | Só com um botão, "Hand off to agent"                      | `src/renderer/src/components/agent-session-continuation/`                  |
| Várias IAs dividindo o trabalho  | Já tem, com um agente coordenador                         | `skills/orchestration/`                                                    |
| Rodar em horário marcado         | Já tem                                                    | `src/main/automations/`                                                    |
| Manter o computador acordado     | Já tem                                                    | `AgentAwakeSetting.tsx`                                                    |

Não encontrei: passagem automática de uma IA para outra, a volta para a IA preferida e um turno com fila, horário e
relatório. É aí que está a proposta de diferencial, chamada aqui de **Turno**. As telas dele em `design/` são desenho,
não código pronto.

## O que trocar antes de distribuir

1. **Atualização automática:** aponta para as versões do Orca. Sem trocar, o Peixe-espada pode virar Orca de novo.
2. **Nome e identificação (`appId`):** iguais aos do Orca. Os dois brigariam no mesmo computador, inclusive pela pasta de dados.
3. **Marca:** a licença cobre o código, não o nome nem o logo.
4. **Serviços da empresa:** login, avisos e celular usam endereços do Orca. Decidir o que sai.

Telemetria: a chave só entra na compilação oficial deles; na nossa ela fica vazia.

## Direção visual

Cinco direções em `design/direcoes.html`, com contraste AA conferido pela skill `design` da Forja. Falta Matheus escolher.
