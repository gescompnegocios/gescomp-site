import { zodResolver } from '@hookform/resolvers/zod'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { Button } from '@/components/ui/Button'
import { useAvisos } from '@/components/ui/toast-contexto'
import { CampoDeSenha } from './CampoDeSenha'
import { useSessao } from './sessao-contexto'
import {
  AJUDA_DA_SENHA,
  esquemaTrocarSenha,
  type FormularioTrocarSenha as Valores,
} from './validacao'

/** Troca de senha de quem já está logado: pede a senha atual, a nova e a confirmação. */
export function FormularioTrocarSenha() {
  const { trocarSenha } = useSessao()
  const { mostrar } = useAvisos()
  const [erroGeral, setErroGeral] = useState<string | null>(null)

  const form = useForm<Valores>({
    resolver: zodResolver(esquemaTrocarSenha),
    defaultValues: { senhaAtual: '', senha: '', confirmacao: '' },
    mode: 'onTouched',
  })
  const { errors, isSubmitting } = form.formState

  async function enviar(valores: Valores) {
    setErroGeral(null)
    try {
      await trocarSenha(valores.senhaAtual, valores.senha)
    } catch (e) {
      setErroGeral(e instanceof Error ? e.message : 'Não foi possível trocar a senha agora.')
      return
    }
    form.reset()
    mostrar({
      titulo: 'Senha alterada',
      descricao: 'Use a nova senha nos próximos acessos.',
      tipo: 'sucesso',
    })
  }

  return (
    <form
      noValidate
      onSubmit={form.handleSubmit(enviar)}
      className="flex max-w-md flex-col gap-6"
      aria-label="Trocar senha"
    >
      <CampoDeSenha
        rotulo="Senha atual"
        autoComplete="current-password"
        required
        erro={errors.senhaAtual?.message}
        {...form.register('senhaAtual')}
      />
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

      <div>
        <Button type="submit" carregando={isSubmitting}>
          {isSubmitting ? 'Salvando...' : 'Salvar nova senha'}
        </Button>
      </div>
    </form>
  )
}
