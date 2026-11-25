import { AvisoLegal } from '@/components/AvisoLegal'
import { PaginaVazia } from '@/components/PaginaVazia'

export function PaginaCadastro() {
  return (
    <>
      <PaginaVazia titulo="Cadastro do aluno" />
      {/* Tarefa do cadastro: manter o aviso junto do aceite das regras e da privacidade. */}
      <AvisoLegal contexto="cadastro" className="mt-10" />
    </>
  )
}
