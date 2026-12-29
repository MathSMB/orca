# Memória da última tarefa: Peixe-espada, entregas 1 e 2

Data/hora: 29/12/2026, 17:00 UTC
Projeto: Peixe-espada, fork do Orca, em https://github.com/MathSMB/orca
Branch: `claude/peixe-espada-base` (principal do projeto). A `main` do fork **nunca** é alterada.

## Contexto resumido

Matheus está fazendo um IDE para trabalhar com agentes de IA, partindo do código do Orca (licença MIT). O diferencial é
trabalhar por mais horas: quando o limite de uma IA acaba, outra continua de onde ela parou, com turno, fila e relatório.
Ele tem Claude e Gemini (pelo Antigravity), usa Windows 11 e quer aprender durante o processo. **Responder em português
simples, sem jargão.** O método é a Forja dele: PRD, RFC, PR pequeno, explicação e exercício. Só ele faz o merge.

## Ler nesta ordem

1. `docs/peixe-espada/rfc/RFC-0001-peixe-espada-sobre-o-orca.md` (aprovada: é o plano)
2. `docs/peixe-espada/decisoes.md` e `docs/peixe-espada/prd/PRD-0001-trabalho-longo.md`
3. `docs/peixe-espada/VISUAL.md`, com as telas em `design/v2/` e o logo em `design/logo/`
4. `docs/peixe-espada/INVENTARIO.md` (nenhuma função do Orca pode sumir)
5. `AGENTS.md`, com as regras do Orca para quem mexe no código

## O que já foi feito

- PRD, RFC-0001, visual, logo Salto e ícone azul-mar: aprovados.
- Entrega 1 escrita: PR https://github.com/MathSMB/orca/pull/1, branch `claude/peixe-1-verificacoes`.
  Localmente, 17 conferências passaram. No GitHub, ainda rodava no momento da pausa.
- PR de prova https://github.com/MathSMB/orca/pull/2, com um erro de tipo de propósito. **Nunca fazer merge.**
- Régua: o Orca abre em 2,27 s nesta máquina (`docs/peixe-espada/MEDIDAS.md`, no PR 1).

## Em andamento no momento da pausa

Entrega 2 (identidade): só o levantamento. **Nenhum código escrito.** O que ele mostrou:

| Assunto             | Achado                                                                                                                                                                                                            |
| ------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Trava de um app só  | É por pasta de dados; separando a pasta, separa sozinha                                                                                                                                                           |
| Pasta de dados      | `src/main/startup/configure-process.ts` e `windows-app-data-path.ts` usam `app.getName()`. **Confirmar** no app empacotado se o nome vem de `name: "orca"` do `package.json`; se vier, trocar por `extraMetadata` |
| Comando de terminal | `src/cli/runtime/profile/metadata.ts` tem a sua própria conta da pasta de dados; precisa bater com a do app                                                                                                       |
| Nome e id           | `src/main/startup/profile-startup/dev-instance-identity.ts` (`BASE_APP_NAME`, `BASE_APP_USER_MODEL_ID`)                                                                                                           |
| Instalador          | `config/electron-builder.config.cjs`: `appId`, `productName`, `protocols`, `win.executableName`, `publish`. Ideia: um arquivo nosso que importa esse e troca os campos                                            |
| Links `orca://`     | `src/main/startup/open-routing/orca-protocol-registration.ts`, `src/shared/remote-runtime/pairing/pairing.ts`, `src/shared/skills/sharing/skill-share-link.ts`, `deep-link-state.ts`                              |
| Chaves de API       | `src/main/credentials/encrypted-api-key-file-store.ts` grava em `~/.orca`, cifrado por app: **separar**, senão um app estraga a chave do outro. Ver também `bot-tool-credentials.ts` e `profile-state-root.ts`    |
| Ganchos dos agentes | `~/.orca/agent-hooks` pode ser compartilhada: o aviso vai para o app que abriu o terminal. Cuidado: desinstalar um remove os do outro                                                                             |
| Porta 6768          | Já tem alternativa em `ws-fallback-port-store.ts`                                                                                                                                                                 |
| Atualização         | `src/main/updater/releases/` aponta para `stablyai/orca`: desligar                                                                                                                                                |
| Telemetria          | Já fica vazia nas nossas compilações                                                                                                                                                                              |

## Próximos passos (em ordem)

1. **Fechar a entrega 1.** Ver as conferências do PR 1. Verde: avisar Matheus para revisar e fazer o merge. Vermelho: achar a
   causa no log, corrigir na mesma branch, sem desligar teste.
2. **Conferir a prova.** O PR 2 tem que ficar vermelho em "tipos, estilo e testes" e em "decisão". Ficou? Marcar o item no
   PR 1, fechar o PR 2 sem merge e apagar a branch dele. Não ficou? O fiscal está com defeito: corrigir antes de seguir.
3. **Entrega 2**, na branch `claude/peixe-2-identidade`, criada depois do merge da 1. Nome, ícone (`design/logo/icone-C.svg`),
   pasta de dados, chaves, links e atualização desligada. Cada linha posta em arquivo do Orca entra em
   `src/peixe/encaixes.json`. Pronta quando abre ao lado do Orca, no Windows, sem misturar dados.
4. **Entregas 3 a 11**, na ordem da RFC. Os textos das issues estão em `docs/peixe-espada/ISSUES.md`. Quando Matheus ligar as
   issues no fork, criar uma por título, conferindo antes se já existe.
5. Depois da entrega 7, com um limite real provado, propor o rodízio ao Orca oficial, só com um novo sim de Matheus.

## Decisões tomadas e pendentes

- Tomadas: todas em `docs/peixe-espada/decisoes.md`.
- Sem robô de merge, de propósito.
- Pendente: Matheus revisar o PR 1.

## Comandos úteis para retomar

```bash
git fetch origin claude/peixe-espada-base claude/peixe-1-verificacoes
git checkout claude/peixe-1-verificacoes && pnpm install --frozen-lockfile
node config/scripts/peixe/conferir-encaixes.mjs
pnpm check:changed --force --base=origin/claude/peixe-espada-base
ORCA_BACKGROUND_LAUNCH=1 pnpm exec electron-vite build --mode e2e   # cerca de 20 s
ORCA_BACKGROUND_LAUNCH=1 SKIP_BUILD=1 npx playwright test tests/e2e/golden-journeys/golden-shell-command.spec.ts \
  --config tests/playwright.config.ts --project electron-headless --workers=1 --trace off   # no Linux, com xvfb-run -a
```

## Riscos e cuidados

- **Uma IA por vez na mesma branch.** Duas ao mesmo tempo se atrapalham.
- Não rodar `tsc` direto, nem a suíte inteira (regra do `AGENTS.md`).
- `docs/**` é ignorado pelo Git, menos `docs/peixe-espada/`.
- Intercalar IAs: cancelar o "continuar sozinho" do Orca antes de passar a vez, senão duas IAs mexem nos mesmos arquivos.
- Commits em português, sem créditos de IA. Nada de senha em arquivo.

## Prompt para retomar

> Leia `memoria-da-ultima-tarefa/ULTIMA.md` na branch `claude/peixe-espada-base` do repositório MathSMB/orca e continue a partir
> dos "Próximos passos". Fale comigo em português simples. Não mexa na `main` e não faça merge: quem faz sou eu.
