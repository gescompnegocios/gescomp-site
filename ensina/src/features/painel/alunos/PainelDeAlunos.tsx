import { Download, ChevronRight } from 'lucide-react'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Button } from '@/components/ui/Button'
import { EmptyState } from '@/components/ui/EmptyState'
import { Input } from '@/components/ui/Input'
import { Badge } from '@/components/ui/Badge'
import { Select } from '@/components/ui/Select'
import { SkeletonTexto } from '@/components/ui/Skeleton'
import { useTituloDaPagina } from '@/hooks/useTituloDaPagina'
import { formatarData } from '@/lib/datas'
import { FAIXAS_ETARIAS, ROTULO_DA_FAIXA, idadeEmAnos, resumoPorFaixa } from '@/lib/idade'
import { TEMAS } from '@/config/funil'
import { rotuloDaOpcao } from '../interessados/ficha'
import { ALUNOS_SIMULADOS, obterApiAlunos } from './cliente'
import { MENSAGEM_DA_EXPORTACAO_NAO_REGISTRADA } from '../interessados/api'
import { exportarAlunos } from './exportar'
import { filtrarAlunos } from './operacoes'
import type { Aluno } from './tipos'

const proximo = (valor: string | null) => (valor && formatarData(valor)) || '—'
const idadeDe = (a: Aluno) => {
  const idade = idadeEmAnos(a.data_nascimento)
  return idade === null ? null : `${idade} anos`
}

