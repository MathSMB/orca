# Relatório das duas horas autônomas

**Período:** 24/12/2026, 23:28, a 25/12/2026, 01:28 (UTC) · **Pedido:** [aqui](prompts/2026-12-24-duas-horas.md)

![O app no tema escuro](design/app-escuro.png)

## Em uma frase
O Peixe-espada saiu de uma janela vazia para uma IDE que roda agentes de verdade: as versões V1 a V11 do
[plano](PLANO.md) foram construídas, com as lacunas listadas abaixo.

## O que dá para fazer hoje
1. Abrir uma pasta ou clonar um projeto.
2. Criar tarefas, cada uma com sua cópia e sua branch, já com o pedido para o agente.
3. Conversar com o Claude no terminal ou em chat, e trocar de um para o outro na mesma conversa.
4. Ver, sem abrir cada tarefa, quem está trabalhando, quem terminou e quem precisa de você.
5. Editar, buscar, revisar tudo numa página, comentar linhas e mandar os comentários ao agente.
6. Commitar, com mensagem escrita pela IA se quiser; abrir PR, ver a CI, mandar a falha para o agente e
   fazer o merge.
7. Abrir seu site dentro do app, apontar um elemento e dizer o que mudar.
8. Fechar a janela e deixar os agentes trabalhando.

## Como foi conferido

| O quê | Resultado |
| --- | --- |
| Testes automáticos | 31, todos passando |
| Fluxos no app aberto de verdade, no Linux | 18, todos passando |
| Os mesmos fluxos no Windows da CI | 17 passando; o do GitHub não roda lá, por causa do simulador |
| App empacotado, no Windows da CI | Abre, roda terminal, busca e editor; o instalador é gerado |
| Mac | **Não testado:** a máquina da CI não ficou disponível |
| Claude Code real | Avisos de estado, chat com permissão e mensagem de commit funcionaram |
| Dez agentes falando ao fundo | Digitar leva 7 ms, igual a sem carga |
| Projeto com 50 mil arquivos | Busca em 1,4 s; ir para arquivo em 0,4 s |
| Acessibilidade | Nenhum problema apontado nas telas principais, nos dois temas |
| Conexões por conta própria | Nenhuma ao abrir, medido no registro de rede |
| Clonar | Funcionou com um repositório real do GitHub |
| Falhas conhecidas em dependências | Nenhuma no que vai para o usuário; três pacotes da ferramenta que monta o instalador têm |

## Defeitos que os testes acharam e foram corrigidos
- Mudar uma configuração apagava as outras, em silêncio.
- Fechar logo após abrir um agente perdia a aba, e ele ficaria vivo sem aparecer.
- Colar várias linhas no PowerShell executava uma por uma.
- No Windows, o app sempre achava que havia algo rodando.
- O corretor ortográfico baixava dicionários do Google ao abrir.
- Acentos quebravam no shell quando o sistema não informava o idioma.
- O app oferecia abrir `localhost:4`, `localhost:43`… enquanto o endereço era digitado no PowerShell.
- Clicar num arquivo tirava o foco da lista, e F2 deixava de renomear.
- Terminais escondidos faziam a memória subir sem parar.

## O que não foi feito ou não foi provado
- **Claude interativo do começo ao fim:** aqui ele para no login do primeiro uso. O chat e os avisos foram
  provados à parte.
- **Criar PR e fazer merge:** testados com um GitHub simulado. Só a leitura usou o GitHub real.
- As **notificações do sistema** não foram vistas aparecendo, só o caminho até elas.
- **Codex, Gemini, OpenCode, Cursor e Copilot:** abrem pela mesma via, mas nenhum foi testado.
- **Atualização automática, instalador assinado, uso por oito horas seguidas:** não feitos.
- O quality gate da Forja continua para depois, como combinado.

## Decisões que tomei por você
Estão em [decisoes.md](decisoes.md) como "Aguarda Matheus". As duas maiores viraram ADR:
[terminais em processo próprio](adr/ADR-0004-processo-dos-terminais.md) e
[agentes sem adivinhar](adr/ADR-0005-agentes-sem-adivinhar.md).

## Processo da Forja
| Passo | Onde |
| --- | --- |
| Pedido guardado | [prompts](prompts/2026-12-24-duas-horas.md) |
| RFC antes do código, com revisão depois | [RFC-0002](rfc/RFC-0002-v2-a-v8.md) |
| ADRs e registro de decisões | [adr](adr), [decisoes.md](decisoes.md) |
| Commits pequenos, em português | Histórico da branch |
| Um PR por entrega e merge | **Não foi possível:** sem acesso ao repositório `peixe-espada` |

## Por onde começar
Leia [APRENDER.md](APRENDER.md): há um exercício por versão.
