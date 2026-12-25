import { memo } from 'react'
import Markdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import { mostrarErro } from '../estado'
import { pedir } from '../lib/sistema'

const partes = {
  a: ({ href, children }: { href?: string; children?: React.ReactNode }) => (
    <a
      href={href}
      onClick={(e) => {
        e.preventDefault()
        if (href && /^[a-z]+:/i.test(href)) {
          pedir('link:abrir', { endereco: href }).catch(mostrarErro)
        }
      }}
    >
      {children}
    </a>
  )
}
const plugins = [remarkGfm]

/** Markdown sem HTML: o texto vem de arquivos e de agentes, e não pode virar página. */
export const Texto = memo(({ texto }: { texto: string }) => (
  <Markdown remarkPlugins={plugins} components={partes}>
    {texto}
  </Markdown>
))
