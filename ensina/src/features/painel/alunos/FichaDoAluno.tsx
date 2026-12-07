import { lazy, Suspense, useCallback, useEffect, useRef, useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { Button } from '@/components/ui/Button'
import { Modal } from '@/components/ui/Modal'
import { Input } from '@/components/ui/Input'
import { Select } from '@/components/ui/Select'
import { CamposMunicipio } from '@/components/ui/CamposMunicipio'
import { estadoOficial, municipioOficial, validarMunicipio } from '@/lib/municipios'
import { linkHttpsSeguro } from '@/lib/links'
import { formatarWhatsApp, normalizarWhatsApp } from '@/lib/whatsapp'
import { Textarea } from '@/components/ui/Textarea'
import { Checkbox } from '@/components/ui/Checkbox'
import { EmptyState } from '@/components/ui/EmptyState'
import { SkeletonTexto } from '@/components/ui/Skeleton'
import { Badge } from '@/components/ui/Badge'
import { useAvisos } from '@/components/ui/toast-contexto'
import { OPCOES_POR_CAMPO, type CampoDeEscolha, TEMAS } from '@/config/funil'
import { useTituloDaPagina } from '@/hooks/useTituloDaPagina'
import { formatarData, formatarDataHora } from '@/lib/datas'
import { idadeEmAnos } from '@/lib/idade'
import { seloDaContratacao, seloDoEncontro, rotuloDaFormaDePagamento } from '@/lib/rotulos'
import { rotuloDaOpcao } from '../interessados/ficha'
import { ALUNOS_SIMULADOS, obterApiAlunos } from './cliente'
import type { Aluno } from './tipos'
import { PainelDeMateriais } from '../materiais/PainelDeMateriais'
// Só na demonstração: fora dela o código de teste nem entra no pacote publicado.
const ReembolsosDeTeste = import.meta.env.DEV && ALUNOS_SIMULADOS
  ? lazy(() => import('./ReembolsosDeTeste').then((m) => ({ default: m.ReembolsosDeTeste })))
  : null

const rotulosDoFunil: Readonly<Record<string, string>> = {
  perfil: 'Perfil',
  crc_situacao: 'Situação do CRC',
  tema_slug: 'Tema',
  tema_id: 'Tema',
  tema_outro: 'Outro tema',
  dificuldade: 'Principal dificuldade',
  situacao: 'Situação atual',
  expectativa: 'Expectativa',
  quando: 'Quando deseja começar',
  investimento: 'Investimento',
}

function respostaDoFunil(chave: string, valor: string) {
  const campo = chave === 'tema_slug' ? 'tema_id' : chave
  return Object.hasOwn(OPCOES_POR_CAMPO, campo)
    ? rotuloDaOpcao(OPCOES_POR_CAMPO[campo as CampoDeEscolha], valor)
    : valor
}

// Uma data de pagamento sem hora é um dia civil, não meia-noite UTC.
const dataDePagamento = (valor: string) =>
  formatarData(/^\d{4}-\d{2}-\d{2}$/.test(valor) ? valor + 'T12:00:00-03:00' : valor)

export function FichaDoAluno() {
  const { id = '' } = useParams()
  return <Ficha key={id} id={id} />
}

function Ficha({ id }: { id: string }) {
  const navegar = useNavigate()
  const [aluno, setAluno] = useState<Aluno | null>()
  const [localEditado, setLocalEditado] = useState<{ uf: string; cidade: string } | null>(null)
  const [errosDeLocal, setErrosDeLocal] = useState<ReturnType<typeof validarMunicipio>>({})
  const [erro, setErro] = useState('')
  const { mostrar } = useAvisos()
  useTituloDaPagina(aluno?.nome ? `Ficha de ${aluno.nome}` : 'Ficha do aluno')
  const [busy, setBusy] = useState(false)
  const [confirmacaoAcesso, setConfirmacaoAcesso] = useState<'reativar' | 'desativar' | null>(null)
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
    setErro('')
    try {
      const resultado = await fn(await obterApiAlunos())
      mostrar({
        tipo: 'sucesso',
        titulo: typeof mensagem === 'function' ? mensagem(resultado) : mensagem,
      })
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
      <div className="min-w-0">
        <Link
          className="inline-flex min-h-11 items-center text-petroleo underline"
          to="/painel/alunos"
        >
          ← Voltar aos alunos
        </Link>
        <div className="mt-6">
          {erro ? (
            <div className="rounded-botao border-l-4 border-erro bg-erro-fundo p-4 text-erro">
              <p role="alert">{erro}</p>
              <Button
                className="mt-3"
                variante="contorno"
                onClick={() => {
                  setErro('')
                  void carregar()
                }}
              >
                Tentar novamente
              </Button>
            </div>
          ) : aluno === null ? (
            <EmptyState titulo="Ficha do aluno não encontrada." />
          ) : (
            <SkeletonTexto linhas={5} />
          )}
        </div>
      </div>
    )
  const local = localEditado ?? { uf: aluno.uf ?? '', cidade: aluno.cidade ?? '' }
  return (
    <div className="min-w-0">
      <Link
        className="inline-flex min-h-11 items-center text-sm text-petroleo underline"
        to="/painel/alunos"
      >
        ← Alunos
      </Link>
      <header className="mt-4 flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
        <div className="min-w-0 flex-1 basis-72">
          <p className="text-sm text-texto-2">Ficha do aluno</p>
          <h1 className="text-h2 break-words">{aluno.nome}</h1>
          <p className="mt-1 text-sm text-texto-2">
            <a
              href={`https://wa.me/${aluno.whatsapp.replace(/\D/g, '')}`}
              target="_blank"
              rel="noreferrer"
              className="underline"
            >
              WhatsApp {aluno.whatsapp}
            </a>{' '}
            · <span className="break-all">{aluno.email}</span> ·{' '}
            {aluno.ativo ? 'Acesso ativo' : 'Acesso desativado'}
            {idadeEmAnos(aluno.data_nascimento) !== null && ` · ${idadeEmAnos(aluno.data_nascimento)} anos`}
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
            onClick={() => {
              setErro('')
              setConfirmacaoAcesso(aluno.ativo ? 'desativar' : 'reativar')
            }}
          >
            {aluno.ativo ? 'Desativar acesso' : 'Reativar acesso'}
          </Button>
        </div>
      </header>
      <Modal
        aberto={confirmacaoAcesso !== null}
        onFechar={() => {
          if (!busy) setConfirmacaoAcesso(null)
        }}
        titulo={confirmacaoAcesso === 'desativar' ? 'Desativar acesso?' : 'Reativar acesso?'}
      >
        <p className="text-texto-2">
          {confirmacaoAcesso === 'desativar' ? (
            <>
              Tem certeza de que deseja desativar o acesso de <strong>{aluno.nome}</strong>? O aluno
              deixa de entrar no painel, mas a ficha e o histórico serão mantidos.
            </>
          ) : (
            <>
              Confirma reativar o acesso de <strong>{aluno.nome}</strong>? O aluno poderá voltar a
              usar o painel.
            </>
          )}
        </p>
        {erro && (
          <p role="alert" className="mt-3 text-erro">
            {erro}
          </p>
        )}
        <div className="mt-5 flex flex-wrap justify-end gap-2">
          <Button variante="contorno" disabled={busy} onClick={() => setConfirmacaoAcesso(null)}>
            Voltar
          </Button>
          <Button
            carregando={busy}
            onClick={async () => {
              if (!confirmacaoAcesso || busy) return
              const ativar = confirmacaoAcesso === 'reativar'
              if (
                await acao(
                  (api) => api.definirAcesso(aluno.id, ativar),
                  ativar ? 'Acesso reativado.' : 'Acesso desativado.',
                )
              )
                setConfirmacaoAcesso(null)
            }}
          >
            {confirmacaoAcesso === 'desativar' ? 'Confirmar desativação' : 'Confirmar reativação'}
          </Button>
        </div>
      </Modal>
      {ALUNOS_SIMULADOS && (
        <p className="mt-4 border-l-4 border-borda-campo pl-3 text-sm text-texto-2">
          Demonstração: alterações ficam apenas nesta sessão. A exclusão também fica restrita às
          fichas fictícias.
        </p>
      )}
      {erro && (
        <p
          role="alert"
          className="mt-4 rounded-botao border-l-4 border-erro bg-erro-fundo p-4 text-sm text-erro"
        >
          {erro}
        </p>
      )}
      <div className="mt-6 grid min-w-0 gap-5 xl:grid-cols-2">
        <section className="min-w-0 rounded-card border border-linha bg-superficie p-4 sm:p-5">
          <h2 className="text-h3">Dados pessoais</h2>
          <form
            className="mt-4 grid gap-3 sm:grid-cols-2"
            onSubmit={(e) => {
              e.preventDefault()
              const f = new FormData(e.currentTarget)
              const whatsapp = normalizarWhatsApp(String(f.get('whatsapp')))
              if (!whatsapp) {
                const telefone = e.currentTarget.elements.namedItem('whatsapp') as HTMLInputElement
                telefone.setCustomValidity('Informe um WhatsApp válido com DDD.')
                telefone.reportValidity()
                return
              }
              const problemas = validarMunicipio(local.uf, local.cidade)
              setErrosDeLocal(problemas)
              if (problemas.uf || problemas.cidade) return
              void acao(
                (api) =>
                  api.atualizar(aluno.id, {
                    nome: String(f.get('nome')),
                    email: aluno.email,
                    whatsapp,
                    cidade: municipioOficial(local.uf, local.cidade),
                    uf: estadoOficial(local.uf),
                  }),
                'Dados atualizados.',
              ).then((ok) => {
                if (ok) setLocalEditado(null)
              })
            }}
          >
            <Input
              name="nome"
              rotulo="Nome"
              defaultValue={aluno.nome}
              autoComplete="name"
              required
            />
            <Input rotulo="E-mail" value={aluno.email} type="email" readOnly />
            <Input
              name="whatsapp"
              rotulo="WhatsApp"
              type="tel"
              autoComplete="tel-national"
              placeholder="(00) 00000-0000"
              defaultValue={formatarWhatsApp(aluno.whatsapp)}
              onChange={(event) => {
                event.currentTarget.setCustomValidity('')
                event.currentTarget.value = formatarWhatsApp(event.currentTarget.value)
              }}
              required
            />
            <div className="sm:col-span-2">
              <CamposMunicipio
                {...local}
                desativado={busy}
                erros={errosDeLocal}
                onChange={(proximo) => {
                  setLocalEditado(proximo)
                  setErrosDeLocal({})
                }}
              />
            </div>
            <div className="sm:col-span-2">
              <Button type="submit" carregando={busy}>
                Salvar dados
              </Button>
            </div>
          </form>
        </section>
        <section className="min-w-0 rounded-card border border-linha bg-superficie p-4 sm:p-5">
          <h2 className="text-h3">Respostas do funil</h2>
          <dl className="mt-4 grid gap-3">
            {Object.entries(aluno.respostas)
              .filter(([, v]) => !!v)
              .map(([k, v]) => (
                <div key={k} className="min-w-0">
                  <dt className="text-sm font-semibold text-texto-2">
                    {Object.hasOwn(rotulosDoFunil, k)
                      ? rotulosDoFunil[k]
                      : k.replaceAll('_', ' ').replace(/^./, (c) => c.toUpperCase())}
                  </dt>
                  <dd className="mt-1 break-words">{respostaDoFunil(k, v ?? '')}</dd>
                </div>
              ))}
          </dl>
          {!Object.values(aluno.respostas).some(Boolean) && (
            <p className="mt-3 text-sm text-texto-2">Sem respostas vinculadas.</p>
          )}
        </section>
        <section className="min-w-0 rounded-card border border-linha bg-superficie p-4 sm:p-5">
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
            <Textarea rotulo="Anotação privada" name="nota" defaultValue={aluno.nota} rows={5} />
            <Button
              variante="contorno"
              type="submit"
              className="justify-self-start"
              carregando={busy}
            >
              Salvar anotação
            </Button>
          </form>
        </section>
        <section className="min-w-0 rounded-card border border-linha bg-superficie p-4 sm:p-5">
          <h2 className="text-h3">Contratações</h2>
          <div className="mt-3 space-y-3">
            {aluno.contratacoes.map((c) => (
              <article key={c.id} className="min-w-0 rounded-card bg-campo p-4">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <strong className="min-w-0 break-words">
                    {c.tema_outro ?? rotuloDaOpcao(TEMAS, c.tema_slug) ?? 'Tema não informado'}
                  </strong>
                  <Badge tom={seloDaContratacao(c.status).tom}>
                    {seloDaContratacao(c.status).rotulo}
                  </Badge>
                </div>
                <p className="mt-1 text-sm text-texto-2">
                  {c.encontros_total} {c.encontros_total === 1 ? 'encontro' : 'encontros'} ·{' '}
                  {new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(
                    c.valor,
                  )}{' '}
                  · <Badge tom="neutro">{rotuloDaFormaDePagamento(c.forma_pagamento)}</Badge>
                </p>
                <p className="text-xs text-texto-2">
                  Pagamento:{' '}
                  {c.pago_em ? dataDePagamento(c.pago_em) || 'não informado' : 'não informado'}
                </p>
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
        <section className="min-w-0 rounded-card border border-linha bg-superficie p-4 sm:p-5">
          <h2 className="text-h3">Encontros</h2>
          <div className="mt-3 space-y-3">
            {aluno.encontros.map((e) => (
              <article
                key={e.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-card bg-campo p-4"
              >
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <strong>Encontro {e.numero}</strong>
                    <Badge tom={seloDoEncontro(e.status).tom}>
                      {seloDoEncontro(e.status).rotulo}
                    </Badge>
                  </div>
                  <p className="mt-1 text-sm text-texto-2">{formatarDataHora(e.inicio)}</p>
                  {linkHttpsSeguro(e.link_reuniao) && (
                    <a
                      className="text-sm text-petroleo underline"
                      href={linkHttpsSeguro(e.link_reuniao) ?? undefined}
                      target="_blank"
                      rel="noreferrer"
                    >
                      Abrir reunião
                    </a>
                  )}
                </div>
                {e.status === 'agendado' && (
                  <div className="flex flex-wrap gap-2">
                    <Button
                      variante="contorno"
                      className="px-3 text-sm"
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
                      className="px-3 text-sm"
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
      {ReembolsosDeTeste && (
        <Suspense fallback={null}>
          <ReembolsosDeTeste alunoId={aluno.id} aoAlterar={carregar} />
        </Suspense>
      )}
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
            className="mt-4 max-w-lg rounded-card border-2 border-erro bg-superficie p-5"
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
    </div>
  )
}

function NovaContratacao({
  busy,
  salvar,
}: {
  busy: boolean
  salvar: (
    dados: {
      tema_slug: string | null
      tema_outro: string | null
      encontros_total: number
      valor: number
      forma_pagamento: string
      pago_em: string | null
    },
    avisarAluno: boolean,
  ) => Promise<boolean>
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
            void salvar(
              {
                tema_slug: null,
                tema_outro: String(f.get('tema')),
                encontros_total: Number(f.get('encontros')),
                valor: Number(f.get('valor')),
                forma_pagamento: String(f.get('forma')),
                pago_em: String(f.get('pago_em')) || null,
              },
              f.has('avisarAluno'),
            ).then((ok) => {
              if (ok) setAberta(false)
            })
          }}
        >
          <Input name="tema" rotulo="Tema" required placeholder="Ex.: EFD-Reinf" />
          <Select name="encontros" rotulo="Encontros">
            <option value="1">1 encontro</option>
            <option value="2">2 encontros</option>
            <option value="4">4 encontros</option>
          </Select>
          <Input name="valor" rotulo="Valor (R$)" type="number" min="0" step="0.01" required />
          <Input name="forma" rotulo="Forma de pagamento" defaultValue="Pix" required />
          <Input name="pago_em" rotulo="Data do pagamento" type="date" />
          <div className="sm:col-span-2">
            <Checkbox name="avisarAluno" rotulo="Avisar o aluno por e-mail" />
          </div>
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
