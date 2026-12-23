import { Oficina } from './oficina.mjs'
import { Previa } from './previa.mjs'
import { abrirPainel } from './servidor.mjs'

export async function iniciar({ repo, agente, comando, porta = 4600, dados }) {
  const oficina = new Oficina({ repo, agente, dados })
  await oficina.abrir()
  let endereco = ''
  const previa = new Previa({ pasta: oficina.combinada, comando, porta: porta && porta + 1, painel: () => endereco })
  await previa.abrir()
  const painel = await abrirPainel({ oficina, previa, porta })
  endereco = painel.endereco
  const fechar = () => {
    oficina.fechar()
    previa.fechar()
    painel.fechar()
  }
  for (const sinal of ['SIGINT', 'SIGTERM']) process.once(sinal, () => (fechar(), process.exit(0)))
  return { endereco, oficina, previa, fechar }
}
