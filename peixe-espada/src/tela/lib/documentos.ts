import type * as Monaco from 'monaco-editor'
import { ErroDoApp, type Lido } from '../../comum/contrato'
import { app, mostrarErro } from '../estado'
import { pedir } from './sistema'

/** O editor é grande; só é carregado quando o primeiro arquivo abre. */
let carregando: Promise<typeof Monaco> | undefined
export const carregarMonaco = (): Promise<typeof Monaco> =>
  (carregando ??= import('./monaco').then((m) => m.monaco))

/**
 * Um arquivo de texto aberto. Vive fora do React e é o mesmo em todas as abas que o mostram:
 * editar na comparação e no editor é editar a mesma coisa.
 */
export interface Documento {
  tarefaId: string
  caminho: string
  modelo: Monaco.editor.ITextModel
  /** A versão do disco em que o texto atual se baseia. */
  versao: string | null
  /** O ponto do histórico de edição que está salvo. */
  salvo: number
  somenteLeitura: boolean
  vista: Monaco.editor.ICodeEditorViewState | null
}

export const chave = (tarefaId: string, caminho: string): string => `${tarefaId}/${caminho}`

const abertos = new Map<string, Documento>()
const abrindo = new Map<string, Promise<Documento | Exclude<Lido, { tipo: 'texto' }>>>()
const rascunhos = new Map<string, number>()

export const pegarDocumento = (qual: string): Documento | undefined => abertos.get(qual)

export function abrirDocumento(
  tarefaId: string,
  caminho: string
): Promise<Documento | Exclude<Lido, { tipo: 'texto' }>> {
  const qual = chave(tarefaId, caminho)
  const pronto = abertos.get(qual)
  if (pronto) {
    return Promise.resolve(pronto)
  }
  const emCurso = abrindo.get(qual) ?? carregar(tarefaId, caminho)
  abrindo.set(qual, emCurso)
  void emCurso.finally(() => abrindo.delete(qual)).catch(() => {})
  return emCurso
}

async function carregar(tarefaId: string, caminho: string) {
  const [monaco, lido] = await Promise.all([
    carregarMonaco(),
    pedir('arquivo:ler', { tarefaId, caminho })
  ])
  if (lido.tipo !== 'texto') {
    return lido
  }
  const qual = chave(tarefaId, caminho)
  const uri = monaco.Uri.from({ scheme: 'file', path: `/${qual}` })
  const modelo =
    monaco.editor.getModel(uri) ?? monaco.editor.createModel(lido.texto, undefined, uri)
  const documento: Documento = {
    tarefaId,
    caminho,
    modelo,
    versao: lido.versao,
    salvo: modelo.getAlternativeVersionId(),
    somenteLeitura: lido.somenteLeitura,
    vista: null
  }
  abertos.set(qual, documento)
  app().marcarDocumento(qual, { sujo: false, conflito: false })
  modelo.onDidChangeContent(() => aoEditar(qual, documento))
  if (lido.rascunho && !lido.somenteLeitura) {
    documento.versao = lido.rascunho.versao
    trocarTexto(modelo, lido.rascunho.texto)
    app().marcarDocumento(qual, { sujo: true, conflito: lido.rascunho.versao !== lido.versao })
  }
  return documento
}

/** Troca o texto inteiro sem perder o histórico de desfazer. */
function trocarTexto(modelo: Monaco.editor.ITextModel, texto: string): void {
  modelo.pushStackElement()
  modelo.pushEditOperations([], [{ range: modelo.getFullModelRange(), text: texto }], () => null)
  modelo.pushStackElement()
}

function aoEditar(qual: string, documento: Documento): void {
  const { tarefaId, caminho, modelo } = documento
  const sujo = modelo.getAlternativeVersionId() !== documento.salvo
  app().marcarDocumento(qual, { sujo })
  clearTimeout(rascunhos.get(qual))
  // O que não foi salvo sobrevive a fechar o app ou a uma queda.
  rascunhos.set(
    qual,
    window.setTimeout(() => {
      const rascunho = sujo ? { texto: modelo.getValue(), versao: documento.versao } : null
      pedir('rascunho:gravar', { tarefaId, caminho, rascunho }).catch(() => {})
    }, 400)
  )
}

