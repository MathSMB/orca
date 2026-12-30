// Uma atualização do Orca pode apagar em silêncio as linhas que chamam o nosso código.
import { existsSync, readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const raiz = fileURLToPath(new URL('../../../', import.meta.url))
const ler = (caminho) => readFileSync(raiz + caminho, 'utf8').replaceAll('\r\n', '\n')

const encaixes = JSON.parse(ler('src/peixe/encaixes.json'))
const noLugar = ({ arquivo, trecho, igualA }) =>
  existsSync(raiz + arquivo) &&
  (igualA
    ? readFileSync(raiz + arquivo).equals(readFileSync(raiz + igualA))
    : ler(arquivo).includes(trecho))
const perdidos = encaixes.filter((encaixe) => !noLugar(encaixe))
for (const { arquivo, motivo } of perdidos) {
  console.error(`Encaixe perdido em ${arquivo}: ${motivo}`)
}
if (perdidos.length > 0) {
  process.exit(1)
}
console.log(`${encaixes.length} encaixes no lugar.`)
