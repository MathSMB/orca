# Memória da última tarefa: Peixe-espada, entregas 1 e 2

Data/hora: 29/12/2026, 18:05 UTC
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
- **Entrega 1:** PR https://github.com/MathSMB/orca/pull/1, verde no Linux e no Windows. Espera a revisão e o merge de Matheus.
- **Prova do fiscal:** PR 2, barrado como devia e fechado sem merge. Na primeira tentativa o erro passou, porque `src/peixe` não
  estava nos projetos de tipos; foi corrigido no PR 1.
- **Entrega 2, primeira parte (app):** PR 3, branch `claude/peixe-2-identidade`, em cima do PR 1. Nome, ícone, pastas próprias e
  atualização desligada. O que é nosso e o que ainda é dividido com o Orca está em `docs/peixe-espada/MEDIDAS.md`, no PR 3.

## Próximos passos (em ordem)

1. **PR 1:** Matheus faz o merge. Depois, mudar a base do PR 3 para `claude/peixe-espada-base`.
2. **PR 3:** deixar as conferências verdes no GitHub e medir a abertura de novo (régua: 2,27 s).
3. **Entrega 2, segunda parte (instalador do Windows)**, branch `claude/peixe-2b-instalador`. Cuidado: em
   `config/nsis/orca-installer-hooks.nsh`, o instalador do Orca roda `taskkill /IM "orca-terminal-daemon.exe"` e apaga
   `%LOCALAPPDATA%\Orca\daemon-host`. Do jeito que está, instalar o nosso derruba os terminais do Orca. Trocar também `appId`,
   `productName`, `executableName`, `protocols`, `publish` e o `name` do pacote (`extraMetadata`), que define a pasta de dados.
   Pronta quando os dois abrem juntos no Windows sem misturar dados.
4. **Entregas 3 a 11**, na ordem da RFC. Textos das issues em `docs/peixe-espada/ISSUES.md`. Quando Matheus ligar as issues no fork,
   criar uma por título, conferindo antes se já existe.
5. Depois da entrega 7, com um limite real provado, propor o rodízio ao Orca oficial, só com um novo sim de Matheus.

## Decisões tomadas e pendentes

- Tomadas: todas em `docs/peixe-espada/decisoes.md`.
- Sem robô de merge, de propósito.
- Pendente: Matheus revisar os PRs 1 e 3, nessa ordem.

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
