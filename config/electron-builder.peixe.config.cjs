// O pacote do Peixe-espada: a configuração do Orca, trocando só o que é identidade.
process.env.ORCA_WINDOWS_SIGNING_PROVIDER = 'unsigned'
const { readFileSync } = require('node:fs')
const { join, resolve } = require('node:path')
const orca = require('./electron-builder.config.cjs')
const { gravarGanchosDoInstalador } = require('./scripts/peixe/ganchos-do-instalador.cjs')

const marca = readFileSync(resolve(__dirname, '../src/peixe/marca/marca.ts'), 'utf8')
const daMarca = (constante) => {
  const valor = marca.match(new RegExp(`export const ${constante} = '([^']+)'`))?.[1]
  if (!valor) {
    throw new Error(`${constante} não está em src/peixe/marca/marca.ts`)
  }
  return valor
}
const nome = daMarca('NOME_DO_APP')
const { publisherName: _editorDoOrca, ...assinatura } = orca.win.signtoolOptions

module.exports = {
  ...orca,
  appId: daMarca('ID_DO_APP'),
  productName: nome,
  protocols: [],
  publish: null,
  files: [...orca.files, '!out/peixe-nsis{,/**/*}'],
  // O Electron tira a pasta de dados do nome do pacote.
  extraMetadata: { ...orca.extraMetadata, name: daMarca('PASTA_DE_DADOS') },
  win: { ...orca.win, executableName: nome, signtoolOptions: assinatura },
  nsis: {
    ...orca.nsis,
    artifactName: 'Peixe-espada-Instalador.${ext}',
    include: join(gravarGanchosDoInstalador(nome), 'orca-installer-hooks.nsh')
  }
}
