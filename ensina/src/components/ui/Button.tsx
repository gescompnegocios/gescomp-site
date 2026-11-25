import { Loader2 } from 'lucide-react'
import type { ComponentProps } from 'react'
import { Link, type LinkProps } from 'react-router-dom'
import { classesDoBotao, type TamanhoDeBotao, type VarianteDeBotao } from './botao-classes'

type PropsDoBotao = ComponentProps<'button'> & {
  variante?: VarianteDeBotao
  tamanho?: TamanhoDeBotao
  /** Mostra um indicador e bloqueia novos cliques enquanto o pedido está em andamento. */
  carregando?: boolean
}

export function Button({
  variante = 'primario',
  tamanho = 'normal',
  carregando = false,
  className,
  disabled,
  children,
  type = 'button',
  ...resto
}: PropsDoBotao) {
  return (
    <button
      type={type}
      className={classesDoBotao(variante, tamanho, className)}
      disabled={disabled || carregando}
      aria-busy={carregando || undefined}
      {...resto}
    >
      {carregando ? (
        <Loader2 className="size-5 animate-spin motion-reduce:animate-none" aria-hidden="true" />
      ) : null}
      {children}
    </button>
  )
}

type PropsDoLinkBotao = LinkProps & {
  variante?: VarianteDeBotao
  tamanho?: TamanhoDeBotao
}

/** Link interno do app com a aparência de botão. */
export function BotaoLink({
  variante = 'primario',
  tamanho = 'normal',
  className,
  ...resto
}: PropsDoLinkBotao) {
  return <Link className={classesDoBotao(variante, tamanho, className)} {...resto} />
}

type PropsDoLinkExterno = ComponentProps<'a'> & {
  variante?: VarianteDeBotao
  tamanho?: TamanhoDeBotao
}

/** Link para fora do app (site principal, WhatsApp) com a aparência de botão. */
export function BotaoLinkExterno({
  variante = 'primario',
  tamanho = 'normal',
  className,
  ...resto
}: PropsDoLinkExterno) {
  return <a className={classesDoBotao(variante, tamanho, className)} {...resto} />
}
