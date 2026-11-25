import { FormularioTrocarSenha } from '@/features/auth/FormularioTrocarSenha'
import { useSessao } from '@/features/auth/sessao-contexto'
import { useTituloDaPagina } from '@/hooks/useTituloDaPagina'

/** "Meus dados" do painel: quem está logada e a troca de senha. */
export function PaginaPainelMeusDados() {
  useTituloDaPagina('Meus dados')
  const { perfil } = useSessao()
  return (
    <div className="max-w-3xl">
      <h1 className="text-h1">Meus dados</h1>

      <section aria-labelledby="titulo-conta" className="mt-10 border-t border-linha pt-8">
        <h2 id="titulo-conta" className="text-h3">
          Conta
        </h2>
        <dl className="mt-4 grid gap-x-8 gap-y-3 sm:grid-cols-[8rem_1fr]">
          <dt className="text-texto-2">Nome</dt>
          <dd className="font-semibold break-words">{perfil?.nome || 'Não informado'}</dd>
          <dt className="text-texto-2">E-mail</dt>
          <dd className="font-semibold break-all">{perfil?.email}</dd>
        </dl>
      </section>

      <section aria-labelledby="titulo-senha" className="mt-10 border-t border-linha pt-8">
        <h2 id="titulo-senha" className="text-h3">
          Trocar senha
        </h2>
        <p className="mt-2 mb-6 max-w-prose text-texto-2">
          Informe a senha atual e escolha uma nova. Depois de trocar, use a nova senha para entrar.
        </p>
        <FormularioTrocarSenha />
      </section>
    </div>
  )
}
