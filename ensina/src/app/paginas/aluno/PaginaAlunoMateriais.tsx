import { Download } from 'lucide-react'
import { useEffect, useState } from 'react'
import { AUTH_SIMULADA, obterEstadoDoAlunoSimulado } from '@/features/auth/cliente'
import { useSessao } from '@/features/auth/sessao-contexto'
import { useTituloDaPagina } from '@/hooks/useTituloDaPagina'
import { obterSupabase } from '@/lib/supabase'
import { Button } from '@/components/ui/Button'
import { EmptyState } from '@/components/ui/EmptyState'
import { SkeletonTexto } from '@/components/ui/Skeleton'
import { formatarData } from '@/lib/datas'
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
  const [tentativa, setTentativa] = useState(0)
  const [baixando, setBaixando] = useState<string | null>(null)
  const [erroDownload, setErroDownload] = useState('')

  useEffect(() => {
    let ativo = true
    if (!usuario) return
    void (async () => {
      try {
        if (AUTH_SIMULADA) {
          const { lerAlunoSimuladoPorEmail } = await obterEstadoDoAlunoSimulado()
          const lista = lerAlunoSimuladoPorEmail(usuario.email)?.materiais ?? []
          // Mesma ordem do banco: mais recentes primeiro.
          if (ativo) setMateriais([...lista].sort((a, b) => b.criado_em.localeCompare(a.criado_em)))
          return
        }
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
  }, [usuario, tentativa])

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
    <div className="w-full min-w-0 max-w-3xl">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <h1 className="text-h2">Materiais</h1>
          <p className="mt-1 text-sm text-texto-2">
            Arquivos enviados pela Gabriela para você consultar e guardar.
          </p>
        </div>
      </header>
      {erro && (
        <div
          role="alert"
          className="mt-6 rounded-botao border-l-4 border-erro bg-erro-fundo px-4 py-3 text-erro"
        >
          <p className="font-semibold">Não foi possível carregar seus materiais.</p>
          <Button
            variante="texto"
            onClick={() => {
              setErro(false)
              setTentativa((n) => n + 1)
            }}
          >
            Tentar novamente
          </Button>
        </div>
      )}
      {!erro && materiais === null && (
        <div className="mt-6">
          <SkeletonTexto linhas={4} />
        </div>
      )}
      {erroDownload && (
        <p
          role="alert"
          className="mt-4 rounded-botao border-l-4 border-erro bg-erro-fundo px-4 py-3 font-semibold text-erro"
        >
          {erroDownload}
        </p>
      )}
      {materiais?.length === 0 && (
        <EmptyState
          className="mt-6"
          titulo="Nenhum material disponível ainda."
          descricao="Você receberá um e-mail quando a Gabriela enviar um arquivo."
        />
      )}
      {!!materiais?.length && (
        <ul className="mt-6 divide-y divide-linha rounded-card border border-linha bg-superficie">
          {materiais.map((material) => (
            <li
              key={material.id}
              className="grid min-w-0 items-center gap-4 p-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:p-5"
            >
              <div className="min-w-0">
                <h2 className="break-words font-semibold">{material.titulo}</h2>
                <p className="mt-1 break-all text-sm text-texto-2">{material.nome_arquivo}</p>
                <p className="mt-1 text-xs text-texto-2">
                  {tamanho(material.tamanho_bytes) && `${tamanho(material.tamanho_bytes)} · `}{' '}
                  <time dateTime={material.criado_em}>{formatarData(material.criado_em)}</time>
                </p>
              </div>
              <Button
                variante="contorno"
                className="w-full sm:w-auto sm:max-w-56"
                aria-label={`Baixar material: ${material.titulo}`}
                onClick={() => void baixar(material)}
                disabled={!!baixando || AUTH_SIMULADA}
                carregando={baixando === material.id}
              >
                {baixando === material.id ? (
                  'Preparando…'
                ) : (
                  <>
                    <Download className="size-5" aria-hidden="true" />
                    Baixar material
                  </>
                )}
              </Button>
            </li>
          ))}
        </ul>
      )}
      {AUTH_SIMULADA && (
        <p className="mt-4 text-xs text-texto-2">
          Demonstração: arquivos de teste não possuem download real.
        </p>
      )}
    </div>
  )
}
