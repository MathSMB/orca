import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, test } from '@playwright/test'
import { esperarNoTerminal, fotografar, rodar } from './abrir'
import { claudeDeMentira } from './claude'
import { abrirComProjeto } from './projeto'

test('revisão numa página: comenta duas linhas de arquivos diferentes e envia juntas', async () => {
  const { app, tela, repo } = await abrirComProjeto(undefined, claudeDeMentira())
  const mudar = (nome: string, de: string, para: string) => {
    const onde = join(repo.pasta, nome)
    writeFileSync(onde, readFileSync(onde, 'utf8').replace(de, para))
  }
  mudar('src/Botao.tsx', 'cinza', 'verde')
  mudar('LEIA.md', 'Uma loja', 'A loja')
  writeFileSync(join(repo.pasta, 'novo.txt'), 'linha nova\n')
  await tela.keyboard.press('ControlOrMeta+Shift+r')
  for (const [arquivo, linha, texto] of [
    ['src/Botao.tsx', 'className="verde"', 'cor do tema'],
    ['novo.txt', 'linha nova', 'para que serve?']
  ] as const) {
    const secao = tela.getByRole('region', { name: arquivo })
    await secao.getByText(linha).hover()
    await secao
      .getByRole('button', { name: /Comentar esta linha/ })
      .filter({ visible: true })
      .click()
    await secao.getByLabel('Comentário').fill(texto)
    await secao.getByRole('button', { name: 'Guardar' }).click()
  }
  await fotografar(tela, 'revisao')
  await tela.getByRole('button', { name: 'Enviar 2 comentários ao agente' }).click()
  await esperarNoTerminal(tela, 'src/Botao.tsx:3')
  await esperarNoTerminal(tela, 'para que serve?')
  await app.close()
})

test('terminal: menu do botão direito e busca', async () => {
  const { app, tela } = await abrirComProjeto()
  await rodar(tela, 'echo agulha')
  await esperarNoTerminal(tela, /^agulha$/m)
  const terminal = tela.locator('[data-foco=true]')
  await app.evaluate(({ clipboard }) => clipboard.writeText('echo colado'))
  await terminal.click({ button: 'right' })
  await expect(tela.getByRole('menuitem', { name: /Copiar/ })).toBeDisabled()
  await tela.getByRole('menuitem', { name: /Colar/ }).click()
  await esperarNoTerminal(tela, 'echo colado')
  await terminal.click({ button: 'right' })
  await tela.getByRole('menuitem', { name: /Buscar no terminal/ }).click()
  await tela.getByRole('textbox', { name: 'Buscar no terminal' }).fill('agulha')
  await tela.keyboard.press('Enter')
  await fotografar(tela, 'terminal-busca')
  await tela.keyboard.press('Escape')
  // A busca devolve o teclado ao terminal.
  await tela.keyboard.press('Enter')
  await esperarNoTerminal(tela, /^colado$/m)
  await app.close()
})
