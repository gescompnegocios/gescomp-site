import { FormularioTrocarSenha } from '@/features/auth/FormularioTrocarSenha'
import { useSessao } from '@/features/auth/sessao-contexto'
import { useTituloDaPagina } from '@/hooks/useTituloDaPagina'
import { SkeletonTexto } from '@/components/ui/Skeleton'

/** "Meus dados" do painel: quem está logada e a troca de senha. */
export function PaginaPainelMeusDados() {
  useTituloDaPagina('Meus dados')
  const { perfil, carregando } = useSessao()
  return (
    <div className="min-w-0 max-w-3xl">
      <header className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
        <div className="min-w-0">
          <h1 className="text-h2">Meus dados</h1>
          <p className="mt-1 text-sm text-texto-2">Dados da sua conta e senha de acesso.</p>
        </div>
      </header>

      <section
        aria-labelledby="titulo-conta"
        className="mt-6 min-w-0 rounded-card border border-linha bg-superficie p-4 sm:p-6"
      >
        <h2 id="titulo-conta" className="text-h3">
          Conta
        </h2>
        {carregando ? (
          <div className="mt-4">
            <SkeletonTexto linhas={2} />
          </div>
        ) : (
          <dl className="mt-4 grid gap-x-8 gap-y-2 sm:grid-cols-[8rem_minmax(0,1fr)]">
            <dt className="text-texto-2">Nome</dt>
            <dd className="font-semibold break-words">{perfil?.nome || 'Não informado'}</dd>
            <dt className="text-texto-2">E-mail</dt>
            <dd className="font-semibold break-all">{perfil?.email || 'Não informado'}</dd>
          </dl>
        )}
      </section>

      <section
        aria-labelledby="titulo-senha"
        className="mt-6 min-w-0 rounded-card border border-linha bg-superficie p-4 sm:p-6"
      >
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
