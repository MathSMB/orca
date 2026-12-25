import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, test } from '@playwright/test'
import { abrir, esperarNoTerminal, fotografar, rodar } from './abrir'
import { abrirComProjeto } from './projeto'

test('V5: abre, edita, salva, busca e nunca perde edição para o agente', async () => {
  const { app, tela, repo, dados } = await abrirComProjeto()
  const botao = join(repo.pasta, 'src', 'Botao.tsx')
  await tela.keyboard.press('ControlOrMeta+Shift+e')
  await tela.getByRole('treeitem', { name: 'src' }).click()
  await tela.getByRole('treeitem', { name: 'Botao.tsx' }).dblclick()
  const editor = tela.locator('.monaco-editor .view-lines')
  const aviso = tela.getByRole('alert').filter({ hasText: 'mudou no disco' })
  await expect(editor).toContainText('className')
  await fotografar(tela, 'v5-editor')

  // Mudança por fora, sem edição pendente: o editor acompanha.
  writeFileSync(botao, readFileSync(botao, 'utf8').replace('cinza', 'azul'))
  await expect(editor).toContainText('azul')

  // Com edição pendente: pergunta, e nada se perde até a resposta.
  await editor.click()
  await tela.keyboard.press('ControlOrMeta+Home')
  await tela.keyboard.type('// meu')
  writeFileSync(botao, '// do agente\n')
  await expect(aviso).toBeVisible()
  await tela.keyboard.press('ControlOrMeta+s')
  await tela.waitForTimeout(300)
  expect(readFileSync(botao, 'utf8')).toBe('// do agente\n')
  await fotografar(tela, 'v5-conflito')
  await tela.getByRole('button', { name: 'Ficar com o meu' }).click()
  await expect.poll(() => readFileSync(botao, 'utf8')).toContain('// meu')
  await expect(aviso).toHaveCount(0)

  // Ir para arquivo, com linha.
  await tela.keyboard.press('ControlOrMeta+p')
  await tela.keyboard.type('leia:3')
  await tela.keyboard.press('Enter')
  await expect(editor).toContainText('Uma loja de')
  await tela.getByRole('button', { name: 'Ler formatado' }).click()
  await expect(tela.locator('.markdown strong')).toHaveText('exemplo')

  // Busca no projeto inteiro.
  await tela.keyboard.press('ControlOrMeta+Shift+f')
  await tela.getByLabel('Buscar no projeto', { exact: true }).fill('LOJA DE')
  await expect(tela.getByText('1 resultado em 1 arquivo(s)')).toBeVisible()
  await fotografar(tela, 'v5-busca')

  // Edição não salva sobrevive a fechar o app.
  await tela.getByRole('button', { name: 'Editar' }).click()
  await editor.click()
  await tela.keyboard.press('ControlOrMeta+Home')
  await tela.keyboard.type('RASCUNHO ')
  await tela.waitForTimeout(900)
  await app.close()
  expect(readFileSync(join(repo.pasta, 'LEIA.md'), 'utf8')).not.toContain('RASCUNHO')
  const outra = await abrir(dados)
  await expect(outra.tela.locator('.view-lines')).toContainText('RASCUNHO')
  await outra.app.close()
})

test('V5: criar, renomear e abrir pelo link do terminal', async () => {
  const { app, tela, repo } = await abrirComProjeto()
  await tela.keyboard.press('ControlOrMeta+Shift+e')
  await tela.getByRole('button', { name: 'Novo arquivo' }).click()
  await tela.keyboard.type('notas/ideia.md')
  await tela.keyboard.press('Enter')
  await expect(tela.getByRole('tab', { name: 'ideia.md' })).toBeVisible()
  await tela.getByRole('treeitem', { name: 'notas' }).click()
  await tela.getByRole('treeitem', { name: 'ideia.md' }).click()
  await tela.keyboard.press('F2')
  await tela.keyboard.type('plano')
  await tela.keyboard.press('Enter')
  await expect(tela.getByRole('tab', { name: 'plano.md' })).toBeVisible()
  expect(readFileSync(join(repo.pasta, 'notas', 'plano.md'), 'utf8')).toBe('')

  await tela.getByRole('tab', { name: /bash|PowerShell|zsh/ }).click()
  await rodar(tela, 'clear; echo src/Botao.tsx:3')
  await esperarNoTerminal(tela, /^src\/Botao\.tsx:3$/m)
  const caixa = (await tela.locator('[data-foco=true] .xterm-screen').boundingBox())!
  // Com a tela limpa, o resultado fica na primeira linha.
  const altura = await tela.evaluate(() => {
    const { clientHeight } = document.querySelector('[data-foco=true] .xterm-screen')!
    return clientHeight / Math.floor(clientHeight / 21)
  })
  await tela.mouse.move(caixa.x + 40, caixa.y + altura * 0.5, { steps: 4 })
  await tela.waitForTimeout(500)
  await tela.mouse.click(caixa.x + 40, caixa.y + altura * 0.5)
  await expect(tela.getByRole('tab', { name: 'Botao.tsx' })).toBeVisible()
  await app.close()
})
