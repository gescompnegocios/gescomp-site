import { Link } from 'react-router-dom'
import { PaginaLegal } from '@/components/PaginaLegal'
import { PRIVACIDADE } from '@/config/textos'
import { ROTAS } from '@/config/rotas'

export function PaginaPrivacidade() {
  return (
    <>
      <PaginaLegal documento={PRIVACIDADE} />
      <p className="mt-8 max-w-prose text-lg">
        Quer ver, corrigir ou excluir seus dados?{' '}
        <Link to={ROTAS.seusDireitos}>Veja seus direitos e faça seu pedido</Link>.
      </p>
    </>
  )
}
