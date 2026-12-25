import { clsx, type ClassValue } from 'clsx'
import { Check } from 'lucide-react'
import { ContextMenu, Dialog, DropdownMenu, Tooltip } from 'radix-ui'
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

export function Menu({
  gatilho,
  aoAbrir,
  children
}: {
  gatilho: ReactNode
  aoAbrir?: () => void
  children: ReactNode
}) {
  return (
    <DropdownMenu.Root onOpenChange={(aberto) => aberto && aoAbrir?.()}>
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

export function Item({
  atalho,
  perigo,
  children,
  ...resto
}: ComponentProps<typeof DropdownMenu.Item> & { atalho?: string; perigo?: boolean }) {
  return (
    <DropdownMenu.Item
      className={cx(classeItem, perigo && 'text-perigo [&_svg]:text-perigo')}
      {...resto}
    >
      {children}
      {atalho && <span className="ml-auto pl-6 text-xs text-fraco">{atalho}</span>}
    </DropdownMenu.Item>
  )
}
export const Separador = () => <DropdownMenu.Separator className="my-1 h-px bg-linha" />

/** As mesmas opções no botão direito e no menu de três pontos. */
export function MenuDeContexto({ itens, children }: { itens: ReactNode; children: ReactNode }) {
  return (
    <ContextMenu.Root>
      <ContextMenu.Trigger asChild>{children}</ContextMenu.Trigger>
      <ContextMenu.Portal>
        <ContextMenu.Content className={classeMenu} collisionPadding={8}>
          {itens}
        </ContextMenu.Content>
      </ContextMenu.Portal>
    </ContextMenu.Root>
  )
}
export function ItemDeContexto({
  atalho,
  perigo,
  children,
  ...resto
}: ComponentProps<typeof ContextMenu.Item> & { atalho?: string; perigo?: boolean }) {
  return (
    <ContextMenu.Item
      className={cx(classeItem, perigo && 'text-perigo [&_svg]:text-perigo')}
      {...resto}
    >
      {children}
      {atalho && <span className="ml-auto pl-6 text-xs text-fraco">{atalho}</span>}
    </ContextMenu.Item>
  )
}
export const SeparadorDeContexto = () => <ContextMenu.Separator className="my-1 h-px bg-linha" />

export function Janela(p: {
  titulo: string
  descricao?: ReactNode
  aoFechar: () => void
  children: ReactNode
  className?: string
}) {
  return (
    <Dialog.Root open onOpenChange={(aberta) => !aberta && p.aoFechar()}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-black/45" />
        <Dialog.Content
          {...(p.descricao ? {} : { 'aria-describedby': undefined })}
          className={cx(
            'fixed top-[18%] left-1/2 z-40 flex max-h-[70vh] w-[440px] max-w-[92vw] -translate-x-1/2 flex-col gap-3 overflow-y-auto rounded-xl border bg-flutuante p-5 shadow-2xl outline-none',
            p.className
          )}
        >
          <Dialog.Title className="text-[15px] font-semibold">{p.titulo}</Dialog.Title>
          {p.descricao && (
            <Dialog.Description className="text-fraco">{p.descricao}</Dialog.Description>
          )}
          {p.children}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}

export const classeCampo =
  'h-8 w-full rounded-md border bg-fundo px-2.5 outline-none select-text placeholder:text-fraco focus-visible:ring-2 focus-visible:ring-foco/50'

export function Campo({ rotulo, children }: { rotulo: string; children: ReactNode }) {
  return (
    <label className="flex flex-col gap-1">
      <span className="text-xs text-fraco">{rotulo}</span>
      {children}
    </label>
  )
}

/** Faixa fina que se arrasta para mudar um tamanho. */
export function Alca(p: {
  direcao: 'lado' | 'baixo'
  aoArrastar: (evento: PointerEvent) => void
  aoSoltar?: () => void
  className?: string
}) {
  return (
    <div
      role="separator"
      aria-orientation={p.direcao === 'lado' ? 'vertical' : 'horizontal'}
      onPointerDown={(e) => {
        const alca = e.currentTarget
        alca.setPointerCapture(e.pointerId)
        // Uma página embutida engoliria o mouse ao passar por cima dela.
        document.body.classList.add('arrastando')
        const mover = (m: PointerEvent) => p.aoArrastar(m)
        alca.addEventListener('pointermove', mover)
        alca.addEventListener(
          'lostpointercapture',
          () => {
            alca.removeEventListener('pointermove', mover)
            document.body.classList.remove('arrastando')
            p.aoSoltar?.()
          },
          { once: true }
        )
      }}
      className={cx(
        'relative z-10 shrink-0 after:absolute hover:after:bg-foco/40 active:after:bg-foco/60',
        p.direcao === 'lado'
          ? 'w-px cursor-col-resize after:inset-y-0 after:-left-[3px] after:w-[7px]'
          : 'h-px cursor-row-resize after:inset-x-0 after:-top-[3px] after:h-[7px]',
        p.className
      )}
    />
  )
}
