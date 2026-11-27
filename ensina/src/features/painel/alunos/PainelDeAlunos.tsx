import { Download, Search } from 'lucide-react'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Button } from '@/components/ui/Button'
import { EmptyState } from '@/components/ui/EmptyState'
import { Input } from '@/components/ui/Input'
import { ALUNOS_SIMULADOS, obterApiAlunos } from './cliente'
import { gerarCsv } from './csv'
import { filtrarAlunos } from './operacoes'
import type { Aluno } from './tipos'

const data = (valor: string | null) =>
  valor
    ? new Intl.DateTimeFormat('pt-BR', {
        dateStyle: 'short',
        timeZone: 'America/Sao_Paulo',
      }).format(new Date(valor))
    : '—'

export function PainelDeAlunos() {
  const [alunos, setAlunos] = useState<Aluno[]>()
  const [erro, setErro] = useState('')
  const [busca, setBusca] = useState('')
  const [status, setStatus] = useState<'todos' | 'ativo' | 'inativo'>('todos')
  const [carregando, setCarregando] = useState(true)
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
  const filtrados = useMemo(
    () => filtrarAlunos(alunos ?? [], busca, status),
    [alunos, busca, status],
  )
  function exportar() {
    if (!filtrados.length) return
    const blob = new Blob([gerarCsv(filtrados)], { type: 'text/csv;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `alunos-${new Date().toISOString().slice(0, 10)}.csv`
    a.click()
    a.remove()
    URL.revokeObjectURL(url)
  }
  return (
    <main>
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm text-texto-2">Gestão de alunos</p>
          <h1 className="text-h2">Alunos</h1>
          <p className="mt-1 text-sm text-texto-2">
            {alunos
              ? `${filtrados.length} de ${alunos.length} alunos`
              : 'Cadastros e acompanhamentos'}
          </p>
        </div>
        <Button variante="contorno" onClick={exportar} disabled={!filtrados.length}>
          <Download className="size-4" aria-hidden="true" /> Exportar planilha
          {filtrados.length ? ` (${filtrados.length})` : ''}
        </Button>
      </header>
      {ALUNOS_SIMULADOS && (
        <p className="mt-4 border-l-4 border-borda-campo pl-3 text-sm text-texto-2">
          <strong>Modo de demonstração:</strong> fichas fictícias em memória; nada é lido ou gravado
          no banco.
        </p>
      )}
      <div className="mt-6 grid gap-3 sm:grid-cols-[1fr_auto]">
        <div className="relative">
          <Search
            className="pointer-events-none absolute left-3 top-3 size-4 text-texto-2"
            aria-hidden="true"
          />
          <Input
            rotulo="Buscar aluno"
            placeholder="Nome, e-mail, WhatsApp ou tema"
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
            className="pl-9"
          />
        </div>
        <label className="grid gap-1 text-sm font-medium text-texto">
          Acesso
          <select
            className="min-h-11 rounded-md border border-borda-campo bg-campo px-3"
            value={status}
            onChange={(e) => setStatus(e.target.value as typeof status)}
          >
            <option value="todos">Todos</option>
            <option value="ativo">Ativo</option>
            <option value="inativo">Desativado</option>
          </select>
        </label>
      </div>
      <section aria-live="polite" className="mt-5">
        {carregando ? (
          <p role="status" className="py-8 text-texto-2">
            Carregando alunos…
          </p>
        ) : erro ? (
          <EmptyState
            titulo="Não foi possível carregar os alunos"
            descricao={erro}
            acao={
              <Button
                variante="contorno"
                onClick={() => {
                  setCarregando(true)
                  setErro('')
                  void carregar()
                }}
              >
                Tentar novamente
              </Button>
            }
          />
        ) : !alunos?.length ? (
          <EmptyState
            titulo="Ainda não há alunos"
            descricao="Os cadastros concluídos aparecerão nesta lista."
          />
        ) : !filtrados.length ? (
          <EmptyState
            titulo="Nenhum aluno encontrado"
            descricao="Tente outro termo ou amplie o filtro de acesso."
          />
        ) : (
          <div className="overflow-x-auto rounded-xl border border-linha">
            <table className="w-full min-w-[760px] text-left text-sm">
              <thead className="bg-nuvem text-texto-2">
                <tr>
                  {['Aluno', 'Tema e formato', 'Progresso', 'Próximo encontro', 'Acesso', ''].map(
                    (t) => (
                      <th key={t} className="px-4 py-3 font-medium">
                        {t}
                      </th>
                    ),
                  )}
                </tr>
              </thead>
              <tbody>
                {filtrados.map((a) => (
                  <tr key={a.id} className="border-t border-linha">
                    <td className="px-4 py-4">
                      <Link
                        className="font-semibold text-petroleo underline-offset-4 hover:underline"
                        to={`/painel/alunos/${encodeURIComponent(a.id)}`}
                      >
                        {a.nome}
                      </Link>
                      <div className="mt-1 text-xs text-texto-2">{a.email}</div>
                    </td>
                    <td className="px-4 py-4">
                      <div>{a.tema}</div>
                      <div className="mt-1 text-xs text-texto-2">{a.formato}</div>
                    </td>
                    <td className="px-4 py-4">{a.progresso}</td>
                    <td className="px-4 py-4">{data(a.proximo_encontro)}</td>
                    <td className="px-4 py-4">
                      <span className={a.ativo ? 'text-sucesso' : 'text-texto-2'}>
                        {a.ativo ? 'Ativo' : 'Desativado'}
                      </span>
                    </td>
                    <td className="px-4 py-4">
                      <Link
                        className="font-medium text-petroleo hover:underline"
                        to={`/painel/alunos/${encodeURIComponent(a.id)}`}
                      >
                        Abrir ficha
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </main>
  )
}
