import { normalizarWhatsApp } from '@/lib/whatsapp'
import { useEffect, useState, type FormEvent } from 'react'
import { Button } from '@/components/ui/Button'
import { FormularioTrocarSenha } from '@/features/auth/FormularioTrocarSenha'
import { AUTH_SIMULADA, obterEstadoDoAlunoSimulado } from '@/features/auth/cliente'
import { useSessao } from '@/features/auth/sessao-contexto'
import { useTituloDaPagina } from '@/hooks/useTituloDaPagina'

type Dados = { nome: string; whatsapp: string; cidade: string; uf: string }
export function PaginaAlunoPerfil() {
  useTituloDaPagina('Meus dados')
  const { usuario, perfil, recarregarPerfil } = useSessao()
  const [dados, setDados] = useState<Dados | null>(null)
  const [ocupado, setOcupado] = useState(false)
  const [mensagem, setMensagem] = useState('')
  useEffect(() => {
    let ativo = true
    async function carregar() {
      if (!usuario) return
      if (AUTH_SIMULADA) {
        const { obterAlunosSimulados } = await obterEstadoDoAlunoSimulado()
        const a = obterAlunosSimulados().find(
          (x) => x.email.toLowerCase() === usuario.email.toLowerCase(),
        )
        if (!a) throw new Error()
        if (ativo)
          setDados({ nome: a.nome, whatsapp: a.whatsapp, cidade: a.cidade ?? '', uf: a.uf ?? '' })
      } else {
        const { obterSupabase } = await import('@/lib/supabase')
        const { data, error } = await obterSupabase()
          .from('alunos')
          .select('nome,whatsapp,cidade,uf')
          .eq('id', usuario.id)
          .single()
        if (error || !data) throw new Error()
        if (ativo)
          setDados({
            nome: data.nome,
            whatsapp: data.whatsapp,
            cidade: data.cidade ?? '',
            uf: data.uf ?? '',
          })
      }
    }
    void carregar().catch(() => {
      if (ativo)
        setMensagem(
          'Não foi possível carregar seus dados. Atualize a página para tentar novamente.',
        )
    })
    return () => {
      ativo = false
    }
  }, [usuario])
  async function salvar(e: FormEvent) {
    e.preventDefault()
    if (!usuario || !dados || ocupado) return
    setOcupado(true)
    setMensagem('')
    try {
      const whatsapp = normalizarWhatsApp(dados.whatsapp)
      const atual = {
        nome: dados.nome.trim(),
        whatsapp: whatsapp ?? '',
        cidade: dados.cidade.trim(),
        uf: dados.uf.trim().toUpperCase(),
      }
      if (!atual.nome || !atual.whatsapp || (atual.uf && !/^[A-Z]{2}$/.test(atual.uf)))
        throw new Error('Confira o nome, o WhatsApp e a sigla do estado.')
      if (AUTH_SIMULADA) {
        const { obterAlunosSimulados, salvarAlunosSimulados } = await obterEstadoDoAlunoSimulado()
        const alunos = obterAlunosSimulados()
        const indice = alunos.findIndex(
          (a) => a.email.toLowerCase() === usuario.email.toLowerCase(),
        )
        if (indice < 0) throw new Error('Não foi possível salvar seus dados.')
        alunos[indice] = { ...alunos[indice]!, ...atual }
        salvarAlunosSimulados(alunos)
      } else {
        const { obterSupabase } = await import('@/lib/supabase')
        const { error } = await obterSupabase()
          .from('alunos')
          .update({ ...atual, cidade: atual.cidade || null, uf: atual.uf || null })
          .eq('id', usuario.id)
          .select('id')
          .single()
        if (error) throw new Error('Não foi possível salvar seus dados. Tente novamente.')
      }
      setDados(atual)
      await recarregarPerfil()
      setMensagem('Dados salvos com sucesso.')
    } catch (erro) {
      setMensagem(erro instanceof Error ? erro.message : 'Não foi possível salvar seus dados.')
    } finally {
      setOcupado(false)
    }
  }
  return (
    <div className="max-w-3xl">
      <h1 className="text-h1">Meus dados</h1>
      <p className="mt-2 text-texto-2">Mantenha seus dados de contato atualizados.</p>
      <section className="mt-10 border-t border-linha pt-8" aria-labelledby="conta">
        <h2 id="conta" className="text-h3">
          Conta
        </h2>
        <p className="mt-3 break-all">E-mail: {perfil?.email}</p>
        <p className="mt-1 text-sm text-texto-2">Para alterar seu e-mail, fale com a GESCOMP.</p>
        {mensagem && (
          <p role="status" className="mt-4">
            {mensagem}
          </p>
        )}
        {dados && (
          <form onSubmit={salvar} className="mt-6 grid gap-4">
            <label>
              Nome
              <input
                required
                maxLength={120}
                className="mt-1 block w-full rounded-lg border border-linha p-3"
                value={dados.nome}
                onChange={(e) => setDados({ ...dados, nome: e.target.value })}
              />
            </label>
            <label>
              WhatsApp
              <input
                required
                maxLength={30}
                type="tel"
                className="mt-1 block w-full rounded-lg border border-linha p-3"
                value={dados.whatsapp}
                onChange={(e) => setDados({ ...dados, whatsapp: e.target.value })}
              />
            </label>
            <label>
              Cidade
              <input
                maxLength={120}
                className="mt-1 block w-full rounded-lg border border-linha p-3"
                value={dados.cidade}
                onChange={(e) => setDados({ ...dados, cidade: e.target.value })}
              />
            </label>
            <label>
              Estado (UF)
              <input
                maxLength={2}
                className="mt-1 block w-full rounded-lg border border-linha p-3"
                value={dados.uf}
                onChange={(e) => setDados({ ...dados, uf: e.target.value.toUpperCase() })}
              />
            </label>
            <div>
              <Button type="submit" carregando={ocupado}>
                Salvar dados
              </Button>
            </div>
          </form>
        )}
      </section>
      <section className="mt-10 border-t border-linha pt-8" aria-labelledby="senha">
        <h2 id="senha" className="text-h3">
          Trocar senha
        </h2>
        <p className="mt-2 mb-6 text-texto-2">Informe a senha atual e escolha uma nova.</p>
        <FormularioTrocarSenha />
      </section>
    </div>
  )
}
