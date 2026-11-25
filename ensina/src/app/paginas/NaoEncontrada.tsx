import { BotaoLink } from '@/components/ui/Button'
import { EmptyState } from '@/components/ui/EmptyState'
import { useTituloDaPagina } from '@/hooks/useTituloDaPagina'
import { ROTAS } from '@/config/rotas'

export function NaoEncontrada() {
  useTituloDaPagina('Página não encontrada')
  return (
    <div>
      <h1 className="text-h1">Página não encontrada</h1>
      <EmptyState
        className="mt-6"
        titulo="Não achamos o endereço que você abriu."
        descricao="Ele pode ter sido digitado errado ou não existir mais."
        acao={<BotaoLink to={ROTAS.inicio}>Voltar ao início</BotaoLink>}
      />
    </div>
  )
}
