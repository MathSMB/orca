# RFC-0001 · V1: janela com terminal

**Status:** Aprovada · **Autor:** Matheus · **Data:** 24/12/2026
**Prazo previsto:** 10 dias
**Links:** [PRD-0001](../prd/PRD-0001-v1-terminal.md) · [ADR-0001](../adr/ADR-0001-electron.md) ·
[ADR-0002](../adr/ADR-0002-terminal.md) · [ADR-0003](../adr/ADR-0003-licenca-mit.md)

## Contexto e problema
O primeiro terminal do Orca tinha [927 linhas](https://github.com/MathSMB/orca/tree/2b8a543e/src).
Vamos fazer o equivalente, com três diferenças, porque aquele código:

1. **não abria no Windows:** chamava `/bin/zsh` direto. O nosso primeiro usuário usa Windows;
2. **confiava demais na tela:** o isolamento estava desligado (`sandbox: false`) e qualquer endereço
   clicado era entregue ao sistema;
3. **não segurava a saída:** um programa falando sem parar podia afogar a janela.

## Objetivos e não objetivos
**Objetivos:** cumprir U1 a U8 do PRD no Windows e deixar compilando no Linux e no Mac.
**Não objetivos:** a lista "Fora de escopo" do PRD. Nada de preparar o código para abas "por via das
dúvidas": a V2 e a V3 mudam o que for preciso.

## Proposta

### As partes

```mermaid
flowchart LR
  T["Tela<br/>React + xterm.js"] <-->|só o que o contrato permite| P["Ponte<br/>preload"]
  P <--> S["Sistema<br/>processo principal"]
  S <--> N["node-pty"]
  N <--> C["PowerShell, Claude Code"]
```

A **tela** desenha, e não alcança arquivos nem programas. O **sistema** faz o trabalho. A **ponte** é
a única porta entre os dois.

```text
src/
  comum/      contrato.ts        mensagens e formatos (Zod), usados pelos dois lados
              textos/            pt-BR.json, en.json
  sistema/    index.ts           janela e ciclo de vida
              terminal.ts        cria, escreve, redimensiona, encerra
              shell.ts           descobre qual shell abrir em cada sistema
              links.ts           decide o que pode abrir fora
  ponte/      index.ts           expõe o contrato à tela
  tela/       App.tsx            moldura
              Terminal.tsx       xterm.js
              teclas.ts          copiar, colar, interromper, apagar palavra
              componentes/       shadcn/ui
```

### O contrato

| Mensagem | Sentido | Conteúdo |
| --- | --- | --- |
| `terminal:abrir` | tela → sistema | colunas e linhas |
| `terminal:escrever` | tela → sistema | texto digitado ou colado |
| `terminal:tamanho` | tela → sistema | colunas e linhas |
| `terminal:recebi` | tela → sistema | quantos caracteres já desenhou |
| `terminal:dados` | sistema → tela | saída do programa |
| `terminal:fim` | sistema → tela | código de saída |
| `link:abrir` | tela → sistema | endereço |

O sistema confere o formato de cada mensagem e se ela veio da nossa janela. O que não passa é
recusado.

### Qual shell abrir

| Sistema | Ordem |
| --- | --- |
| Windows | PowerShell 7, se instalado → Windows PowerShell, pelo caminho completo |
| Mac | o shell do usuário → `zsh` |
| Linux | o shell do usuário → `bash` |

No Windows, usamos o **caminho real do executável**. O atalho da loja da Microsoft se parece com o
programa, mas falha ao abrir (Orca #5161). PowerShell 7 pode estar fora do PATH (#40324).

### Segurar a saída
O sistema conta quantos caracteres mandou, e a tela avisa quantos desenhou. Se a diferença passar de
um limite, o sistema pausa o programa e retoma quando a tela alcançar. É como um garçom que só traz
mais pratos quando há espaço na mesa.

### Teclas no Windows e no Linux

| Tecla | Com seleção | Sem seleção |
| --- | --- | --- |
| `Ctrl+C` | copia e desfaz a seleção | interrompe o comando |
| `Ctrl+V` | cola | cola |
| `Ctrl+Backspace` | apaga a palavra | apaga a palavra |

Texto colado vai marcado como colagem, para o programa não executar linha por linha. No Mac, copiar e
colar usam `Cmd`, e `Ctrl+C` sempre interrompe.

### Fechar a janela
Se só o shell estiver aberto, fecha. Se houver outro programa, pergunta. **Se não der para saber,
pergunta também.** Ao confirmar, encerra o programa e os filhos dele.

## Design
Segue o [guia de estilo do Orca](https://github.com/MathSMB/orca/blob/main/docs/STYLEGUIDE.md): cinza neutro, cor só para estado, fonte Geist,
ícones Lucide.

```text
┌──────────────────────────────────────────────┐
│ Peixe-espada                        _  □  ×  │
├──────────────────────────────────────────────┤
│ PS C:\Users\voce> claude                     │
│                                              │
├──────────────────────────────────────────────┤
│ PowerShell 7                     PT   tema   │
└──────────────────────────────────────────────┘
```

## Alternativas consideradas

| Alternativa | A favor | Contra | Resultado |
| --- | --- | --- | --- |
| Copiar o Orca atual e ir tirando partes | Tudo pronto | Milhões de linhas; não se aprende a construir | Não |
| Partir do código de 16/03 | Funciona e é pequeno | Não abre no Windows, usa um terminal que eles trocaram | Só para estudo |
| Terminal em processo separado já na V1 | Sobrevive ao fechar | É a parte mais difícil do Orca | Fica para a V7 |
| **Escrever do zero, com o mesmo desenho** | Ensina e nasce certo no Windows | Mais trabalho | **Sim** |

## Análise de impacto

| | Direto | Indireto |
| --- | --- | --- |
| **Técnico** | Cria o app, o contrato entre tela e sistema e a CI | O contrato vira a base de todas as versões; o node-pty amarra as versões do Electron |
| **Não técnico** | O autor passa a ter um app para usar todo dia | Projeto público atrai curiosos e issues; o nome próprio evita confusão com o Orca |

## Segurança e dados
- Isolamento da tela ligado, sem acesso a Node; política de conteúdo só com arquivos do app.
- Links: só `http`, `https` e `mailto`. Um programa malicioso pode imprimir qualquer endereço.
- A janela não navega para outro lugar nem abre outras janelas.
- Nada é coletado nem enviado. A V1 guarda só idioma, tema e tamanho da janela.
- O que roda no terminal tem as mesmas permissões do usuário, como em qualquer terminal.

## Desempenho
Metas do PRD. Desenho do terminal pela placa de vídeo, com volta automática ao modo comum se falhar.

## Observabilidade
Um arquivo de registro local, sem o conteúdo do terminal, com um item de menu para abri-lo.

## Testes

| O quê | Como |
| --- | --- |
| Escolha do shell, links permitidos, contrato, regra de pausa | Testes automáticos |
| Abrir, digitar, redimensionar, colar e fechar | O app de verdade, aberto pela CI **também no Windows** |
| Claude Code, `vim`, sensação de uso | À mão, pelo autor, no Windows |

## CI e entrega
A cada PR: tipos, estilo, testes e app aberto em Windows, Linux e Mac. A CI guarda uma foto da janela
e uma **versão do Windows em zip**, para testar sem montar ambiente. Ela não será assinada, então o
Windows vai mostrar um aviso ao abrir. O quality gate da Forja entra na V2.

## Plano de entrega
Cada linha é uma issue e um PR, com a explicação do que foi feito e um exercício curto.

| Ordem | Issue | Pronta quando | Exercício |
| --- | --- | --- | --- |
| 1 | App que abre uma janela + CI nos três sistemas | A CI mostra a foto da janela no Windows | Mudar o tamanho inicial |
| 2 | Contrato entre tela e sistema | Mensagem fora do formato é recusada | Criar a mensagem "qual versão?" |
| 3 | Terminal que responde | `dir` funciona no Windows e `ls` no Linux | Trocar o shell padrão |
| 4 | Tamanho certo | O `vim` se ajusta ao redimensionar | Ver as colunas mudarem |
| 5 | Muito texto sem travar | 100 mil linhas com a janela respondendo | Mudar o limite e medir |
| 6 | Copiar, colar, interromper e apagar palavra | U4 e U5 passam na CI do Windows | Adicionar um atalho |
| 7 | Links | Só endereços permitidos abrem | Tentar abrir `file://` |
| 8 | Visual, temas e idiomas | Tudo em português e inglês, claro e escuro | Mudar uma cor |
| 9 | Fechar com cuidado | Avisa se houver programa rodando | Simular um programa preso |

## Riscos

| Risco | O que fazemos |
| --- | --- |
| Falha que só aparece no Windows | CI abre o app lá desde a primeira issue |
| O Windows processa mal alguma tecla ou cor | O node-pty traz uma versão mais nova do componente do Windows; testamos se a do sistema falhar |
| Saber o que está rodando no Windows é impreciso | Na dúvida, pergunta |

## Perguntas em aberto
Nenhuma. Respondidas em 24/12/2026: o autor usa Windows 11 e o app Claude Desktop. Para rodar o
Claude dentro do nosso terminal, é preciso instalar também o Claude Code de linha de comando.

## Histórico
- 24/12/2026: primeira versão.
- 24/12/2026: aprovada por Matheus.
