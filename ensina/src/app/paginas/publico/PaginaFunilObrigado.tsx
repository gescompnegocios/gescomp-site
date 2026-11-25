import { ArrowUpRight, MessageCircle } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Navigate } from 'react-router-dom'
import { BotaoLinkExterno } from '@/components/ui/Button'
import { SITE_PRINCIPAL_URL } from '@/config/ambiente'
import { INSTAGRAM_URL, TEXTOS_DO_RESULTADO } from '@/config/funil'
import { ROTAS } from '@/config/rotas'
import { lerResultado } from '@/features/funil/armazenamento'
import { pixel } from '@/lib/pixel'

/**
 * Resultado do funil, em duas versões. Os dados vêm do `sessionStorage` (gravados ao enviar).
 * Quem chega sem ter respondido volta ao funil.
 */
export function PaginaFunilObrigado() {
  const [resultado] = useState(() => lerResultado())
  const tituloRef = useRef<HTMLHeadingElement>(null)

  useEffect(() => {
    tituloRef.current?.focus()
  }, [])

  if (!resultado) return <Navigate to={ROTAS.funil} replace />

  const { qualificado, codigo, whatsapp_url: linkDoWhatsApp, primeiro_nome: nome } = resultado
  const textos = qualificado ? TEXTOS_DO_RESULTADO.qualificado : TEXTOS_DO_RESULTADO.naoQualificado

  return (
    <div className="grid gap-8 lg:grid-cols-[17rem_1fr] lg:gap-20">
      <aside>
        <p className="text-base font-semibold text-texto-2">
          {qualificado ? 'Seu código' : 'Respostas recebidas'}
        </p>
        {qualificado ? (
          <p className="mt-1 font-titulo text-3xl font-bold tracking-wide text-petroleo-escuro">
            {codigo}
          </p>
        ) : null}
      </aside>

      <section className="max-w-2xl">
        <h1 ref={tituloRef} tabIndex={-1} className="text-h1 outline-none">
          {textos.titulo(nome)}
        </h1>
        <p className="mt-6 max-w-prose text-lg text-texto-2">{textos.texto}</p>

        {qualificado ? (
          linkDoWhatsApp ? (
            <BotaoLinkExterno
              href={linkDoWhatsApp}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => pixel.contato()}
              tamanho="grande"
              className="mt-10 w-full sm:w-auto"
            >
              <MessageCircle className="size-5" aria-hidden="true" />
              {TEXTOS_DO_RESULTADO.qualificado.botao}
              <span className="sr-only"> (abre em uma nova aba)</span>
            </BotaoLinkExterno>
          ) : (
            <p className="mt-10 text-lg font-semibold">
              Não conseguimos montar o botão agora. Cite o código {codigo} ao falar com a Gabriela.
            </p>
          )
        ) : (
          <div className="mt-10 flex flex-col gap-3 sm:flex-row">
            <BotaoLinkExterno
              href={INSTAGRAM_URL}
              target="_blank"
              rel="noopener noreferrer"
              variante="secundario"
              tamanho="grande"
            >
              {TEXTOS_DO_RESULTADO.naoQualificado.botaoInstagram}
              <ArrowUpRight className="size-5" aria-hidden="true" />
              <span className="sr-only"> (abre em uma nova aba)</span>
            </BotaoLinkExterno>
            <BotaoLinkExterno href={SITE_PRINCIPAL_URL} variante="contorno" tamanho="grande">
              {TEXTOS_DO_RESULTADO.naoQualificado.botaoSite}
            </BotaoLinkExterno>
          </div>
        )}
      </section>
    </div>
  )
}
