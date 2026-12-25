import type { Config } from '../../comum/contrato'
import { abaVisivel, ativarAba, grupoComFoco } from '../../comum/layout'
import { abaComFoco, app } from '../estado'
import { chave, salvar } from './documentos'

export interface Comando {
  id: string
  /** Chave do texto que aparece na paleta. */
  nome: string
  /** `Mod` é Cmd no Mac e Ctrl nos outros. A segunda opção vale fora do Mac. */
  atalho?: string | [mac: string, outros: string]
  fazer: () => void
}

function andarNasAbas(passo: number): void {
  app().mudarLayout((l) => {
    const grupo = grupoComFoco(l)
    const atual = abaVisivel(grupo)
    const seguinte = atual && grupo.abas.at((grupo.abas.indexOf(atual) + passo) % grupo.abas.length)
    return seguinte ? ativarAba(l, seguinte.id) : l
  })
}

/** Na mesma ordem em que aparecem na barra. */
export function tarefasEmOrdem() {
  const { projetos, tarefas } = app()
  return projetos.flatMap((p) => {
    const dele = tarefas.filter((x) => x.projetoId === p.id)
    return [...dele.filter((x) => x.fixada), ...dele.filter((x) => !x.fixada)]
  })
}

function andarNasTarefas(passo: number): void {
  const lista = tarefasEmOrdem()
  const atual = lista.findIndex((x) => x.id === app().ativa)
  const seguinte = lista.at((atual + passo) % lista.length)
  if (seguinte) {
    app().ativar(seguinte.id)
  }
}

const mudarFonte = (passo: number) => () => {
  const fonteTerminal = Math.min(32, Math.max(8, app().config.fonteTerminal + passo))
  void app().mudarConfig({ fonteTerminal })
}

const mostrarNaDireita = (direitaAba: Config['direitaAba']) => () =>
  void app().mudarConfig({ direitaAberta: true, direitaAba })

export const comandos: Comando[] = [
  {
    id: 'ir-para-arquivo',
    nome: 'paleta.arquivos',
    atalho: 'Mod+P',
    fazer: () => app().abrirDialogo({ tipo: 'paleta', modo: 'arquivos' })
  },
  {
    id: 'paleta',
    nome: 'paleta.tudo',
    atalho: 'Mod+K',
    fazer: () => app().abrirDialogo({ tipo: 'paleta', modo: 'tudo' })
  },
  {
    id: 'configuracoes',
    nome: 'config',
    atalho: 'Mod+,',
    fazer: () => app().abrirDialogo({ tipo: 'configuracoes' })
  },
  {
    id: 'salvar',
    nome: 'arquivo.salvar',
    atalho: 'Mod+S',
    fazer: () => {
      const aba = abaComFoco()
      if (aba && (aba.tipo === 'arquivo' || aba.tipo === 'mudanca')) {
        void salvar(chave(app().ativa!, aba.caminho))
      }
    }
  },
  { id: 'arquivos', nome: 'arquivos', atalho: 'Mod+Shift+E', fazer: mostrarNaDireita('arquivos') },
  { id: 'busca', nome: 'busca', atalho: 'Mod+Shift+F', fazer: mostrarNaDireita('busca') },
  { id: 'git', nome: 'git', atalho: 'Mod+Shift+G', fazer: mostrarNaDireita('git') },
  {
    id: 'revisao',
    nome: 'revisao.abrir',
    atalho: 'Mod+Shift+R',
    fazer: () => app().abrirRevisao()
  },
  { id: 'github', nome: 'github', atalho: 'Mod+Shift+H', fazer: mostrarNaDireita('github') },
  {
    id: 'barra-direita',
    nome: 'barra.direita',
    atalho: ['Mod+L', 'Ctrl+Shift+L'],
    fazer: () => void app().mudarConfig({ direitaAberta: !app().config.direitaAberta })
  },
  {
    id: 'nova-tarefa',
    nome: 'tarefa.nova',
    atalho: 'Mod+N',
    fazer: () => {
      const { ativa, tarefas, abrirDialogo } = app()
      const projetoId = tarefas.find((x) => x.id === ativa)?.projetoId
      abrirDialogo({ tipo: 'nova-tarefa', ...(projetoId ? { projetoId } : {}) })
    }
  },
  // Fora do Mac, Ctrl+T e Ctrl+W já têm uso dentro do terminal.
  {
    id: 'novo-terminal',
    nome: 'aba.novoTerminal',
    atalho: ['Mod+T', 'Ctrl+Shift+T'],
    fazer: () => app().abrirTerminal()
  },
  {
    id: 'buscar-no-terminal',
    nome: 'terminal.buscar',
    atalho: ['Mod+F', 'Ctrl+Alt+F'],
    fazer: () => {
      const aba = abaComFoco()
      if (aba?.tipo === 'terminal') {
        window.dispatchEvent(new CustomEvent('peixe-buscar', { detail: aba.id }))
      }
    }
  },
  {
    id: 'novo-chat',
    nome: 'chat.novo',
    atalho: ['Mod+I', 'Ctrl+Shift+I'],
    fazer: () => app().abrirChat()
  },
  {
    id: 'navegador',
    nome: 'navegador',
    atalho: ['Mod+Shift+B', 'Ctrl+Shift+B'],
    fazer: () => app().abrirNavegador()
  },
  {
    id: 'fechar-aba',
    nome: 'aba.fechar',
    atalho: ['Mod+W', 'Ctrl+Shift+W'],
    fazer: () => {
      const aba = abaComFoco()
      if (aba) {
        app().fecharAba(aba.id)
      }
    }
  },
  {
    id: 'reabrir-aba',
    nome: 'aba.reabrir',
    atalho: ['Mod+Shift+T', 'Ctrl+Alt+T'],
    fazer: () => app().reabrirAba()
  },
  {
    id: 'dividir-lado',
    nome: 'aba.dividirLado',
    atalho: ['Mod+D', 'Ctrl+Shift+D'],
    fazer: () => app().abrirTerminal({ borda: 'direita' })
  },
  {
    id: 'dividir-baixo',
    nome: 'aba.dividirBaixo',
    atalho: ['Mod+Shift+D', 'Ctrl+Alt+D'],
    fazer: () => app().abrirTerminal({ borda: 'baixo' })
  },
  { id: 'aba-seguinte', nome: 'aba.seguinte', atalho: 'Ctrl+Tab', fazer: () => andarNasAbas(1) },
  {
    id: 'aba-anterior',
    nome: 'aba.anterior',
    atalho: 'Ctrl+Shift+Tab',
    fazer: () => andarNasAbas(-1)
  },
  {
    id: 'tarefa-seguinte',
    nome: 'tarefa.seguinte',
    atalho: 'Mod+Shift+ArrowDown',
    fazer: () => andarNasTarefas(1)
  },
  {
    id: 'tarefa-anterior',
    nome: 'tarefa.anterior',
    atalho: 'Mod+Shift+ArrowUp',
    fazer: () => andarNasTarefas(-1)
  },
  {
    id: 'barra-esquerda',
    nome: 'barra.esquerda',
    atalho: 'Mod+B',
    fazer: () => void app().mudarConfig({ esquerdaAberta: !app().config.esquerdaAberta })
  },
  { id: 'fonte-maior', nome: 'fonte.maior', atalho: 'Mod+=', fazer: mudarFonte(1) },
  { id: 'fonte-menor', nome: 'fonte.menor', atalho: 'Mod+-', fazer: mudarFonte(-1) }
]

