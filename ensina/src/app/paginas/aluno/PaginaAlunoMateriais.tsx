import { useEffect, useState } from 'react'
import { AUTH_SIMULADA } from '@/features/auth/cliente'
import { useSessao } from '@/features/auth/sessao-contexto'
import { lerAlunoSimuladoPorEmail } from '@/features/painel/alunos/estado-simulado'
import { useTituloDaPagina } from '@/hooks/useTituloDaPagina'
import { obterSupabase } from '@/lib/supabase'
import { baixarMaterial } from '@/features/painel/materiais/api'

type MaterialAluno = {
  id: string
  titulo: string
  arquivo_path: string
  nome_arquivo: string
  tamanho_bytes: number | null
  criado_em: string
  contratacao_id: string
}

function tamanho(bytes: number | null) {
  if (!bytes) return ''
  return bytes < 1024 * 1024
    ? `${Math.ceil(bytes / 1024)} KB`
    : `${(bytes / 1024 / 1024).toFixed(1)} MB`
}

export function PaginaAlunoMateriais() {
  useTituloDaPagina('Materiais')
  const { usuario } = useSessao()
  const [materiais, setMateriais] = useState<MaterialAluno[] | null>(null)
  const [erro, setErro] = useState(false)
  const [baixando, setBaixando] = useState<string | null>(null)
  const [erroDownload, setErroDownload] = useState('')

  useEffect(() => {
    let ativo = true
    if (!usuario) return
    if (AUTH_SIMULADA) {
      const aluno = lerAlunoSimuladoPorEmail(usuario.email)
      const lista = aluno?.materiais ?? []
      setMateriais(lista)
      return () => {
        ativo = false
      }
    }
    void (async () => {
      try {
        const { data, error } = await obterSupabase()
          .from('materiais')
          .select('id,titulo,arquivo_path,nome_arquivo,tamanho_bytes,criado_em,contratacao_id')
          .order('criado_em', { ascending: false })
        if (error) throw error
        if (ativo) setMateriais((data ?? []) as MaterialAluno[])
      } catch {
        if (ativo) setErro(true)
      }
    })()
    return () => {
      ativo = false
    }
  }, [usuario])

  async function baixar(material: MaterialAluno) {
    setErroDownload('')
    setBaixando(material.id)
    try {
      const link = await baixarMaterial(
        obterSupabase(),
        material.arquivo_path,
        material.nome_arquivo,
      )
      const ancora = document.createElement('a')
      ancora.href = link
      ancora.rel = 'noopener noreferrer'
      ancora.target = '_blank'
      ancora.click()
    } catch (e) {
      setErroDownload(e instanceof Error ? e.message : 'Não foi possível baixar este material.')
    } finally {
      setBaixando(null)
    }
  }

  return (
    <main className="max-w-4xl">
      <header>
        <h1 className="text-h1">Materiais</h1>
        <p className="mt-2 text-texto-2">
          Arquivos enviados pela Gabriela para você consultar e guardar.
        </p>
      </header>
      {erro && (
        <p role="alert" className="mt-6 text-erro">
          Não foi possível carregar seus materiais. Atualize a página para tentar novamente.
        </p>
      )}
      {!erro && materiais === null && (
        <p role="status" className="mt-6">
          Carregando seus materiais…
        </p>
      )}
      {erroDownload && (
        <p role="alert" className="mt-4 text-erro">
          {erroDownload}
        </p>
      )}
      {materiais?.length === 0 && (
        <p className="mt-6 rounded-xl border border-linha p-5 text-texto-2">
          Nenhum material disponível ainda. Você receberá um e-mail quando a Gabriela enviar um
          arquivo.
        </p>
      )}
      {!!materiais?.length && (
        <ul className="mt-6 divide-y divide-linha rounded-xl border border-linha">
          {materiais.map((material) => (
            <li key={material.id} className="flex flex-wrap items-center justify-between gap-4 p-5">
              <div>
                <h2 className="font-semibold">{material.titulo}</h2>
                <p className="mt-1 text-sm text-texto-2">
                  {material.nome_arquivo}
                  {tamanho(material.tamanho_bytes) &&
                    ` · ${tamanho(material.tamanho_bytes)}`} ·{' '}
                  {new Intl.DateTimeFormat('pt-BR', { dateStyle: 'medium' }).format(
                    new Date(material.criado_em),
                  )}
                </p>
              </div>
              <button
                type="button"
                onClick={() => void baixar(material)}
                disabled={!!baixando || AUTH_SIMULADA}
                className="min-h-11 rounded-lg bg-petroleo px-5 py-2 font-semibold text-white disabled:opacity-60"
                aria-busy={baixando === material.id}
              >
                {AUTH_SIMULADA
                  ? 'Download indisponível na demonstração'
                  : baixando === material.id
                    ? 'Preparando…'
                    : 'Baixar material'}
              </button>
            </li>
          ))}
        </ul>
      )}
      {AUTH_SIMULADA && (
        <p className="mt-4 text-xs text-texto-2">
          Demonstração: arquivos de teste não possuem download real.
        </p>
      )}
    </main>
  )
}
