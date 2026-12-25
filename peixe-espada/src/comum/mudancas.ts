export type Letra = 'M' | 'A' | 'D' | 'R' | 'T' | '?' | 'U'

export interface Mudanca {
  caminho: string
  letra: Letra
  /** O nome antigo, quando o arquivo foi renomeado. */
  antigo?: string
}

export interface EstadoDoGit {
  ramo: string | null
  /** A branch do servidor que esta acompanha. */
  remoto: string | null
  aFrente: number
  atras: number
  preparados: Mudanca[]
  mudancas: Mudanca[]
  conflitos: Mudanca[]
  /** Mesclagem ou parecida que parou no meio. */
  emCurso: 'merge' | 'rebase' | 'cherry-pick' | null
}

/** Lê a saída de `git status --porcelain=v2 --branch -z`. */
export function lerEstado(saida: string): Omit<EstadoDoGit, 'emCurso'> {
  const estado: Omit<EstadoDoGit, 'emCurso'> = {
    ramo: null,
    remoto: null,
    aFrente: 0,
    atras: 0,
    preparados: [],
    mudancas: [],
    conflitos: []
  }
  const itens = saida.split('\0')
  const por = (lista: Mudanca[], letra: string, caminho: string, antigo?: string) => {
    if (letra !== '.') {
      const ehNome = letra === 'R' || letra === 'C'
      lista.push({
        caminho,
        letra: (letra === 'C' ? 'A' : letra) as Letra,
        ...(ehNome && antigo ? { antigo } : {})
      })
    }
  }
  for (let i = 0; i < itens.length; i++) {
    const item = itens[i]!
    const partes = item.split(' ')
    // O caminho é o último campo e pode ter espaços: junta de volta o que sobrou.
    const caminhoDesde = (campo: number) => partes.slice(campo).join(' ')
    const [x = '.', y = '.'] = partes[1] ?? ''
    if (item.startsWith('# branch.head ')) {
      const nome = caminhoDesde(2)
      estado.ramo = nome === '(detached)' ? null : nome
    } else if (item.startsWith('# branch.upstream ')) {
      estado.remoto = caminhoDesde(2)
    } else if (item.startsWith('# branch.ab ')) {
      estado.aFrente = Number(partes[2])
      estado.atras = -Number(partes[3])
    } else if (item.startsWith('1 ')) {
      por(estado.preparados, x, caminhoDesde(8))
      por(estado.mudancas, y, caminhoDesde(8))
    } else if (item.startsWith('2 ')) {
      const antigo = itens[++i]
      por(estado.preparados, x, caminhoDesde(9), antigo)
      por(estado.mudancas, y, caminhoDesde(9), antigo)
    } else if (item.startsWith('u ')) {
      estado.conflitos.push({ caminho: caminhoDesde(10), letra: 'U' })
    } else if (item.startsWith('? ')) {
      estado.mudancas.push({ caminho: item.slice(2), letra: '?' })
    }
  }
  return estado
}

/** Lê a saída de `git diff --name-status -z`. */
export function lerNomes(saida: string): Mudanca[] {
  const itens = saida.split('\0')
  const mudancas: Mudanca[] = []
  for (let i = 0; i + 1 < itens.length;) {
    const letra = itens[i++]![0]!
    if (letra === 'R' || letra === 'C') {
      const antigo = itens[i++]!
      mudancas.push(
        letra === 'R'
          ? { caminho: itens[i++]!, letra, antigo }
          : { caminho: itens[i++]!, letra: 'A' }
      )
    } else {
      mudancas.push({ caminho: itens[i++]!, letra: letra as Letra })
    }
  }
  return mudancas
}

export interface Commit {
  hash: string
  pais: string[]
  autor: string
  quando: number
  titulo: string
  marcas: string[]
}

/** Lê commits separados por \x1e, com campos separados por \x1f. */
export function lerCommits(saida: string): Commit[] {
  return saida
    .split('\x1e')
    .map((bloco) => bloco.replace(/^\n/, '').split('\x1f'))
    .filter((campos) => campos.length === 6)
    .map(([hash, pais, autor, quando, titulo, marcas]) => ({
      hash: hash!,
      pais: pais ? pais.split(' ') : [],
      autor: autor!,
      quando: Number(quando) * 1000,
      titulo: titulo!,
      marcas: marcas!.trim() ? marcas!.trim().split(', ') : []
    }))
}

export interface PontoDoGrafo {
  /** A coluna do commit. */
  coluna: number
  /** Riscos entre esta linha e a seguinte: de qual coluna para qual. */
  riscos: [de: number, para: number][]
  largura: number
}

/** Distribui os commits em colunas, como nos desenhos de histórico do Git. */
export function desenharGrafo(commits: Commit[]): PontoDoGrafo[] {
  // Cada posição guarda o commit que aquela coluna está esperando.
  let colunas: (string | null)[] = []
  return commits.map((commit) => {
    let coluna = colunas.indexOf(commit.hash)
    if (coluna < 0) {
      coluna = colunas.indexOf(null)
      coluna = coluna < 0 ? colunas.length : coluna
    }
    const antes = [...colunas]
    antes[coluna] = commit.hash
    // Outras colunas que esperavam este mesmo commit se juntam aqui.
    const depois = antes.map((hash) => (hash === commit.hash ? null : (hash ?? null)))
    const riscos: [number, number][] = []
    commit.pais.forEach((pai, i) => {
      let destino = depois.indexOf(pai)
      if (destino < 0) {
        destino = i === 0 ? coluna : depois.indexOf(null)
        destino = destino < 0 ? depois.length : destino
        depois[destino] = pai
      }
      riscos.push([coluna, destino])
    })
    antes.forEach((hash, i) => {
      if (hash && hash !== commit.hash) {
        riscos.push([i, depois.indexOf(hash)])
      }
    })
    while (depois.length > 0 && depois.at(-1) === null) {
      depois.pop()
    }
    colunas = depois
    return { coluna, riscos, largura: Math.max(antes.length, depois.length) }
  })
}
