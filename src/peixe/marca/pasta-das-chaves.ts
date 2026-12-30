import { homedir } from 'node:os'
import { join } from 'node:path'
import { PASTA_DAS_CHAVES } from '../marca/marca'

export function pastaDasChaves(...partes: string[]): string {
  return join(homedir(), PASTA_DAS_CHAVES, ...partes)
}
