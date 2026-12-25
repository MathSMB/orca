import { expect, test } from 'vitest'
import { esquemaMudancaDeConfig } from '../src/comum/contrato'
import { lerEndereco, servidoresNoTexto } from '../src/comum/endereco'
import { atender, type Atendentes } from '../src/sistema/ponte'
import { enderecoPermitido } from '../src/sistema/links'
import { escolherShell } from '../src/hospedeiro/shell'
import { Vazao } from '../src/hospedeiro/vazao'
import { decidirTecla } from '../src/tela/lib/teclas'

test('o sistema só atende o que está no contrato, no formato certo', async () => {
  const escritos: string[] = []
  const atendentes = {
    'terminal:escrever': ({ texto }: { texto: string }) => void escritos.push(texto)
  } as unknown as Atendentes
  const certo = { id: 't1', texto: 'ls' }
  expect(await atender(atendentes, 'terminal:escrever', certo)).toMatchObject({ ok: true })
  for (const [nome, dados] of [
    ['constructor', certo],
    ['__proto__', certo],
    [42, certo],
    ['terminal:escrever', { ...certo, id: '../x' }],
    ['terminal:escrever', { ...certo, extra: 1 }],
    ['terminal:escrever', undefined]
  ]) {
    expect(await atender(atendentes, nome, dados)).toMatchObject({ ok: false })
  }
  expect(escritos).toEqual(['ls'])
})

test('mudar uma configuração não mexe nas outras', () => {
  expect(esquemaMudancaDeConfig.parse({ tema: 'escuro' })).toEqual({ tema: 'escuro' })
  expect(esquemaMudancaDeConfig.safeParse({ tema: 'roxo' }).success).toBe(false)
  expect(esquemaMudancaDeConfig.safeParse({ outro: 1 }).success).toBe(false)
})

test('só endereços seguros saem do app', () => {
  expect(enderecoPermitido('https://exemplo.com/a?b=1')).toBe('https://exemplo.com/a?b=1')
  expect(enderecoPermitido('mailto:oi@exemplo.com')).toBe('mailto:oi@exemplo.com')
  for (const ruim of [
    'file:///etc/passwd',
    'javascript:alert(1)',
    'ms-settings:privacy',
    'https://banco.com@golpe.com',
    '\\\\servidor\\pasta',
    'C:\\Windows\\System32\\calc.exe',
    ''
  ]) {
    expect(enderecoPermitido(ruim), ruim).toBeNull()
  }
})

test('a barra de endereço nunca abre outra coisa além de http e https', () => {
  expect(lerEndereco('localhost:5173/a?b=1')).toBe('http://localhost:5173/a?b=1')
  expect(lerEndereco('exemplo.com')).toBe('https://exemplo.com/')
  expect(lerEndereco('como centralizar div')).toContain('duckduckgo.com/?q=como%20')
  for (const texto of [
    'file:///etc/passwd',
    'javascript:alert(1)',
    'peixe://app/',
    'data:text/html,x'
  ]) {
    expect(lerEndereco(texto), texto).toMatch(/^https:\/\/duckduckgo\.com\//)
  }
  const doVite = '  \x1b[32mLocal\x1b[0m: \x1b[36mhttp://localhost:\x1b[1m5173\x1b[22m/\x1b[39m'
  expect(servidoresNoTexto(doVite)).toEqual(['http://localhost:5173/'])
})

test('no Windows, abre o PowerShell de verdade e não o atalho da loja', () => {
  const setePrograma = 'C:\\Program Files\\PowerShell\\7\\pwsh.exe'
  const antigo = 'C:\\Windows\\System32\\WindowsPowerShell\\v1.0\\powershell.exe'
  const atalho = 'C:\\Users\\eu\\AppData\\Local\\Microsoft\\WindowsApps\\pwsh.exe'
  const env = {
    PATH: `C:\\Users\\eu\\AppData\\Local\\Microsoft\\WindowsApps;"D:\\ps"`,
    SystemRoot: 'C:\\Windows',
    ProgramFiles: 'C:\\Program Files'
  }
  const abrir = (...existentes: string[]) =>
    escolherShell({ plataforma: 'win32', env, existe: (c) => existentes.includes(c) }).caminho
  expect(abrir(atalho, setePrograma, antigo)).toBe(setePrograma)
  expect(abrir(atalho, 'D:\\ps\\pwsh.exe', antigo)).toBe('D:\\ps\\pwsh.exe')
  expect(abrir(atalho, antigo)).toBe(antigo)
  expect(abrir()).toBe('C:\\Windows\\System32\\cmd.exe')
})

test('programa que fala demais é pausado e sempre volta', () => {
  const eventos: string[] = []
  const vazao = new Vazao(
    () => eventos.push('pausa'),
    () => eventos.push('volta'),
    100,
    20
  )
  vazao.enviou(90)
  vazao.enviou(90)
  vazao.enviou(90)
  vazao.desenhou(240)
  expect(eventos).toEqual(['pausa'])
  vazao.desenhou(20)
  expect(eventos).toEqual(['pausa', 'volta'])
  vazao.enviou(500)
  vazao.zerar()
  expect(eventos).toEqual(['pausa', 'volta', 'pausa', 'volta'])
})

test('Ctrl+C copia com seleção e interrompe sem ela', () => {
  const nada = { ctrlKey: false, shiftKey: false, altKey: false, metaKey: false }
  const ctrlC = { ...nada, key: 'c', ctrlKey: true }
  expect(decidirTecla(ctrlC, false, true)).toBe('copiar')
  expect(decidirTecla(ctrlC, false, false)).toBeNull()
  expect(decidirTecla(ctrlC, true, true)).toBeNull()
  expect(decidirTecla({ ...nada, key: 'c', metaKey: true }, true, true)).toBe('copiar')
  // No Windows, AltGr chega como Ctrl+Alt e serve para digitar símbolos.
  expect(decidirTecla({ ...nada, key: 'v', ctrlKey: true, altKey: true }, false, true)).toBeNull()
})
