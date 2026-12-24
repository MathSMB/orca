#!/usr/bin/env node
import { parseArgs } from 'node:util'
import { AGENTES } from './agentes.mjs'
import { linha } from './git.mjs'
import { iniciar } from './iniciar.mjs'

const AJUDA = `peixe-espada [pasta] [opções]

  --app "npm run dev"   como subir o seu app (sem isso, serve a pasta como site estático)
  --agente claude       ${Object.keys(AGENTES).join(' ou ')}
  --porta 4600          porta do painel (a prévia usa a seguinte)
`

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    app: { type: 'string' },
    agente: { type: 'string', default: 'claude' },
    porta: { type: 'string', default: '4600' },
    ajuda: { type: 'boolean', short: 'h' }
  }
})

if (values.ajuda) {
  console.log(AJUDA)
} else {
  try {
    const agente = AGENTES[values.agente]
    if (!agente) throw new Error(`Não conheço o agente "${values.agente}".\n\n${AJUDA}`)
    const repo = await linha(positionals[0] ?? process.cwd(), ['rev-parse', '--show-toplevel'])
    const { endereco } = await iniciar({ repo, agente, comando: values.app, porta: Number(values.porta) })
    console.log(`Peixe-espada em ${endereco}`)
  } catch (e) {
    console.error(e.message)
    process.exitCode = 1
  }
}
