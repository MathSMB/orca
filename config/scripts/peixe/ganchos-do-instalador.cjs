const { cpSync, readFileSync, rmSync, writeFileSync } = require('node:fs')
const { join, resolve } = require('node:path')

const RAIZ = resolve(__dirname, '../../..')

// [arquivo, quantas vezes aparece, o que procurar, o que pôr no lugar]
const trocas = (nome) => [
  ['orca-installer-hooks.nsh', 1, '"Orca.Markdown"', '"PeixeEspada.Markdown"'],
  ['orca-installer-hooks.nsh', 1, '"Orca.Tabular"', '"PeixeEspada.Tabular"'],
  // Encerra pelo nome: ao desinstalar o nosso, derrubaria os terminais de um Orca instalado.
  [
    'orca-installer-hooks.nsh',
    1,
    /^ *nsExec::Exec 'taskkill \/F \/IM "orca-terminal-daemon\.exe" \$2'\n *Pop \$0\n/m,
    ''
  ],
  // Os ganchos dos agentes são divididos com o Orca, e daqui não dá para saber se ele ainda os usa.
  [
    'orca-installer-hooks.nsh',
    1,
    /^ *nsExec::Exec '[^'\n]*--orca-uninstall-remove-agent-hooks'\n *Pop \$0\n/m,
    ''
  ],
  ['orca-installer-hooks.nsh', 2, '"$LOCALAPPDATA\\Orca\\', `"$LOCALAPPDATA\\${nome}\\`],
  ['orca-process-check.nsh', 3, '"$LOCALAPPDATA\\Orca\\', `"$LOCALAPPDATA\\${nome}\\`],
  ['orca-process-check.nsh', 1, '"$LOCALAPPDATA\\Orca"', `"$LOCALAPPDATA\\${nome}"`]
]

/** Falha se o Orca mudar os scripts dele: melhor não empacotar do que mexer no app dos outros. */
function adaptarGanchos(ler, nome) {
  const textos = new Map()
  for (const [arquivo, vezes, de, para] of trocas(nome)) {
    const texto = textos.get(arquivo) ?? ler(arquivo).replaceAll('\r\n', '\n')
    const achados = texto.split(de).length - 1
    if (achados !== vezes) {
      throw new Error(`${arquivo}: esperava ${vezes} vez(es) ${de}, e achei ${achados}`)
    }
    textos.set(
      arquivo,
      texto.replaceAll(typeof de === 'string' ? de : new RegExp(de, 'gm'), () => para)
    )
  }
  for (const [arquivo, texto] of textos) {
    const comandos = texto.replace(/^\s*;.*$/gm, '')
    if (/LOCALAPPDATA\\Orca\b|orca-terminal-daemon|remove-agent-hooks/.test(comandos)) {
      throw new Error(`${arquivo}: ainda mexe em algo do Orca`)
    }
  }
  return textos
}

function gravarGanchosDoInstalador(nome) {
  const origem = join(RAIZ, 'config/nsis')
  const destino = join(RAIZ, 'out/peixe-nsis')
  rmSync(destino, { recursive: true, force: true })
  cpSync(origem, destino, { recursive: true })
  const textos = adaptarGanchos((arquivo) => readFileSync(join(origem, arquivo), 'utf8'), nome)
  for (const [arquivo, texto] of textos) {
    writeFileSync(join(destino, arquivo), texto)
  }
  return destino
}

module.exports = { gravarGanchosDoInstalador }
