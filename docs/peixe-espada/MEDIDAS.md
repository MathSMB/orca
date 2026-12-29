# Medidas

A abertura do Peixe-espada não pode ficar mais lenta que a do Orca na mesma máquina.

| Data       | Versão                            | Máquina                                                  | Abrir a janela | Tela carregada |
| ---------- | --------------------------------- | -------------------------------------------------------- | -------------- | -------------- |
| 29/12/2026 | Orca 1.4.214, sem mudanças no app | Linux na nuvem, sem placa de vídeo, compilação de testes | 1,60 s         | 2,27 s         |

Mediana de cinco aberturas; a primeira, com o disco frio, levou 8,73 s. Para repetir:
`node tests/tools/benchmarks/startup-time-bench.mjs --iterations 5`, depois de compilar. No Windows ainda não foi medido.

## O que é nosso e o que ainda é dividido com um Orca instalado

| O quê                                                    | Orca                | Peixe-espada                                           |
| -------------------------------------------------------- | ------------------- | ------------------------------------------------------ |
| Dados do app                                             | `orca`              | `peixe-espada`                                         |
| Chaves de API e logins de serviços                       | `~/.orca`           | `~/.peixe-espada`                                      |
| Cópias de trabalho                                       | `~/orca/workspaces` | `~/peixe-espada/workspaces`                            |
| Links `orca://`                                          | Dele                | Não registramos                                        |
| Atualização automática                                   | Dele                | Desligada                                              |
| Ganchos dos agentes, em `~/.orca/agent-hooks`            | Divididos           | Divididos: o aviso vai para o app que abriu o terminal |
| Tema do Claude Code, em `~/.orca/claude-theme-sync.json` | Dividido            | Dividido: há um só arquivo de configuração do Claude   |
| Comando `orca` no terminal                               | Dele                | Ainda com o mesmo nome; não instalar pelo nosso app    |
| Política da empresa (`/etc/orca`)                        | Dividida            | Dividida                                               |
