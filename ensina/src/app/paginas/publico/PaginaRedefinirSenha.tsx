import { zodResolver } from '@hookform/resolvers/zod'
import { useEffect, useState } from 'react'
import { useForm } from 'react-hook-form'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { Button, BotaoLink } from '@/components/ui/Button'
import { SkeletonTexto } from '@/components/ui/Skeleton'
import { useAvisos } from '@/components/ui/toast-contexto'
import { ROTAS } from '@/config/rotas'
import { ErroApiAuth } from '@/features/auth/api'
import { CampoDeSenha } from '@/features/auth/CampoDeSenha'
import { AUTH_SIMULADA } from '@/features/auth/cliente'
import { erroDoLinkNaUrl, MENSAGENS, veioDoLinkDeRecuperacao } from '@/features/auth/erros'
import { rotaInicialDoPapel } from '@/features/auth/redirecionamento'
import { useSessao } from '@/features/auth/sessao-contexto'
import {
  AJUDA_DA_SENHA,
  esquemaRedefinirSenha,
  type FormularioRedefinirSenha,
} from '@/features/auth/validacao'
import { useTituloDaPagina } from '@/hooks/useTituloDaPagina'

type Etapa = 'verificando' | 'formulario' | 'link-invalido'

/** Painel para quem chegou sem link válido (vencido, já usado ou aberto direto, sem e-mail). */
function LinkInvalido({ texto }: { texto: string }) {
  return (
    <div className="flex flex-col items-start gap-4" role="alert">
      <p className="text-lg">{texto}</p>
      <BotaoLink to={ROTAS.esqueciSenha}>Pedir novo link</BotaoLink>
      <Link to={ROTAS.entrar} className="inline-flex min-h-12 items-center">
        Voltar para entrar
      </Link>
    </div>
  )
}

export function PaginaRedefinirSenha() {
  useTituloDaPagina('Nova senha')
  const { estado, definirNovaSenha, abrirLinkDeRecuperacaoSimulado } = useSessao()
  const { mostrar } = useAvisos()
  const navegar = useNavigate()
  const { hash, search } = useLocation()

  // Lidos só na primeira renderização: depois o supabase-js limpa o endereço do navegador.
  const [erroNoLink] = useState(() => erroDoLinkNaUrl(hash, search))
  const [simulado] = useState(
    () => AUTH_SIMULADA && new URLSearchParams(search).get('simulado') === '1',
  )
  const [veioDoLink] = useState(() => simulado || veioDoLinkDeRecuperacao(hash, search))
  const [simulacaoPronta, setSimulacaoPronta] = useState(!simulado)
  const [simulacaoFalhou, setSimulacaoFalhou] = useState(false)
  const [erroGeral, setErroGeral] = useState<string | null>(null)
  const [vencido, setVencido] = useState(false)

  useEffect(() => {
    if (!simulado) return
    let ativo = true
    void abrirLinkDeRecuperacaoSimulado().then((ok) => {
      if (!ativo) return
      setSimulacaoFalhou(!ok)
      setSimulacaoPronta(true)
    })
    return () => {
      ativo = false
    }
  }, [simulado, abrirLinkDeRecuperacaoSimulado])

  const form = useForm<FormularioRedefinirSenha>({
    resolver: zodResolver(esquemaRedefinirSenha),
    defaultValues: { senha: '', confirmacao: '' },
    mode: 'onTouched',
  })
  const { errors, isSubmitting } = form.formState

  let etapa: Etapa
  if (erroNoLink || vencido || simulacaoFalhou || !veioDoLink) etapa = 'link-invalido'
  else if (!simulacaoPronta || estado.tipo === 'carregando') etapa = 'verificando'
  else if (estado.tipo === 'autenticado' || estado.tipo === 'perfil-indisponivel')
    etapa = 'formulario'
  else etapa = 'link-invalido'

  async function enviar(valores: FormularioRedefinirSenha) {
    setErroGeral(null)
    try {
      await definirNovaSenha(valores.senha)
    } catch (e) {
      if (e instanceof ErroApiAuth && (e.codigo === 'link_expirado' || e.codigo === 'sem_sessao')) {
        setVencido(true)
      } else {
        setErroGeral(e instanceof Error ? e.message : MENSAGENS.desconhecido)
      }
      return
    }
    mostrar({
      titulo: 'Senha alterada',
      descricao: 'Use a nova senha nos próximos acessos.',
      tipo: 'sucesso',
    })
    navegar(
      estado.tipo === 'autenticado' ? rotaInicialDoPapel(estado.perfil.papel) : ROTAS.entrar,
      {
        replace: true,
      },
    )
  }

  const textoDoLinkInvalido =
    erroNoLink || vencido || simulacaoFalhou || veioDoLink
      ? MENSAGENS.link_expirado
      : 'Para criar uma nova senha, use o link que enviamos por e-mail. Se ainda não pediu, peça um novo link.'

  return (
    <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_28rem] lg:gap-20">
      <div className="max-w-xl border-l-4 border-laranja pl-5 sm:pl-7 lg:self-start">
        <h1 className="text-h1">Criar nova senha</h1>
        <p className="mt-4 text-lg text-texto-2">
          Escolha uma senha que você não usa em outros lugares.
        </p>
      </div>

      <div>
        {etapa === 'verificando' ? <SkeletonTexto linhas={4} /> : null}
        {etapa === 'link-invalido' ? <LinkInvalido texto={textoDoLinkInvalido} /> : null}
        {etapa === 'formulario' ? (
          <form
            noValidate
            onSubmit={form.handleSubmit(enviar)}
            className="flex flex-col gap-6"
            aria-label="Criar nova senha"
          >
            <CampoDeSenha
              rotulo="Nova senha"
              ajuda={AJUDA_DA_SENHA}
              autoComplete="new-password"
              required
              erro={errors.senha?.message}
              {...form.register('senha')}
            />
            <CampoDeSenha
              rotulo="Repita a nova senha"
              autoComplete="new-password"
              required
              erro={errors.confirmacao?.message}
              {...form.register('confirmacao')}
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
              {isSubmitting ? 'Salvando...' : 'Salvar nova senha'}
            </Button>
          </form>
        ) : null}
      </div>
    </div>
  )
}
