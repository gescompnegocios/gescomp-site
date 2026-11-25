import { zodResolver } from '@hookform/resolvers/zod'
import { useEffect, useRef, useState } from 'react'
import { useForm } from 'react-hook-form'
import { Link } from 'react-router-dom'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { ROTAS } from '@/config/rotas'
import { AUTH_SIMULADA } from '@/features/auth/cliente'
import { erroVisivelDaRecuperacao } from '@/features/auth/erros'
import {
  esquemaEsqueciSenha,
  normalizarEmail,
  type FormularioEsqueciSenha,
} from '@/features/auth/validacao'
import { useSessao } from '@/features/auth/sessao-contexto'
import { useTituloDaPagina } from '@/hooks/useTituloDaPagina'

export function PaginaEsqueciSenha() {
  useTituloDaPagina('Esqueci a senha')
  const { recuperarSenha } = useSessao()
  const [enviado, setEnviado] = useState(false)
  const [erroGeral, setErroGeral] = useState<string | null>(null)
  const tituloRef = useRef<HTMLHeadingElement>(null)

  const form = useForm<FormularioEsqueciSenha>({
    resolver: zodResolver(esquemaEsqueciSenha),
    defaultValues: { email: '' },
    mode: 'onTouched',
  })
  const { errors, isSubmitting } = form.formState

  // Ao trocar o formulário pela confirmação, o foco vai para o título (leitores de tela anunciam).
  useEffect(() => {
    if (enviado) tituloRef.current?.focus()
  }, [enviado])

  async function enviar(valores: FormularioEsqueciSenha) {
    setErroGeral(null)
    try {
      await recuperarSenha(normalizarEmail(valores.email))
      setEnviado(true)
    } catch (e) {
      // Só falha de conexão e excesso de pedidos aparecem; qualquer outro erro vira a resposta
      // neutra, para a tela nunca revelar se o e-mail tem cadastro.
      const visivel = erroVisivelDaRecuperacao(e)
      if (visivel) setErroGeral(visivel.message)
      else setEnviado(true)
    }
  }

  return (
    <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_28rem] lg:gap-20">
      <div className="max-w-xl border-l-4 border-laranja pl-5 sm:pl-7 lg:self-start">
        <h1 ref={tituloRef} tabIndex={-1} className="text-h1 outline-none">
          {enviado ? 'Confira seu e-mail' : 'Esqueci a senha'}
        </h1>
        <p className="mt-4 text-lg text-texto-2">
          {enviado
            ? 'Se esse e-mail tiver cadastro, enviamos um link para você criar uma nova senha. Ele pode demorar alguns minutos; olhe também a caixa de spam.'
            : 'Informe o e-mail do seu cadastro. Enviaremos um link para você criar uma nova senha.'}
        </p>
      </div>

      <div>
        {enviado ? (
          <div className="flex flex-col items-start gap-2" role="status">
            <p className="text-texto-2">
              O link vale por tempo limitado e só pode ser usado uma vez.
            </p>
            <Button
              variante="texto"
              className="-ml-3"
              onClick={() => {
                setEnviado(false)
                form.reset()
              }}
            >
              Usar outro e-mail
            </Button>
            {AUTH_SIMULADA ? (
              <Link
                to={`${ROTAS.redefinirSenha}?simulado=1`}
                className="inline-flex min-h-12 items-center"
              >
                Abrir o link do e-mail (simulação)
              </Link>
            ) : null}
            <Link to={ROTAS.entrar} className="inline-flex min-h-12 items-center">
              Voltar para entrar
            </Link>
          </div>
        ) : (
          <form
            noValidate
            onSubmit={form.handleSubmit(enviar)}
            className="flex flex-col gap-6"
            aria-label="Pedir nova senha"
          >
            <Input
              rotulo="E-mail"
              type="email"
              inputMode="email"
              autoComplete="email"
              autoCapitalize="none"
              spellCheck={false}
              required
              erro={errors.email?.message}
              {...form.register('email')}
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
              {isSubmitting ? 'Enviando...' : 'Enviar link'}
            </Button>

            <Link to={ROTAS.entrar} className="inline-flex min-h-12 items-center">
              Voltar para entrar
            </Link>
          </form>
        )}
      </div>
    </div>
  )
}
