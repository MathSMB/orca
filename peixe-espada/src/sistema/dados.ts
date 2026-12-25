import { DatabaseSync } from 'node:sqlite'
import { esquemaConfig, type Config } from '../comum/contrato'

/** Cada item leva o banco de uma versão à seguinte. Nunca edite um já publicado: acrescente. */
const migracoes = [
  `CREATE TABLE valores (chave TEXT PRIMARY KEY, valor TEXT NOT NULL) STRICT;`,
  `CREATE TABLE projetos (
     id TEXT PRIMARY KEY,
     nome TEXT NOT NULL,
     caminho TEXT NOT NULL UNIQUE,
     git INTEGER NOT NULL,
     preparar TEXT NOT NULL DEFAULT ''
   ) STRICT;
   CREATE TABLE tarefas (
     id TEXT PRIMARY KEY,
     projeto_id TEXT NOT NULL REFERENCES projetos(id) ON DELETE CASCADE,
     nome TEXT NOT NULL,
     ramo TEXT,
     base TEXT,
     caminho TEXT NOT NULL,
     principal INTEGER NOT NULL DEFAULT 0,
     fixada INTEGER NOT NULL DEFAULT 0,
     criada_em INTEGER NOT NULL
   ) STRICT;`,
  `ALTER TABLE tarefas ADD COLUMN dormindo INTEGER NOT NULL DEFAULT 0;`
]

export class Dados {
  readonly banco: DatabaseSync

  constructor(arquivo: string) {
    this.banco = new DatabaseSync(arquivo)
    this.banco.exec('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;')
    const { user_version } = this.banco.prepare('PRAGMA user_version').get() as {
      user_version: number
    }
    migracoes.slice(user_version).forEach((sql, i) => {
      this.banco.exec(`BEGIN; ${sql} PRAGMA user_version = ${user_version + i + 1}; COMMIT;`)
    })
  }

  ler(chave: string): unknown {
    const linha = this.banco.prepare('SELECT valor FROM valores WHERE chave = ?').get(chave)
    try {
      return linha ? JSON.parse(linha.valor as string) : undefined
    } catch {
      return undefined
    }
  }

  gravar(chave: string, valor: unknown): void {
    this.banco
      .prepare('INSERT INTO valores VALUES (?, ?) ON CONFLICT DO UPDATE SET valor = excluded.valor')
      .run(chave, JSON.stringify(valor))
  }

  /** Apaga telas e rascunhos de abas e tarefas que não existem mais. */
  limparSobras(tarefas: string[], abas: string[]): void {
    const vivas = new Set([...tarefas, ...abas])
    const chaves = this.banco
      .prepare("SELECT chave FROM valores WHERE chave LIKE 'tela:%' OR chave LIKE 'rascunho:%'")
      .all() as { chave: string }[]
    for (const { chave } of chaves) {
      if (!vivas.has(chave.split(':')[1]!)) {
        this.apagar(chave)
      }
    }
  }

  apagar(chave: string): void {
    this.banco.prepare('DELETE FROM valores WHERE chave = ?').run(chave)
  }

  config(): Config {
    const guardada = this.ler('config')
    const lida = esquemaConfig.safeParse(guardada ?? {})
    return lida.success ? lida.data : esquemaConfig.parse({})
  }

  fechar(): void {
    this.banco.close()
  }
}
