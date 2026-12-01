import { zodResolver } from '@hookform/resolvers/zod'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { Link, Navigate, useLocation, useSearchParams } from 'react-router-dom'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { SkeletonTexto } from '@/components/ui/Skeleton'
import { ROTAS } from '@/config/rotas'
import { CampoDeSenha } from '@/features/auth/CampoDeSenha'
import { AvisoDeSimulacao } from '@/features/auth/AvisoDeSimulacao'
import { decidirTelaDeLogin } from '@/features/auth/guardas'
import { destinoDoLogin } from '@/features/auth/redirecionamento'
import { useSessao } from '@/features/auth/sessao-contexto'
import { esquemaDeLogin, normalizarEmail, type FormularioDeLogin } from '@/features/auth/validacao'
import { useTituloDaPagina } from '@/hooks/useTituloDaPagina'

export function PaginaEntrar() {
  useTituloDaPagina('Entrar')
  const { estado, entrar } = useSessao()
  const [parametros] = useSearchParams()
  const voltar = parametros.get('voltar')
  const { state } = useLocation() as { state: { saiu?: boolean } | null }
  const [erroGeral, setErroGeral] = useState<string | null>(null)

  const form = useForm<FormularioDeLogin>({
    resolver: zodResolver(esquemaDeLogin),
    defaultValues: { email: '', senha: '' },
    mode: 'onTouched',
  })
  const { errors, isSubmitting } = form.formState

  // Com sessão aberta (inclusive logo depois do login) a pessoa vai para a própria área; `voltar` só
  // vale se for um caminho interno seguro e da área do papel dela.
  const decisao = decidirTelaDeLogin(estado, (papel) => destinoDoLogin(papel, voltar))
  if (decisao.tipo === 'redirecionar') return <Navigate to={decisao.para} replace />

  async function enviar(valores: FormularioDeLogin) {
    setErroGeral(null)
    const resultado = await entrar(normalizarEmail(valores.email), valores.senha)
    if (!resultado.ok) {
      setErroGeral(resultado.erro.message)
      form.resetField('senha')
      form.setFocus('senha')
    }
  }

  return (
    <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_28rem] lg:gap-20">
      <div className="max-w-xl border-l-4 border-laranja pl-5 sm:pl-7 lg:self-start">
        <h1 className="text-h1">Entrar</h1>
        <p className="hidden sm:block mt-4 text-lg text-texto-2">
          Use o e-mail e a senha que você cadastrou para acessar a sua área na GESCOMP Ensina.
        </p>
        {estado.tipo === 'sem-sessao' && estado.motivo === 'expirou' ? (
          <p role="status" className="mt-6 font-semibold text-texto">
            Sua sessão foi encerrada por segurança. Entre de novo para continuar.
          </p>
        ) : state?.saiu ? (
          <p role="status" className="mt-6 font-semibold text-sucesso">
            Você saiu da sua conta.
          </p>
        ) : null}
      </div>

      <div>
        {decisao.tipo === 'carregando' ? (
          <SkeletonTexto linhas={5} />
        ) : (
          <form
            noValidate
            onSubmit={form.handleSubmit(enviar)}
            className="flex flex-col gap-6"
            aria-label="Entrar"
          >
            <Input
              rotulo="E-mail"
              type="email"
              inputMode="email"
              autoComplete="username"
              autoCapitalize="none"
              spellCheck={false}
              required
              erro={errors.email?.message}
              {...form.register('email')}
            />
            <CampoDeSenha
              rotulo="Senha"
              autoComplete="current-password"
              required
              erro={errors.senha?.message}
              {...form.register('senha')}
            />

            {erroGeral ? (
              <p
                role="alert"
                className="border-l-4 border-erro bg-erro-fundo px-4 py-3 font-semibold text-erro"
              >
                {erroGeral}
              </p>
            ) : null}

            <Button type="submit" tamanho="grande" carregando={isSubmitting} className="w-full">
              {isSubmitting ? 'Entrando...' : 'Entrar'}
            </Button>

            <Link to={ROTAS.esqueciSenha} className="inline-flex min-h-12 items-center">
              Esqueci a senha
            </Link>
          </form>
        )}
        <AvisoDeSimulacao />
      </div>
    </div>
  )
}
