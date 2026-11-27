import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { ALUNOS_SIMULADOS, obterApiAlunos } from './cliente'
import type { Aluno } from './tipos'
import { PainelDeMateriais } from '../materiais/PainelDeMateriais'

const dataHora = (valor: string) =>
  new Intl.DateTimeFormat('pt-BR', {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone: 'America/Sao_Paulo',
  }).format(new Date(valor))
export function FichaDoAluno() {
  const { id = '' } = useParams()
  return <Ficha key={id} id={id} />
}

function Ficha({ id }: { id: string }) {
  const navegar = useNavigate()
  const [aluno, setAluno] = useState<Aluno | null>()
  const [erro, setErro] = useState('')
  const [aviso, setAviso] = useState('')
  const [busy, setBusy] = useState(false)
  const botaoExclusao = useRef<HTMLButtonElement>(null)
  const [exclusaoAberta, setExclusaoAberta] = useState(false)
  const [textoExclusao, setTextoExclusao] = useState('')
  const carregar = useCallback(
    () =>
      obterApiAlunos()
        .then((api) => api.buscar(id))
        .then(setAluno)
        .catch((e: unknown) => {
          setErro(e instanceof Error ? e.message : 'Falha ao carregar ficha.')
        }),
    [id],
  )
  useEffect(() => {
    void carregar()
  }, [carregar])
  async function acao<T>(
    fn: (api: Awaited<ReturnType<typeof obterApiAlunos>>) => Promise<T>,
    mensagem: string | ((resultado: T) => string),
  ) {
    setBusy(true)
    setAviso('')
    setErro('')
    try {
      const resultado = await fn(await obterApiAlunos())
      setAviso(typeof mensagem === 'function' ? mensagem(resultado) : mensagem)
      await carregar()
      return true
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Não foi possível salvar.')
      return false
    } finally {
      setBusy(false)
    }
  }
  if (!aluno)
    return (
      <main>
        <Link className="text-petroleo underline" to="/painel/alunos">
          ← Voltar aos alunos
        </Link>
        <p role="status" className="mt-6">
          {erro || (aluno === null ? 'Ficha do aluno não encontrada.' : 'Carregando ficha…')}
        </p>
      </main>
    )
  return (
    <main>
      <Link className="text-sm text-petroleo underline" to="/painel/alunos">
        ← Alunos
      </Link>
      <header className="mt-4 flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-sm text-texto-2">Ficha do aluno</p>
          <h1 className="text-h2">{aluno.nome}</h1>
          <p className="mt-1 text-sm text-texto-2">
            <a
              href={`https://wa.me/${aluno.whatsapp.replace(/\D/g, '')}`}
              target="_blank"
              rel="noreferrer"
              className="underline"
            >
              WhatsApp {aluno.whatsapp}
            </a>{' '}
            · {aluno.email} · {aluno.ativo ? 'Acesso ativo' : 'Acesso desativado'}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            variante="contorno"
            disabled={busy || !aluno.ativo}
            onClick={() =>
              void acao(
                (api) => api.reenviarBoasVindas(aluno.id),
                ALUNOS_SIMULADOS
                  ? 'Boas-vindas reenviadas na simulação.'
                  : 'Envio de boas-vindas aceito.',
              )
            }
          >
            Reenviar boas-vindas
          </Button>
          <Button
            variante="contorno"
            disabled={busy}
            onClick={() =>
              void acao(
                (api) => api.definirAcesso(aluno.id, !aluno.ativo),
                aluno.ativo ? 'Acesso desativado.' : 'Acesso reativado.',
              )
            }
          >
            {aluno.ativo ? 'Desativar acesso' : 'Reativar acesso'}
          </Button>
        </div>
      </header>
      {ALUNOS_SIMULADOS && (
        <p className="mt-4 border-l-4 border-borda-campo pl-3 text-sm text-texto-2">
          Demonstração: alterações ficam apenas nesta sessão. A exclusão também fica restrita às
          fichas fictícias.
        </p>
      )}
      {aviso && (
        <p role="status" className="mt-4 text-sm text-sucesso">
          {aviso}
        </p>
      )}
      {erro && (
        <p role="alert" className="mt-4 text-sm text-erro">
          {erro}
        </p>
      )}
      <div className="mt-6 grid gap-5 xl:grid-cols-2">
        <section className="rounded-xl border border-linha p-5">
          <h2 className="text-h3">Dados pessoais</h2>
          <form
            className="mt-4 grid gap-3 sm:grid-cols-2"
            onSubmit={(e) => {
              e.preventDefault()
              const f = new FormData(e.currentTarget)
              void acao(
                (api) =>
                  api.atualizar(aluno.id, {
                    nome: String(f.get('nome')),
                    email: aluno.email,
                    whatsapp: String(f.get('whatsapp')),
                    cidade: String(f.get('cidade')) || null,
                    uf: String(f.get('uf')) || null,
                  }),
                'Dados atualizados.',
              )
            }}
          >
            {(
              [
                ['nome', 'Nome', aluno.nome],
                ['email', 'E-mail', aluno.email],
                ['whatsapp', 'WhatsApp', aluno.whatsapp],
                ['cidade', 'Cidade', aluno.cidade ?? ''],
                ['uf', 'UF', aluno.uf ?? ''],
              ] as const
            ).map(([name, label, value]) => (
              <Input
                key={name}
                name={name}
                rotulo={label}
                defaultValue={value}
                disabled={name === 'email'}
                required={name === 'nome' || name === 'email' || name === 'whatsapp'}
              />
            ))}
            <div className="sm:col-span-2">
              <Button type="submit" carregando={busy}>
                Salvar dados
              </Button>
            </div>
          </form>
        </section>
        <section className="rounded-xl border border-linha p-5">
          <h2 className="text-h3">Respostas do funil</h2>
          <dl className="mt-4 grid gap-3">
            {Object.entries(aluno.respostas)
              .filter(([, v]) => !!v)
              .map(([k, v]) => (
                <div key={k}>
                  <dt className="text-xs font-semibold uppercase tracking-wide text-texto-2">
                    {k.replaceAll('_', ' ')}
                  </dt>
                  <dd className="mt-1">{v}</dd>
                </div>
              ))}
          </dl>
          {!Object.values(aluno.respostas).some(Boolean) && (
            <p className="mt-3 text-sm text-texto-2">Sem respostas vinculadas.</p>
          )}
        </section>
        <section className="rounded-xl border border-linha p-5">
          <h2 className="text-h3">Anotações privadas</h2>
          <p className="mt-1 text-sm text-texto-2">Visíveis somente no painel.</p>
          <form
            className="mt-4 grid gap-3"
            onSubmit={(e) => {
              e.preventDefault()
              const f = new FormData(e.currentTarget)
              void acao((api) => api.salvarNota(aluno.id, String(f.get('nota'))), 'Anotação salva.')
            }}
          >
            <textarea
              name="nota"
              defaultValue={aluno.nota}
              rows={5}
              className="w-full rounded-md border border-borda-campo bg-superficie p-3"
              aria-label="Anotação privada"
            />
            <Button variante="contorno" type="submit" carregando={busy}>
              Salvar anotação
            </Button>
          </form>
        </section>
        <section className="rounded-xl border border-linha p-5">
          <h2 className="text-h3">Contratações</h2>
          <div className="mt-3 space-y-3">
            {aluno.contratacoes.map((c) => (
              <article key={c.id} className="rounded-lg bg-nuvem p-3">
                <strong>{c.tema_outro ?? c.tema_slug ?? 'Tema não informado'}</strong>
                <p className="mt-1 text-sm text-texto-2">
                  {c.encontros_total} encontros ·{' '}
                  {new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(
                    c.valor,
                  )}{' '}
                  · {c.forma_pagamento} · {c.status}
                </p>
                <p className="text-xs text-texto-2">Pagamento: {c.pago_em ?? 'não informado'}</p>
              </article>
            ))}
            {!aluno.contratacoes.length && (
              <p className="text-sm text-texto-2">Nenhuma contratação.</p>
            )}
          </div>
          <NovaContratacao
            busy={busy}
            salvar={(dados, avisarAluno) =>
              acao(
                (api) => api.adicionarContratacao(aluno.id, dados, avisarAluno),
                ({ emailEnviado }) => {
                  if (emailEnviado === false) {
                    return 'Nova contratação registrada, mas não foi possível confirmar o envio do aviso ao aluno.'
                  }
                  if (emailEnviado === true) {
                    return ALUNOS_SIMULADOS
                      ? 'Nova contratação registrada; aviso simulado ao aluno.'
                      : 'Nova contratação registrada. Solicitação de aviso aceita.'
                  }
                  return 'Nova contratação registrada; agendamento liberado.'
                },
              )
            }
          />
        </section>
        <section className="rounded-xl border border-linha p-5">
          <h2 className="text-h3">Encontros</h2>
          <div className="mt-3 space-y-3">
            {aluno.encontros.map((e) => (
              <article
                key={e.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-nuvem p-3"
              >
                <div>
                  <strong>Encontro {e.numero}</strong>
                  <p className="text-sm text-texto-2">
                    {dataHora(e.inicio)} · {e.status}
                  </p>
                  {e.link_reuniao && (
                    <a
                      className="text-sm text-petroleo underline"
                      href={e.link_reuniao}
                      target="_blank"
                      rel="noreferrer"
                    >
                      Abrir reunião
                    </a>
                  )}
                </div>
                {e.status === 'agendado' && (
                  <div className="flex gap-2">
                    <Button
                      variante="contorno"
                      className="min-h-10 px-3 text-sm"
                      onClick={() =>
                        void acao(
                          (api) => api.atualizarEncontro(e.id, 'realizado'),
                          'Encontro marcado como realizado.',
                        )
                      }
                    >
                      Realizado
                    </Button>
                    <Button
                      variante="texto"
                      className="min-h-10 px-3 text-sm"
                      onClick={() =>
                        void acao(
                          (api) => api.atualizarEncontro(e.id, 'falta'),
                          'Falta registrada.',
                        )
                      }
                    >
                      Falta
                    </Button>
                  </div>
                )}
              </article>
            ))}
            {!aluno.encontros.length && (
              <p className="text-sm text-texto-2">Nenhum encontro marcado.</p>
            )}
          </div>
        </section>
        <PainelDeMateriais
          alunoId={aluno.id}
          materiais={aluno.materiais}
          contratacoes={aluno.contratacoes}
          encontros={aluno.encontros}
          desativado={ALUNOS_SIMULADOS}
          aoAlterar={carregar}
        />
      </div>
      <section className="mt-6 border-t border-linha pt-4">
        <h2 className="font-semibold text-erro">Área de exclusão</h2>
        <p className="mt-1 max-w-prose text-sm text-texto-2">
          A exclusão está habilitada somente para dados de demonstração. Nenhum dado real ou arquivo
          será apagado por esta tela.
        </p>
        <Button
          ref={botaoExclusao}
          className="mt-3"
          variante="texto"
          disabled={!ALUNOS_SIMULADOS || busy}
          onClick={() => {
            setExclusaoAberta(true)
            setTextoExclusao('')
          }}
        >
          Excluir dados da demonstração
        </Button>
        {exclusaoAberta && (
          <section
            aria-labelledby="confirmar-exclusao-titulo"
            className="mt-4 max-w-lg rounded-xl border-2 border-erro bg-superficie p-5"
          >
            <h3 id="confirmar-exclusao-titulo" className="text-h3">
              Confirmar exclusão fictícia
            </h3>
            <p className="mt-2 text-sm text-texto-2">
              Esta ação remove apenas a ficha de demonstração de {aluno.nome}. Digite EXCLUIR para
              confirmar.
            </p>
            <Input
              rotulo="Confirmação"
              value={textoExclusao}
              onChange={(e) => setTextoExclusao(e.target.value)}
              autoComplete="off"
            />
            <div className="mt-4 flex flex-wrap gap-2">
              <Button
                variante="perigo"
                disabled={busy || textoExclusao !== 'EXCLUIR'}
                onClick={() =>
                  void acao((api) => api.excluirLocal(aluno.id), 'Ficha fictícia removida.').then(
                    (ok) => {
                      if (ok) void navegar('/painel/alunos', { replace: true })
                    },
                  )
                }
              >
                Excluir ficha fictícia
              </Button>
              <Button
                variante="contorno"
                onClick={() => {
                  setExclusaoAberta(false)
                  setTextoExclusao('')
                  botaoExclusao.current?.focus()
                }}
              >
                Cancelar
              </Button>
            </div>
          </section>
        )}
      </section>
    </main>
  )
}

function NovaContratacao({
  busy,
  salvar,
}: {
  busy: boolean
  salvar: (dados: {
    tema_slug: string | null
    tema_outro: string | null
    encontros_total: number
    valor: number
    forma_pagamento: string
    pago_em: string | null
  }, avisarAluno: boolean) => Promise<boolean>
}) {
  const [aberta, setAberta] = useState(false)
  return (
    <div className="mt-4 border-t border-linha pt-4">
      <Button variante="texto" onClick={() => setAberta((v) => !v)} aria-expanded={aberta}>
        Nova contratação
      </Button>
      {aberta && (
        <form
          className="mt-3 grid gap-3 sm:grid-cols-2"
          onSubmit={(e: FormEvent<HTMLFormElement>) => {
            e.preventDefault()
            const f = new FormData(e.currentTarget)
            void salvar({
              tema_slug: null,
              tema_outro: String(f.get('tema')),
              encontros_total: Number(f.get('encontros')),
              valor: Number(f.get('valor')),
              forma_pagamento: String(f.get('forma')),
              pago_em: String(f.get('pago_em')) || null,
            }, f.has('avisarAluno')).then((ok) => {
              if (ok) setAberta(false)
            })
          }}
        >
          <Input name="tema" rotulo="Tema" required placeholder="Ex.: EFD-Reinf" />
          <label className="grid gap-1 text-sm font-medium">
            Encontros
            <select
              name="encontros"
              className="min-h-11 rounded-md border border-borda-campo bg-superficie px-3"
            >
              <option value="1">1 encontro</option>
              <option value="2">2 encontros</option>
              <option value="4">4 encontros</option>
            </select>
          </label>
          <Input name="valor" rotulo="Valor (R$)" type="number" min="0" step="0.01" required />
          <Input name="forma" rotulo="Forma de pagamento" defaultValue="Pix" required />
          <Input name="pago_em" rotulo="Data do pagamento" type="date" />
          <label className="flex items-center gap-2 text-sm sm:col-span-2">
            <input type="checkbox" name="avisarAluno" />
            Avisar o aluno por e-mail
          </label>
          <div className="sm:col-span-2">
            <Button type="submit" carregando={busy}>
              Registrar contratação
            </Button>
          </div>
        </form>
      )}
    </div>
  )
}