/** O atalho em vigor, já com `Mod` trocado: "Ctrl+Shift+T". */
export function atalhoDe(id: string): string {
  const { plataforma, config } = app()
  const personalizado = config.atalhos[id]
  if (personalizado !== undefined) {
    return personalizado
  }
  const mac = plataforma === 'darwin'
  const padrao = comandos.find((c) => c.id === id)?.atalho
  const escolhido = Array.isArray(padrao) ? padrao[mac ? 0 : 1] : padrao
  return (escolhido ?? '').replace('Mod', mac ? 'Meta' : 'Ctrl')
}

export function mostrarAtalho(atalho: string): string {
  const setas = atalho.replace('ArrowDown', '↓').replace('ArrowUp', '↑')
  return app().plataforma === 'darwin'
    ? setas
        .replace('Meta', '⌘')
        .replace('Shift', '⇧')
        .replace('Alt', '⌥')
        .replace('Ctrl', '⌃')
        .replaceAll('+', '')
    : setas
}

export function teclaDoEvento(e: KeyboardEvent): string {
  const partes = [
    e.ctrlKey && 'Ctrl',
    e.metaKey && 'Meta',
    e.altKey && 'Alt',
    e.shiftKey && 'Shift'
  ]
  // Com Shift ou Alt, `key` muda (`+`, `†`); o código físico não.
  const fisica = /^(?:Key|Digit)(\w)$/.exec(e.code)?.[1]
  const tecla = fisica ?? { Equal: '=', Minus: '-', Comma: ',' }[e.code] ?? e.key
  return [...partes.filter(Boolean), tecla].join('+')
}

export function ligarAtalhos(): void {
  window.addEventListener(
    'keydown',
    (evento) => {
      if (evento.isComposing || app().dialogo) {
        return
      }
      const tecla = teclaDoEvento(evento)
      const numero = /^(?:Ctrl|Meta)\+([1-9])$/.exec(tecla)?.[1]
      const tarefa = numero && tarefasEmOrdem()[Number(numero) - 1]
      const comando = comandos.find((c) => atalhoDe(c.id) === tecla)
      if (!tarefa && !comando) {
        return
      }
      evento.preventDefault()
      evento.stopPropagation()
      if (tarefa) {
        app().ativar(tarefa.id)
      } else {
        comando!.fazer()
      }
    },
    // Antes do terminal, que ficaria com a tecla.
    { capture: true }
  )
}
