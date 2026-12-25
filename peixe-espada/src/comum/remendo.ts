export interface LinhaDoRemendo {
  tipo: 'igual' | 'mais' | 'menos'
  /** Número na versão antiga e na nova; `null` onde a linha não existe. */
  antes: number | null
  depois: number | null
  texto: string
}
export interface ArquivoDoRemendo {
  caminho: string
  antigo: string | null
  situacao: 'mudou' | 'novo' | 'apagado'
  binario: boolean
  mais: number
  menos: number
  /** Trechos separados: entre eles há linhas iguais que não aparecem. */
  trechos: LinhaDoRemendo[][]
}

/** O Git põe nomes estranhos entre aspas, com escapes no estilo de C. */
function semAspas(nome: string): string {
  if (!nome.startsWith('"')) {
    return nome
  }
  const escapes: Record<string, string> = { n: '\n', t: '\t', '"': '"', '\\': '\\' }
  return nome.slice(1, -1).replace(/\\(.)/g, (_, c: string) => escapes[c] ?? c)
}

const semPrefixo = (nome: string): string | null => {
  // Um TAB separa o nome de uma data, quando o nome tem espaços.
  const limpo = semAspas(nome.replace(/\t$/, ''))
  return limpo === '/dev/null' ? null : limpo.slice(2)
}

/** Lê a saída de `git diff`. */
export function lerRemendo(saida: string): ArquivoDoRemendo[] {
  const arquivos: ArquivoDoRemendo[] = []
  let atual: ArquivoDoRemendo | undefined
  let trecho: LinhaDoRemendo[] | undefined
  let antes = 0
  let depois = 0
  // Quantas linhas o trecho ainda promete: sem contar, "--- a" dentro dele pareceria um cabeçalho.
  let faltaAntes = 0
  let faltaDepois = 0
  for (const linha of saida.split('\n')) {
    if (atual && trecho && (faltaAntes > 0 || faltaDepois > 0)) {
      const texto = linha.slice(1)
      if (linha.startsWith('+')) {
        trecho.push({ tipo: 'mais', antes: null, depois: depois++, texto })
        atual.mais++
        faltaDepois--
      } else if (linha.startsWith('-')) {
        trecho.push({ tipo: 'menos', antes: antes++, depois: null, texto })
        atual.menos++
        faltaAntes--
      } else if (!linha.startsWith('\\')) {
        trecho.push({ tipo: 'igual', antes: antes++, depois: depois++, texto })
        faltaAntes--
        faltaDepois--
      }
      continue
    }
    const cabeca = /^@@ -(\d+)(?:,(\d+))? \+(\d+)(?:,(\d+))? @@/.exec(linha)
    if (linha.startsWith('diff --git ')) {
      const iguais = /^diff --git a\/(.+) b\/\1$/.exec(linha)
      atual = {
        caminho: iguais?.[1] ?? '',
        antigo: null,
        situacao: 'mudou',
        binario: false,
        mais: 0,
        menos: 0,
        trechos: []
      }
      trecho = undefined
      arquivos.push(atual)
    } else if (atual && cabeca) {
      antes = Number(cabeca[1])
      faltaAntes = Number(cabeca[2] ?? 1)
      depois = Number(cabeca[3])
      faltaDepois = Number(cabeca[4] ?? 1)
      trecho = []
      atual.trechos.push(trecho)
    } else if (atual && linha.startsWith('new file mode')) {
      atual.situacao = 'novo'
    } else if (atual && linha.startsWith('deleted file mode')) {
      atual.situacao = 'apagado'
    } else if (atual && linha.startsWith('Binary files ')) {
      atual.binario = true
    } else if (atual && linha.startsWith('rename from ')) {
      atual.antigo = semAspas(linha.slice(12))
    } else if (atual && linha.startsWith('rename to ')) {
      atual.caminho = semAspas(linha.slice(10))
    } else if (atual && /^(---|\+\+\+) /.test(linha)) {
      const nome = semPrefixo(linha.slice(4))
      if (nome && (linha.startsWith('+++') || !atual.caminho)) {
        atual.caminho = nome
      }
    }
  }
  return arquivos
}
