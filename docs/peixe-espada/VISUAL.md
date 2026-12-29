# Visual, segunda proposta

29/12/2026 · **Status:** aprovada por Matheus ("visual aprovado"). As cinco direções anteriores foram recusadas: "Você só tá trocando as cores."
O pedido: olhar VS Code, Cursor, Trae e outros, não reinventar a roda e **não tirar nenhuma função**.

## O que o mercado já resolveu

| Padrão                                                        | Quem usa                | Aqui                           |
| ------------------------------------------------------------- | ----------------------- | ------------------------------ |
| Uma área para agentes, separada do editor                     | Cursor, VS Code, Trae   | Botão Agentes / Editor no topo |
| Tarefas à esquerda, conversa no centro, ferramentas à direita | Trae, VS Code           | Modo Agentes                   |
| Mudanças ao lado da conversa                                  | VS Code, Claude Desktop | Painel da direita              |
| Ferramentas fechadas até alguém pedir                         | Claude Desktop          | Abas do painel e botão +       |

O que usuários do Cursor reclamaram no fórum, e a regra que tiramos:

| Reclamação                                     | Regra                                  |
| ---------------------------------------------- | -------------------------------------- |
| O app abre no modo de agentes contra a vontade | Ele abre no modo em que você parou     |
| O botão de trocar de modo ficou escondido      | Fica sempre no topo                    |
| O painel do editor some a cada conversa nova   | Cada projeto lembra os painéis abertos |
| Os painéis mudaram de lado numa atualização    | Os lados só mudam se você mudar        |

Fontes: resultados de busca de 29/12/2026. As páginas oficiais não abriram nesta rede, então detalhes finos do visual delas não foram conferidos.

## Onde cada função do Orca fica

| Função                                                                                                                  | Lugar novo                                                           |
| ----------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------- |
| Projetos, workspaces, bots                                                                                              | Menu da esquerda                                                     |
| Issues e PRs, automações                                                                                                | Menu da esquerda, fixáveis                                           |
| Arquivos, busca, mudanças, navegador, terminal, PR, portas, emulador                                                    | Painel da direita no modo Agentes; em volta do código no modo Editor |
| Artefatos, habilidades, extensões, celular, quadro, notas, conversas antigas, servidores, espaço em disco, orquestração | Todas as ferramentas (e Ctrl K)                                      |
| Limites de uso, memória, portas, branch                                                                                 | Barra de baixo                                                       |
| Configurações                                                                                                           | Embaixo, à esquerda, com as mesmas seções                            |
| Turnos                                                                                                                  | Novo                                                                 |

Função que não estiver nesta tabela continua onde está hoje. Antes do código, a RFC traz a lista completa, conferida uma a uma.

Telas em `design/v2/`. São desenhos.
