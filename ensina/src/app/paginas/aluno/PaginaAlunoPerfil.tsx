import { BaixarMeusDados } from '@/features/aluno/BaixarMeusDados'
import { formatarNascimento } from '@/features/aluno/meus-dados'
import {
  apagarDataDeNascimento,
  MENSAGEM_DE_NASCIMENTO_APAGADO,
  TEXTO_FINALIDADE_NASCIMENTO,
} from '@/features/aluno/data-nascimento'
import { ExcluirConta } from '@/features/aluno/ExcluirConta'
import { CamposMunicipio } from '@/components/ui/CamposMunicipio'
import { estadoOficial, municipioOficial, validarMunicipio } from '@/lib/municipios'
import { formatarWhatsApp, normalizarWhatsApp } from '@/lib/whatsapp'
import { useEffect, useState, type FormEvent } from 'react'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { SkeletonTexto } from '@/components/ui/Skeleton'
import { FormularioTrocarSenha } from '@/features/auth/FormularioTrocarSenha'
import { AUTH_SIMULADA, obterEstadoDoAlunoSimulado } from '@/features/auth/cliente'
import { useSessao } from '@/features/auth/sessao-contexto'
import { useTituloDaPagina } from '@/hooks/useTituloDaPagina'

type Dados = { nome: string; whatsapp: string; cidade: string; uf: string }
export function PaginaAlunoPerfil() {
  useTituloDaPagina('Meus dados')
  const { usuario, perfil, recarregarPerfil } = useSessao()
  const [dados, setDados] = useState<Dados | null>(null)
  const [somenteLeitura, setSomenteLeitura] = useState({ nascimento: '' })
  const [ocupado, setOcupado] = useState(false)
  const [confirmandoNascimento, setConfirmandoNascimento] = useState(false)
  const [errosDeLocal, setErrosDeLocal] = useState<ReturnType<typeof validarMunicipio>>({})
  const [aviso, setAviso] = useState<{
    tipo: 'leitura' | 'gravacao' | 'sucesso'
    texto: string
  } | null>(null)
  const [tentativa, setTentativa] = useState(0)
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
        if (ativo) {
          setDados({
            nome: a.nome,
            whatsapp: formatarWhatsApp(a.whatsapp),
            cidade: a.cidade ?? '',
            uf: a.uf ?? '',
          })
          setSomenteLeitura({ nascimento: a.data_nascimento ? formatarNascimento(a.data_nascimento) : '' })
        }
      } else {
        const { obterSupabase } = await import('@/lib/supabase')
        const { data, error } = await obterSupabase()
          .from('alunos')
          .select('nome,whatsapp,cidade,uf,data_nascimento')
          .eq('id', usuario.id)
          .single()
        if (error || !data) throw new Error()
        if (ativo) {
          setDados({
            nome: data.nome,
            whatsapp: formatarWhatsApp(data.whatsapp),
            cidade: data.cidade ?? '',
            uf: data.uf ?? '',
          })
          setSomenteLeitura({
            nascimento: data.data_nascimento ? formatarNascimento(String(data.data_nascimento)) : '',
          })
        }
      }
    }
    void carregar().catch(() => {
      if (ativo) setAviso({ tipo: 'leitura', texto: 'Não foi possível carregar seus dados.' })
    })
    return () => {
      ativo = false
    }
  }, [usuario, tentativa])
  async function apagarNascimento() {
    if (!usuario || ocupado) return
    setOcupado(true)
    setAviso(null)
    try {
      if (AUTH_SIMULADA) {
        const { obterAlunosSimulados, salvarAlunosSimulados } = await obterEstadoDoAlunoSimulado()
        const alunos = obterAlunosSimulados()
        const indice = alunos.findIndex((a) => a.email.toLowerCase() === usuario.email.toLowerCase())
        if (indice >= 0) {
          alunos[indice] = { ...alunos[indice]!, data_nascimento: null }
          salvarAlunosSimulados(alunos)
        }
      } else {
        const { obterSupabase } = await import('@/lib/supabase')
        await apagarDataDeNascimento(obterSupabase())
      }
      setSomenteLeitura({ nascimento: '' })
      setConfirmandoNascimento(false)
      setAviso({ tipo: 'sucesso', texto: MENSAGEM_DE_NASCIMENTO_APAGADO })
    } catch (erro) {
      setAviso({ tipo: 'gravacao', texto: erro instanceof Error ? erro.message : 'Não foi possível apagar agora.' })
    } finally {
      setOcupado(false)
    }
  }
  async function salvar(e: FormEvent) {
    e.preventDefault()
    if (!usuario || !dados || ocupado) return
    setAviso(null)
    const problemas = validarMunicipio(dados.uf, dados.cidade)
    setErrosDeLocal(problemas)
    if (problemas.uf || problemas.cidade) return
    setOcupado(true)
    try {
      const whatsapp = normalizarWhatsApp(dados.whatsapp)
      const atual = {
        nome: dados.nome.trim(),
        whatsapp: whatsapp ?? '',
        cidade: municipioOficial(dados.uf, dados.cidade) ?? '',
        uf: estadoOficial(dados.uf) ?? '',
      }
      if (!atual.nome || !atual.whatsapp) throw new Error('Confira o nome e o WhatsApp.')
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
      setDados({ ...atual, whatsapp: formatarWhatsApp(atual.whatsapp) })
      await recarregarPerfil()
      setAviso({ tipo: 'sucesso', texto: 'Dados salvos com sucesso.' })
    } catch (erro) {
      setAviso({
        tipo: 'gravacao',
        texto: erro instanceof Error ? erro.message : 'Não foi possível salvar seus dados.',
      })
    } finally {
      setOcupado(false)
    }
  }
  return (
    <div className="w-full min-w-0 max-w-3xl">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <h1 className="text-h2">Meus dados</h1>
          <p className="mt-1 text-sm text-texto-2">Mantenha seus dados de contato atualizados.</p>
        </div>
      </header>
      <section
        className="mt-6 rounded-card border border-linha bg-superficie p-4 sm:p-6"
        aria-labelledby="conta"
      >
        <h2 id="conta" className="text-h3">
          Conta
        </h2>
        <p className="mt-3 break-all">E-mail: {perfil?.email}</p>
        {somenteLeitura.nascimento && (
          <div className="mt-1">
            <p>Data de nascimento: {somenteLeitura.nascimento}</p>
            <p className="text-sm text-texto-2">{TEXTO_FINALIDADE_NASCIMENTO}</p>
            {confirmandoNascimento ? (
              <div className="mt-2 flex flex-wrap items-center gap-2" role="group" aria-label="Confirmar a exclusão da data de nascimento">
                <span className="text-sm">Apagar a data de nascimento do seu cadastro?</span>
                <Button variante="perigo" disabled={ocupado} onClick={() => void apagarNascimento()}>
                  Sim, apagar
                </Button>
                <Button variante="contorno" disabled={ocupado} onClick={() => setConfirmandoNascimento(false)}>
                  Cancelar
                </Button>
              </div>
            ) : (
              <Button variante="contorno" className="mt-2" disabled={ocupado} onClick={() => setConfirmandoNascimento(true)}>
                Apagar data de nascimento
              </Button>
            )}
          </div>
        )}
        <p className="mt-1 text-sm text-texto-2">Para alterar o e-mail, fale com a GESCOMP.</p>
        {aviso &&
          (aviso.tipo === 'sucesso' ? (
            <p
              role="status"
              className="mt-4 rounded-botao border-l-4 border-sucesso bg-sucesso-fundo px-4 py-3 font-semibold text-sucesso"
            >
              {aviso.texto}
            </p>
          ) : (
            <div
              role="alert"
              className="mt-4 rounded-botao border-l-4 border-erro bg-erro-fundo px-4 py-3 text-erro"
            >
              <p className="font-semibold">{aviso.texto}</p>
              {aviso.tipo === 'leitura' ? (
                <Button
                  variante="texto"
                  onClick={() => {
                    setAviso(null)
                    setTentativa((n) => n + 1)
                  }}
                >
                  Tentar novamente
                </Button>
              ) : (
                <Button variante="texto" type="submit" form="dados-do-perfil" disabled={ocupado}>
                  Tentar novamente
                </Button>
              )}
            </div>
          ))}
        {!dados && aviso?.tipo !== 'leitura' && (
          <div className="mt-6">
            <SkeletonTexto linhas={4} />
          </div>
        )}
        {dados && (
          <form id="dados-do-perfil" onSubmit={salvar} className="mt-6 grid gap-4">
            <Input
              rotulo="Nome"
              required
              maxLength={120}
              autoComplete="name"
              value={dados.nome}
              onChange={(e) => setDados({ ...dados, nome: e.target.value })}
            />
            <Input
              rotulo="WhatsApp"
              required
              type="tel"
              autoComplete="tel-national"
              placeholder="(00) 00000-0000"
              value={dados.whatsapp}
              onChange={(e) => setDados({ ...dados, whatsapp: formatarWhatsApp(e.target.value) })}
            />
            <CamposMunicipio
              uf={dados.uf}
              cidade={dados.cidade}
              erros={errosDeLocal}
              desativado={ocupado}
              onChange={(local) => {
                setDados({ ...dados, ...local })
                setErrosDeLocal({})
              }}
            />
            <div>
              <Button type="submit" carregando={ocupado} className="w-full sm:w-auto">
                Salvar dados
              </Button>
            </div>
          </form>
        )}
      </section>
      <section
        className="mt-6 rounded-card border border-linha bg-superficie p-4 sm:p-6"
        aria-labelledby="senha"
      >
        <h2 id="senha" className="text-h3">
          Trocar senha
        </h2>
        <p className="mt-1 mb-6 text-sm text-texto-2">Informe a senha atual e escolha uma nova.</p>
        <FormularioTrocarSenha />
      </section>
      {usuario && !AUTH_SIMULADA && <BaixarMeusDados alunoId={usuario.id} />}
      {import.meta.env.VITE_EXCLUSAO_CONTA === "true" && <ExcluirConta />}
    </div>
  )
}
