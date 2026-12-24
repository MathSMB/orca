import { execFileSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, realpathSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { ElectronApplication, Page } from '@playwright/test'
import { abrir, esperarShell, type Aberto } from './abrir'

export interface Repo {
  pasta: string
  git: (...args: string[]) => string
}

/** Um projeto de verdade, com espaço e acento no caminho. */
export function criarRepo(nome = 'Loja São João'): Repo {
  const pasta = join(realpathSync.native(mkdtempSync(join(tmpdir(), 'peixe-repo-'))), nome)
  mkdirSync(join(pasta, 'src'), { recursive: true })
  const git = (...args: string[]) => execFileSync('git', args, { cwd: pasta, encoding: 'utf8' })
  git('init', '-q', '-b', 'main')
  git('config', 'user.name', 'Teste')
  git('config', 'user.email', 'teste@exemplo.com')
  git('config', 'core.autocrlf', 'false')
  const botao = [
    'export function Botao({ texto }: { texto: string }) {',
    '  return (',
    '    <button className="cinza">',
    '      {texto}',
    '    </button>',
    '  )',
    '}',
    ''
  ]
  writeFileSync(join(pasta, 'src', 'Botao.tsx'), botao.join('\n'))
  writeFileSync(join(pasta, 'LEIA.md'), '# Loja\n\nUma loja de **exemplo**.\n')
  git('add', '.')
  git('commit', '-q', '-m', 'primeiro commit')
  return { pasta, git }
}

export async function escolherNoDialogo(app: ElectronApplication, pasta: string): Promise<void> {
  await app.evaluate(({ dialog }, escolhida) => {
    dialog.showOpenDialog = (() =>
      Promise.resolve({ canceled: false, filePaths: [escolhida] })) as never
  }, pasta)
}

export async function abrirComProjeto(
  repo = criarRepo(),
  env: Record<string, string> = {}
): Promise<Aberto & { repo: Repo }> {
  const aberto = await abrir(undefined, {
    PEIXE_TAREFAS: mkdtempSync(join(tmpdir(), 'peixe-tarefas-')),
    ...env
  })
  await escolherNoDialogo(aberto.app, repo.pasta)
  await aberto.tela.getByRole('button', { name: 'Abrir uma pasta' }).click()
  await esperarShell(aberto.tela)
  return { ...aberto, repo }
}

export async function criarTarefa(tela: Page, nome: string): Promise<void> {
  await tela.keyboard.press('ControlOrMeta+n')
  await tela.getByLabel('Nome').fill(nome)
  await tela.getByRole('combobox', { name: /^Agente/ }).selectOption('')
  await tela.getByRole('button', { name: 'Criar tarefa' }).click()
  await tela.getByRole('dialog').waitFor({ state: 'detached' })
}
