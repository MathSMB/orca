import { clsx, type ClassValue } from 'clsx'
import { Check } from 'lucide-react'
import { DropdownMenu, Tooltip } from 'radix-ui'
import type { ComponentProps, ReactNode } from 'react'
import { twMerge } from 'tailwind-merge'

export const cx = (...classes: ClassValue[]) => twMerge(clsx(classes))

export function Dica({ texto, children }: { texto: ReactNode; children: ReactNode }) {
  return (
    <Tooltip.Root>
      <Tooltip.Trigger asChild>{children}</Tooltip.Trigger>
      <Tooltip.Portal>
        <Tooltip.Content
          sideOffset={6}
          collisionPadding={8}
          className="z-50 rounded-md border bg-flutuante px-2 py-1 text-xs shadow-sm"
        >
          {texto}
        </Tooltip.Content>
      </Tooltip.Portal>
    </Tooltip.Root>
  )
}

/** Botão só com ícone. O nome é obrigatório: vira a dica e o que o leitor de tela diz. */
export function BotaoIcone({
  nome,
  className,
  ...resto
}: ComponentProps<'button'> & { nome: string }) {
  return (
    <Dica texto={nome}>
      <button
        type="button"
        aria-label={nome}
        className={cx(
          'grid size-7 shrink-0 place-items-center rounded-md text-fraco hover:bg-passar hover:text-texto disabled:opacity-40 [&_svg]:size-4',
          className
        )}
        {...resto}
      />
    </Dica>
  )
}

export function Botao({
  tom = 'principal',
  className,
  ...resto
}: ComponentProps<'button'> & { tom?: 'principal' | 'discreto' | 'perigo' }) {
  return (
    <button
      type="button"
      className={cx(
        'inline-flex h-7 shrink-0 items-center justify-center gap-1.5 rounded-md px-3 font-medium whitespace-nowrap disabled:opacity-45 [&_svg]:size-3.5',
        tom === 'principal' && 'bg-botao text-no-botao enabled:hover:opacity-90',
        tom === 'discreto' && 'border enabled:hover:bg-passar',
        tom === 'perigo' && 'border border-perigo/40 text-perigo enabled:hover:bg-perigo/10',
        className
      )}
      {...resto}
    />
  )
}

export const classeMenu = 'z-50 min-w-44 rounded-lg border bg-flutuante p-1 shadow-lg outline-none'
export const classeItem =
  'flex h-7 items-center gap-2 rounded-md px-2 outline-none data-[disabled]:opacity-45 data-[highlighted]:bg-ativo [&_svg]:size-3.5 [&_svg]:text-fraco'

export function Menu({ gatilho, children }: { gatilho: ReactNode; children: ReactNode }) {
  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger asChild>{gatilho}</DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content className={classeMenu} sideOffset={4} collisionPadding={8}>
          {children}
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  )
}

export function Escolha<T extends string>(p: {
  titulo: string
  valor: T
  opcoes: { valor: T; nome: string }[]
  aoEscolher: (valor: T) => void
}) {
  return (
    <DropdownMenu.RadioGroup value={p.valor} onValueChange={(v) => p.aoEscolher(v as T)}>
      <DropdownMenu.Label className="px-2 py-1 text-xs text-fraco">{p.titulo}</DropdownMenu.Label>
      {p.opcoes.map((o) => (
        <DropdownMenu.RadioItem key={o.valor} value={o.valor} className={classeItem}>
          <span className="flex-1">{o.nome}</span>
          <DropdownMenu.ItemIndicator>
            <Check />
          </DropdownMenu.ItemIndicator>
        </DropdownMenu.RadioItem>
      ))}
    </DropdownMenu.RadioGroup>
  )
}