export function PainelDeAlunos() {
  useTituloDaPagina('Alunos')
  const [alunos, setAlunos] = useState<Aluno[]>()
  const [erro, setErro] = useState('')
  const [busca, setBusca] = useState('')
  const [status, setStatus] = useState<'todos' | 'ativo' | 'inativo'>('todos')
  const [carregando, setCarregando] = useState(true)
  const [exportando, setExportando] = useState(false)
  const [erroDaExportacao, setErroDaExportacao] = useState('')
  const carregar = useCallback(
    () =>
      obterApiAlunos()
        .then((api) => api.listar())
        .then(setAlunos)
        .catch((e: unknown) => {
          setErro(e instanceof Error ? e.message : 'Não foi possível carregar os alunos.')
        })
        .finally(() => setCarregando(false)),
    [],
  )
  useEffect(() => {
    void carregar()
  }, [carregar])
  const faixas = useMemo(() => resumoPorFaixa((alunos ?? []).map((a) => a.data_nascimento)), [alunos])
  const filtrados = useMemo(
    () => filtrarAlunos(alunos ?? [], busca, status),
    [alunos, busca, status],
  )
  async function exportar() {
    if (!filtrados.length || exportando) return
    setExportando(true)
    setErroDaExportacao('')
    try {
      await exportarAlunos(await obterApiAlunos(), filtrados)
    } catch (e) {
      setErroDaExportacao(e instanceof Error && e.name === 'ErroApiAlunos' ? e.message : MENSAGEM_DA_EXPORTACAO_NAO_REGISTRADA)
    } finally {
      setExportando(false)
    }
  }
  return (
    <div className="min-w-0">
      <header className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
        <div className="min-w-0">
          <h1 className="text-h2">Alunos</h1>
          <p aria-live="polite" className="mt-1 text-sm text-texto-2">
            {alunos
              ? `${filtrados.length} de ${alunos.length} alunos`
              : 'Cadastros e acompanhamentos'}
          </p>
        </div>
        <Button
          variante="contorno"
          onClick={() => void exportar()}
          disabled={!filtrados.length}
          carregando={exportando}
          className="w-full sm:w-auto"
        >
          <Download className="size-5 shrink-0" aria-hidden="true" /> Exportar planilha
          {filtrados.length ? ` (${filtrados.length})` : ''}
        </Button>
      </header>
      {erroDaExportacao && (
        <p role="alert" className="mt-4 rounded-botao border-l-4 border-erro bg-erro-fundo px-4 py-3 font-semibold text-erro">
          {erroDaExportacao}
        </p>
      )}
      {ALUNOS_SIMULADOS && (
        <p className="mt-4 border-l-4 border-borda-campo pl-3 text-sm text-texto-2">
          <strong>Modo de demonstração:</strong> fichas fictícias em memória; nada é lido ou gravado
          no banco.
        </p>
      )}
      {!!alunos?.length && (
        <section aria-labelledby="faixa-etaria" className="mt-6 rounded-card border border-linha bg-superficie p-4">
          <h2 id="faixa-etaria" className="text-h3">Faixa etária dos alunos</h2>
          <p className="mt-1 text-sm text-texto-2">
            Estatística interna, a partir da data de nascimento informada (opcional) no cadastro.
          </p>
          <dl className="mt-3 grid grid-cols-2 gap-3 text-sm sm:grid-cols-5">
            {FAIXAS_ETARIAS.map((f) => (
              <div key={f}>
                <dt className="text-texto-2">{ROTULO_DA_FAIXA[f]}</dt>
                <dd className="text-lg font-semibold tabular-nums">{faixas[f]}</dd>
              </div>
            ))}
          </dl>
        </section>
      )}
      <div className="mt-6 grid items-end gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(10rem,14rem)]">
        <Input
          rotulo="Buscar aluno"
          type="search"
          placeholder="Nome, e-mail, WhatsApp ou tema"
          value={busca}
          onChange={(e) => setBusca(e.target.value)}
        />
        <Select
          rotulo="Acesso"
          value={status}
          onChange={(e) => setStatus(e.target.value as typeof status)}
        >
          <option value="todos">Todos</option>
          <option value="ativo">Ativo</option>
          <option value="inativo">Desativado</option>
        </Select>
      </div>
      <section aria-label="Resultados da busca" className="mt-6">
        {carregando ? (
          <SkeletonTexto linhas={5} />
        ) : erro ? (
          <div className="rounded-botao border-l-4 border-erro bg-erro-fundo p-4 text-erro">
            <p role="alert" className="font-semibold">
              Não foi possível carregar os alunos.
            </p>
            <p className="mt-1 text-sm">{erro}</p>
            <Button
              variante="contorno"
              className="mt-3"
              onClick={() => {
                setCarregando(true)
                setErro('')
                void carregar()
              }}
            >
              Tentar novamente
            </Button>
          </div>
        ) : !alunos?.length ? (
          <EmptyState
            titulo="Ainda não há alunos"
            descricao="Os cadastros concluídos aparecerão nesta lista."
          />
        ) : !filtrados.length ? (
          <EmptyState
            titulo="Nenhum aluno encontrado"
            descricao="Tente outro termo ou amplie o filtro de acesso."
            acao={
              <Button
                variante="contorno"
                onClick={() => {
                  setBusca('')
                  setStatus('todos')
                }}
              >
                Limpar busca e filtro
              </Button>
            }
          />
        ) : (
          <>
            <ul className="grid gap-3 sm:grid-cols-2 xl:hidden">
              {filtrados.map((a) => (
                <li key={a.id} className="min-w-0">
                  <Link
                    to={`/painel/alunos/${encodeURIComponent(a.id)}`}
                    aria-label={`Abrir ficha de ${a.nome}`}
                    className="group block h-full rounded-card border border-linha bg-superficie p-4 no-underline hover:border-petroleo focus-visible:outline-petroleo"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="font-semibold break-words text-petroleo-escuro">{a.nome}</p>
                        <p className="mt-0.5 text-sm break-all text-texto-2">{a.email}</p>
                        {idadeDe(a) && <p className="text-sm text-texto-2">{idadeDe(a)}</p>}
                      </div>
                      <ChevronRight
                        className="mt-0.5 size-5 shrink-0 text-petroleo"
                        aria-hidden="true"
                      />
                    </div>
                    <p className="mt-3 text-sm break-words">
                      {rotuloDaOpcao(TEMAS, a.tema) ?? '—'}
                      {a.formato && ` · ${a.formato}`}
                    </p>
                    <dl className="mt-3 grid grid-cols-2 gap-3 border-t border-linha pt-3 text-sm">
                      <div className="min-w-0">
                        <dt className="text-texto-2">Progresso</dt>
                        <dd className="font-semibold break-words">{a.progresso}</dd>
                      </div>
                      <div className="min-w-0">
                        <dt className="text-texto-2">Próximo encontro</dt>
                        <dd className="font-semibold tabular-nums">
                          {proximo(a.proximo_encontro)}
                        </dd>
                      </div>
                    </dl>
                    <Badge tom={a.ativo ? 'sucesso' : 'neutro'} className="mt-3">
                      {a.ativo ? 'Ativo' : 'Desativado'}
                    </Badge>
                  </Link>
                </li>
              ))}
            </ul>
            <div className="hidden overflow-hidden rounded-card border border-linha bg-superficie xl:block">
              <table className="w-full table-fixed text-left text-sm">
                <caption className="sr-only">Alunos e acompanhamento das mentorias</caption>
                <thead className="border-b border-linha bg-campo text-texto-2">
                  <tr>
                    {[
                      'Aluno',
                      'Tema e formato',
                      'Progresso',
                      'Próximo encontro',
                      'Acesso',
                      'Ações',
                    ].map((titulo, i) => (
                      <th
                        key={titulo}
                        scope="col"
                        className={`px-3 py-3 font-semibold ${['w-[24%]', 'w-[21%]', 'w-[14%]', 'w-[16%]', 'w-[13%]', 'w-[12%]'][i]}`}
                      >
                        <span className={titulo === 'Ações' ? 'sr-only' : undefined}>{titulo}</span>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {filtrados.map((a) => (
                    <tr
                      key={a.id}
                      className="border-b border-linha align-middle last:border-b-0 hover:bg-campo"
                    >
                      <td className="px-3 py-3">
                        <Link
                          to={`/painel/alunos/${encodeURIComponent(a.id)}`}
                          className="block max-w-full rounded-sm font-semibold text-texto underline-offset-4 hover:text-petroleo hover:underline"
                        >
                          <span className="min-w-0 break-words">{a.nome}</span>
                        </Link>
                        <span className="mt-1 block text-sm break-all text-texto-2">{a.email}</span>
                        {idadeDe(a) && <span className="block text-sm text-texto-2">{idadeDe(a)}</span>}
                      </td>
                      <td className="px-3 py-3 break-words">
                        {rotuloDaOpcao(TEMAS, a.tema) ?? '—'}
                        <span className="mt-1 block text-sm text-texto-2">{a.formato}</span>
                      </td>
                      <td className="px-3 py-3 break-words">{a.progresso}</td>
                      <td className="px-3 py-3 tabular-nums">{proximo(a.proximo_encontro)}</td>
                      <td className="px-3 py-3">
                        <Badge tom={a.ativo ? 'sucesso' : 'neutro'}>
                          {a.ativo ? 'Ativo' : 'Desativado'}
                        </Badge>
                      </td>
                      <td className="px-2 py-1 text-right">
                        <Link
                          to={`/painel/alunos/${encodeURIComponent(a.id)}`}
                          aria-label={`Abrir ficha de ${a.nome}`}
                          className="inline-flex min-h-11 items-center rounded-botao px-1 font-semibold text-petroleo underline-offset-4 hover:underline"
                        >
                          Abrir ficha
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </section>
    </div>
  )
}
