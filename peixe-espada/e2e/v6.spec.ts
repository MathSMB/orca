import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, test } from '@playwright/test'
import { esperarNoTerminal, fotografar } from './abrir'
import { claudeDeMentira } from './claude'
import { abrirComProjeto } from './projeto'

test('V6: revisa, comenta para o agente, prepara e commita', async () => {
  const { app, tela, repo } = await abrirComProjeto(undefined, claudeDeMentira())
  const botao = join(repo.pasta, 'src', 'Botao.tsx')
  writeFileSync(
    botao,
    readFileSync(botao, 'utf8').replace('className="cinza"', 'className="verde"')
  )
  writeFileSync(join(repo.pasta, 'novo ção.txt'), 'novo\n')

  await tela.keyboard.press('ControlOrMeta+Shift+g')
  const git = tela.getByRole('complementary', { name: 'Barra de arquivos e Git' })
  await git.getByRole('button', { name: /Botao\.tsx/ }).dblclick()
  const comparacao = tela.locator('.monaco-diff-editor')
  await expect(comparacao).toContainText('verde')
  await expect(comparacao).toContainText('cinza')

  // Comentar uma linha e mandar: sem agente aberto, um é chamado com o comentário.
  const linha = comparacao.locator('.modified .view-line', { hasText: 'verde' })
  // O editor redesenha as linhas até assentar.
  await expect.poll(() => linha.boundingBox()).not.toBeNull()
  await tela.waitForTimeout(500)
  const caixa = (await linha.boundingBox())!
  const editor = (await comparacao.locator('.modified').first().boundingBox())!
  const abrirComentario = () =>
    // Ao voltar para a aba, o editor leva um instante para aceitar cliques.
    expect(async () => {
      await tela.mouse.move(editor.x + 12, caixa.y + 8, { steps: 3 })
      await tela.mouse.click(editor.x + 12, caixa.y + 8)
      await expect(tela.getByLabel('Comentário')).toBeVisible({ timeout: 800 })
    }).toPass()
  await abrirComentario()
  await tela.getByLabel('Comentário').fill('Use a cor do tema')
  await fotografar(tela, 'v6-comentario')
  await tela.getByRole('button', { name: 'Enviar ao agente' }).click()
  await esperarNoTerminal(tela, 'src/Botao.tsx:3')
  await esperarNoTerminal(tela, 'Use a cor do tema')

  // O segundo comentário vai para o agente que já está aberto.
  await tela.getByRole('tab', { name: 'Botao.tsx' }).click()
  await abrirComentario()
  await tela.getByLabel('Comentário').fill('E um segundo')
  await tela.keyboard.press('ControlOrMeta+Enter')
  await esperarNoTerminal(tela, /RECEBI .*E um segundo/)

  await git.getByRole('button', { name: /Botao\.tsx/ }).hover()
  await git.getByRole('button', { name: 'Preparar' }).nth(1).click()
  await expect(git.getByRole('region', { name: 'Preparados' })).toContainText('Botao.tsx')
  await git.getByLabel('Mensagem do commit').fill('feat: botão verde')
  await fotografar(tela, 'v6-git')
  await git.getByRole('button', { name: 'Commitar 1 arquivo' }).click()
  await expect(git.getByRole('region', { name: 'Preparados' })).toHaveCount(0)
  expect(repo.git('log', '-1', '--format=%s', '--name-only').trim()).toBe(
    'feat: botão verde\n\nsrc/Botao.tsx'
  )
  await git.getByRole('tab', { name: 'Histórico' }).click()
  await expect(git.getByRole('button', { name: /feat: botão verde/ })).toBeVisible()
  await fotografar(tela, 'v6-historico')
  await app.close()
})
