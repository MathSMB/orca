# Issues prontas para subir

As issues estão desligadas no fork. Matheus liga em **Settings → General → Features → Issues**. Depois, cada título abaixo
vira uma issue, com o texto dele. Todas citam a [RFC-0001](rfc/RFC-0001-peixe-espada-sobre-o-orca.md) e esperam a anterior,
salvo quando diz o contrário.

## Entrega 1: conferências próprias

PR 1 aberto. Falta conferir no GitHub e provar com o PR 2.

- [ ] As conferências do PR 1 passam no Linux e no Windows
- [ ] O PR 2, com erro de propósito, é barrado e fechado sem merge

## Entrega 2: nome, ícone e pasta próprios

O Peixe-espada precisa conviver com um Orca instalado. O levantamento está em `memoria-da-ultima-tarefa/ULTIMA.md`.

- [ ] Nome Peixe-espada e ícone azul-mar no app, no instalador e na barra do Windows
- [ ] Pasta de dados e pasta das chaves de API só nossas; o comando de terminal acha a mesma pasta
- [ ] Links `peixe-espada://`; o `orca://` continua com o Orca
- [ ] Atualização automática desligada
- [ ] "Orca" trocado por "Peixe-espada" ao carregar os textos, sem perder o crédito e a licença
- [ ] Os dois apps abertos juntos no Windows, sem misturar dados

## Entrega 3: servidores do Orca desligados

- [ ] Uma chave única desliga login, relay, notificação no celular, conectores, links públicos, comentários e novidades
- [ ] Os botões aparecem apagados, com "Depende dos servidores do Orca"
- [ ] A lista de extensões perigosas continua sendo baixada
- [ ] Um teste abre o app e falha se ele procurar um endereço desligado
- [ ] O celular na mesma rede continua funcionando

## Entrega 4: modo Agentes

Telas em `design/v2/`. Reorganiza as peças do Orca; não refaz nenhuma.

- [ ] Botão Agentes / Editor sempre no topo, e o modo salvo por projeto
- [ ] Tarefas à esquerda, conversa no centro, ferramentas à direita
- [ ] Uma tarefa inteira feita nele, do pedido ao commit
- [ ] Opção de voltar à arrumação do Orca

## Entrega 5: modo Editor e Todas as ferramentas

- [ ] Arquivos, código, terminal embaixo e chat ao lado
- [ ] Menu Todas as ferramentas, com busca e ferramentas fixadas
- [ ] Todos os itens de `INVENTARIO.md` abertos no app novo e marcados

## Entrega 6: prova do rodízio, sem tela

Pode começar depois da entrega 3, em paralelo com o visual.

- [ ] Limite simulado: o Claude passa a tarefa para o Antigravity com o resumo
- [ ] O "continuar sozinho" do Orca é cancelado antes da troca
- [ ] Teste: nunca duas IAs na mesma pasta, inclusive fechando o app no meio
- [ ] Descobrir se dá para limitar as permissões do Antigravity como as do Claude
- [ ] O motor não usa nome, visual nem banco com a nossa marca, para servir ao Orca depois

## Entrega 7: intercalar na conversa

- [ ] Escolha: eu clico (de fábrica), esperar ou intercalar, com a ordem das IAs
- [ ] A troca aparece na conversa, que continua parecendo uma só
- [ ] A IA preferida volta quando a tarefa atual termina
- [ ] Matheus prova com um limite real, sem clicar

## Entrega 8: papéis

- [ ] Escolher quem programa e quem revisa
- [ ] O Gemini revisa sozinho o que o Claude fez; quem escreveu não revisa

## Entrega 9: turno, com fila, horário e parada

- [ ] Três tarefas em sequência, com o app fechado e reaberto no meio
- [ ] Dúvida ou permissão estaciona só aquela tarefa
- [ ] Na hora final, não abre tarefa nova e salva a atual
- [ ] Nunca junta na `main`, publica ou apaga sozinho

## Entrega 10: turno, com tela e relatório

- [ ] Linha do tempo, fila e configuração como em `design/v2/5-turno.html`
- [ ] Só pelo relatório, dá para saber o que ficou pronto, o que parou e por quê

## Entrega 11: Codex e as IAs chinesas

- [ ] Codex, depois Kimi, Qwen, GLM e DeepSeek: cada uma recebe e passa a vez
- [ ] Reconhecer o aviso de limite de cada uma, que hoje falta nas chinesas

## Lembrete: intercalar no terminal também

Pedido de Matheus. Depois da entrega 7.

- [ ] O rodízio vale para o app todo, inclusive o terminal

## Propor o rodízio ao Orca oficial

Pedido de Matheus. Depois da entrega 7, com limite real provado.

- [ ] Novo sim de Matheus antes de abrir o PR no `stablyai/orca`
