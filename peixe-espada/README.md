# Peixe-espada

A IDE que mostra o seu **produto** tomando forma, e não só os agentes trabalhando.

Cada pedido à IA vira uma **camada** do mesmo app. Você vê todas juntas, liga e desliga cada uma,
aponta para algo na tela e fala o que mudar. O pedido vai para a camada responsável.

> **Rumo atual:** uma IDE muito parecida com o Orca; a lista está em [docs/ISSUES.md](docs/ISSUES.md).
> O que segue abaixo é o protótipo das camadas, guardado para depois.

> Primeira versão, experimental. Testada no Linux, com site estático e com Vite + React.

## Experimentar sem gastar IA

Precisa de Node 22+ e Git 2.38+. Não há o que instalar.

```bash
cd peixe-espada
npm run demo      # abra o endereço que aparecer
```

Peça "carrinho", "busca", "promoção" ou "natal". Promoção e natal mexem na mesma linha: é assim que
se vê um conflito.

## Usar no seu projeto

```bash
node peixe-espada/src/cli.mjs ~/meu-projeto --app "npm run dev"
```

| Opção | Para quê |
| --- | --- |
| `--app "npm run dev"` | Como subir o seu app. Sem ela, a pasta é servida como site estático |
| `--agente claude` | `claude` (padrão) ou `codex`. Usa a CLI e a conta que você já tem |
| `--porta 4600` | Porta do painel. A prévia usa a seguinte |

O projeto precisa ser um repositório Git com pelo menos um commit.

## Como funciona

```text
 pedido ──► worktree própria ──► agente trabalha
                                     │  foto a cada segundo, mesmo sem commit
 base + camadas ligadas ──► git merge-tree ──► pasta combinada ──► seu app
```

- **Combinar:** a fusão acontece em objetos do Git. Nem a sua pasta nem a das tarefas é tocada.
- **Conflito:** a camada que não cabe fica de fora, avisando com quem briga. As outras continuam.
- **Apontar e falar:** texto, id, classes e atributos do elemento são comparados com as linhas que
  cada camada escreveu. Na dúvida, ele pergunta.
- **Aceitar:** faz o merge só daquela camada, e se recusa se a sua pasta tiver algo não commitado.
- **Descartar:** guarda uma cópia em `refs/peixe/descartadas/`.

As tarefas ficam em `~/.peixe-espada/`. No seu repositório, ele cria branches `peixe/*` e acrescenta
`node_modules` ao `.git/info/exclude`.

## Segurança

O painel atende só a sua máquina e exige uma senha gerada a cada sessão. O Claude roda com
`acceptEdits`: edita arquivos da tarefa sem perguntar. Uma worktree **não é** um sandbox.

## O que ainda não tem

- Banco de dados por camada: duas camadas com migrações diferentes usam o mesmo banco.
- Dependências por camada: todas usam o `node_modules` da sua pasta.
- Terminal, editor de código, app de desktop, e testes no Mac e no Windows.

## Código

`src/camadas.mjs` junta · `src/dono.mjs` acha a camada do elemento · `src/oficina.mjs` cuida das
tarefas · `src/previa.mjs` mostra o app · `src/servidor.mjs` e `web/` são o painel. `npm test`.
