import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { formatarData } from '@/lib/datas'
import { obterApiAlunos } from './cliente'
import type { AlunoInativo } from './tipos'

/** Aluno sem acesso nem agendamento há mais de 90 dias, sem crédito livre e sem encontro marcado (T-069). */
export function AlunosInativos() {
  const [lista, setLista] = useState<AlunoInativo[] | null>(null)
  const [erro, setErro] = useState(false)
  const [escolhido, setEscolhido] = useState<string | null>(null)
  const [confirmacao, setConfirmacao] = useState('')
  const [ocupado, setOcupado] = useState(false)
  const [aviso, setAviso] = useState<{ texto: string; falha: boolean } | null>(null)
  const [versao, setVersao] = useState(0) // sobe a cada exclusão: a lista sempre volta do servidor
  useEffect(() => {
    let ativa = true
    obterApiAlunos()
      .then((api) => api.listarInativos())
      .then((l) => {
        if (ativa) {
          setLista(l)
          setErro(false)
        }
      })
      .catch(() => {
        if (ativa) setErro(true)
      })
    return () => {
      ativa = false
    }
  }, [versao])

  async function excluir() {
    if (!escolhido || confirmacao !== 'EXCLUIR') return
    setOcupado(true)
    try {
      const feito = await (await obterApiAlunos()).excluirInativo(escolhido)
      setAviso({
        texto:
          feito === 'excluido'
            ? 'Conta e dados excluídos.'
            : 'Dados pessoais removidos e conta bloqueada. O histórico de pagamento e de encontros foi guardado, sem dado pessoal.',
        falha: false,
      })
      setEscolhido(null)
    } catch (e) {
      setAviso({ texto: e instanceof Error ? e.message : 'Não foi possível concluir agora. Tente novamente.', falha: true })
    } finally {
      setOcupado(false)
      setConfirmacao('')
      setVersao((v) => v + 1)
    }
  }

  return (
    <section className="mt-6 rounded-card border border-linha bg-superficie p-4 sm:p-6" aria-labelledby="alunos-inativos">
      <h2 id="alunos-inativos" className="text-h3">Inativos há mais de 90 dias</h2>
      <p className="mt-2 text-sm text-texto-2">
        Alunos sem acesso nem agendamento há mais de 90 dias, sem crédito a usar e sem encontro marcado. Excluir remove
        os dados pessoais e a conta; se houver pagamento ou encontro, esse histórico é guardado, sem dado pessoal.
      </p>
      {aviso && (
        <p role={aviso.falha ? 'alert' : 'status'} className={`mt-2 text-sm ${aviso.falha ? 'text-erro' : 'text-texto-2'}`}>
          {aviso.texto}
        </p>
      )}
      {erro ? (
        <p role="status" className="mt-2 text-sm text-erro">Não foi possível consultar os alunos inativos.</p>
      ) : lista === null ? null : lista.length === 0 ? (
        <p className="mt-3 text-sm text-texto-2">Nenhum aluno inativo há mais de 90 dias.</p>
      ) : (
        <ul className="mt-3 space-y-3">
          {lista.map((aluno) => (
            <li key={aluno.id}>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
                <Link className="font-semibold text-petroleo underline" to={`/painel/alunos/${encodeURIComponent(aluno.id)}`}>
                  {aluno.nome}
                </Link>
                <span className="text-sm text-texto-2">
                  Última atividade em {formatarData(aluno.ultima_atividade) || '—'} ({aluno.dias_sem_atividade} dias)
                </span>
                <Button
                  variante="perigo"
                  disabled={ocupado}
                  onClick={() => {
                    setEscolhido(aluno.id)
                    setConfirmacao('')
                    setAviso(null)
                  }}
                >
                  Excluir conta e dados
                </Button>
              </div>
              {escolhido === aluno.id && (
                <div className="mt-3 max-w-lg rounded-card border-2 border-erro p-4" role="group" aria-label={`Confirmar exclusão de ${aluno.nome}`}>
                  <p className="text-sm text-texto-2">
                    Apaga a conta e os dados pessoais deste aluno. Esta ação não pode ser desfeita. Digite EXCLUIR para confirmar.
                  </p>
                  <Input rotulo="Confirmação" value={confirmacao} onChange={(e) => setConfirmacao(e.target.value)} autoComplete="off" />
                  <div className="mt-3 flex flex-wrap gap-2">
                    <Button variante="perigo" disabled={ocupado || confirmacao !== 'EXCLUIR'} onClick={() => void excluir()}>
                      Excluir conta e dados
                    </Button>
                    <Button variante="contorno" disabled={ocupado} onClick={() => { setEscolhido(null); setConfirmacao('') }}>
                      Cancelar
                    </Button>
                  </div>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