export async function salvar(qual: string): Promise<boolean> {
  const documento = abertos.get(qual)
  if (!documento || documento.somenteLeitura) {
    return false
  }
  const { tarefaId, caminho, modelo } = documento
  const ponto = modelo.getAlternativeVersionId()
  try {
    documento.versao = await pedir('arquivo:gravar', {
      tarefaId,
      caminho,
      texto: modelo.getValue(),
      versao: documento.versao
    })
  } catch (erro) {
    if (erro instanceof ErroDoApp && erro.codigo === 'mudou-no-disco') {
      app().marcarDocumento(qual, { conflito: true })
    } else {
      mostrarErro(erro)
    }
    return false
  }
  documento.salvo = ponto
  app().marcarDocumento(qual, { sujo: modelo.getAlternativeVersionId() !== ponto, conflito: false })
  aoEditar(qual, documento)
  return true
}

/** O disco mudou por fora: sem edição pendente, acompanha; com edição, pergunta. */
async function conferir(qual: string, documento: Documento): Promise<void> {
  const { tarefaId, caminho } = documento
  const lido = await pedir('arquivo:ler', { tarefaId, caminho }).catch(() => null)
  if (lido?.tipo !== 'texto' || lido.versao === documento.versao || !abertos.has(qual)) {
    return
  }
  if (app().documentos[qual]?.sujo) {
    app().marcarDocumento(qual, { conflito: true })
  } else {
    aceitarDisco(qual, documento, lido)
  }
}

function aceitarDisco(
  qual: string,
  documento: Documento,
  lido: { texto: string; versao: string }
): void {
  documento.versao = lido.versao
  trocarTexto(documento.modelo, lido.texto)
  documento.salvo = documento.modelo.getAlternativeVersionId()
  aoEditar(qual, documento)
  app().marcarDocumento(qual, { sujo: false, conflito: false })
}

export function conferirPasta(tarefaId: string, pasta: string): void {
  for (const [qual, documento] of abertos) {
    const dele = documento.caminho.split('/').slice(0, -1).join('/')
    if (documento.tarefaId === tarefaId && dele === pasta) {
      void conferir(qual, documento)
    }
  }
}

export async function resolverConflito(qual: string, ficar: 'meu' | 'disco'): Promise<void> {
  const documento = abertos.get(qual)
  if (!documento) {
    return
  }
  const { tarefaId, caminho } = documento
  try {
    const lido = await pedir('arquivo:ler', { tarefaId, caminho })
    if (lido.tipo === 'texto') {
      if (ficar === 'disco') {
        aceitarDisco(qual, documento, lido)
      } else {
        documento.versao = lido.versao
        await salvar(qual)
      }
    }
  } catch (erro) {
    mostrarErro(erro)
  }
}

export function esquecerDocumento(qual: string): void {
  const documento = abertos.get(qual)
  if (documento) {
    clearTimeout(rascunhos.get(qual))
    const { tarefaId, caminho } = documento
    pedir('rascunho:gravar', { tarefaId, caminho, rascunho: null }).catch(() => {})
    documento.modelo.dispose()
    abertos.delete(qual)
    app().marcarDocumento(qual, null)
  }
}

export const documentosAbertos = (tarefaId: string): Documento[] =>
  [...abertos.values()].filter((d) => d.tarefaId === tarefaId)

/** Prévia aberta pela lista não rouba o foco dela: dá para seguir com as setas ou renomear. */
export const proximaAbertura = { comFoco: true }

/** Pedidos de "abra nesta linha", que esperam o editor existir. */
const aRevelar = new Map<string, { linha: number; coluna: number }>()
export function pedirLinha(qual: string, linha: number, coluna = 1): void {
  aRevelar.set(qual, { linha, coluna })
  window.dispatchEvent(new CustomEvent('peixe-revelar', { detail: qual }))
}
export function revelar(qual: string, editor: Monaco.editor.ICodeEditor): boolean {
  const alvo = aRevelar.get(qual)
  if (alvo) {
    aRevelar.delete(qual)
    editor.setPosition({ lineNumber: alvo.linha, column: alvo.coluna })
    editor.revealLineInCenter(alvo.linha)
  }
  return !!alvo
}
