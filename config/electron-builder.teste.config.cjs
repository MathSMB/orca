// Versão de teste em pasta: a configuração do Orca com outra identidade, sem instalador nem atualização.
process.env.ORCA_WINDOWS_SIGNING_PROVIDER = 'unsigned'
const orca = require('./electron-builder.config.cjs')
const { publisherName: _editor, ...assinatura } = orca.win.signtoolOptions ?? {}

module.exports = {
  ...orca,
  appId: 'com.stablyai.orca.teste',
  productName: 'Orca Teste',
  protocols: [],
  publish: null,
  // O Electron tira a pasta de dados do nome do pacote.
  extraMetadata: { ...orca.extraMetadata, name: 'orca-teste' },
  win: { ...orca.win, executableName: 'Orca Teste', signtoolOptions: assinatura }
}
