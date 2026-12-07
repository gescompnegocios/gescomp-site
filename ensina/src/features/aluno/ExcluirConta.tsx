import { useCallback, useEffect, useId, useRef, useState, type FormEvent } from 'react'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { Modal } from '@/components/ui/Modal'
import { ROTAS } from '@/config/rotas'
import { CampoDeSenha } from '@/features/auth/CampoDeSenha'
import { Link, useNavigate } from 'react-router-dom'
import { AUTH_SIMULADA } from '@/features/auth/cliente'
import { useSessao } from '@/features/auth/sessao-contexto'
import { useAvisos } from '@/components/ui/toast-contexto'
import {
  avisoDaRenuncia,
  corpoDoPedido,
  creditosARenunciar,
  creditosPorExtenso,
  ERRO_GENERICO_DA_EXCLUSAO,
  ERROS_DA_EXCLUSAO,
  exigeFrase,
  formatarReais,
  fraseConfere,
  lerSituacao,
  mensagemDoPedidoAberto,
  TEXTO_DA_RENUNCIA,
  type ModalidadeDaExclusao,
  type SituacaoDaExclusao,
} from './exclusao-credito'

const titulo = 'Apagar conta e excluir dados'
const destaque = 'rounded-botao border-l-4 border-erro bg-erro-fundo px-4 py-3 font-semibold text-erro'

// O servidor calcula saldo e prazo; sem resposta válida a tela cai no fluxo simples e o servidor recusa se houver crédito.
async function buscarSituacao(): Promise<SituacaoDaExclusao | null> {
  if (AUTH_SIMULADA) return null
  try {
    const { obterSupabase } = await import('@/lib/supabase')
    const r = await obterSupabase().rpc('exclusao_conta_situacao')
    return r.error ? null : lerSituacao(r.data)
  } catch {
    return null
  }
}

export function ExcluirConta() {
  const { sair } = useSessao()
  const navegar = useNavigate()
  const { mostrar } = useAvisos()
  const envio = useRef(false)
  const refErro = useRef<HTMLParagraphElement>(null)
  const refEscolha = useRef<HTMLFieldSetElement>(null)
  const refFrase = useRef<HTMLInputElement>(null)
  const id = useId()
  const idSaldo = `${id}-saldo`
  const idAviso = `${id}-aviso`
  const idFrase = `${id}-frase`
  const idErroEscolha = `${id}-erro-escolha`
  const [aberto, abrir] = useState(false)
  const [senha, setSenha] = useState('')
  const [confirmado, confirmar] = useState(false)
  const [ocupado, ocupar] = useState(false)
  const [erro, setErro] = useState('')
  const [pendente, setPendente] = useState(false)
  const [situacao, setSituacao] = useState<SituacaoDaExclusao | null>(null)
  const [escolha, setEscolha] = useState<ModalidadeDaExclusao | ''>('')
  const [frase, setFrase] = useState('')
  const [erroEscolha, setErroEscolha] = useState('')
  const [erroFrase, setErroFrase] = useState('')

  const carregar = useCallback(async () => setSituacao(await buscarSituacao()), [])
  useEffect(() => {
    let ativa = true
    void buscarSituacao().then((s) => { if (ativa) setSituacao(s) })
    return () => { ativa = false }
  }, [])
  useEffect(() => {
    if (erro) refErro.current?.focus()
  }, [erro])

  const pedido = situacao?.pedido ?? null
  const credito = situacao && !pedido && situacao.livres > 0 ? situacao : null
  const precisaFrase = credito && escolha ? exigeFrase(credito, escolha) : false

  function limpar() {
    confirmar(false)
    setSenha('')
    setErro('')
    setEscolha('')
    setFrase('')
    setErroEscolha('')
    setErroFrase('')
  }
  function fechar() {
    if (envio.current) return
    abrir(false)
    limpar()
  }
  function escolher(valor: ModalidadeDaExclusao) {
    setEscolha(valor)
    setErroEscolha('')
    setErroFrase('')
  }
  async function enviar(evento: FormEvent) {
    evento.preventDefault()
    if (envio.current || !confirmado || !senha) return
    if (credito) {
      if (credito.encontroAgendado) return
      if (!escolha) {
        setErroEscolha('Escolha uma das opções para continuar.')
        refEscolha.current?.focus()
        return
      }
      if (precisaFrase && !fraseConfere(frase)) {
        setErroFrase(`Digite exatamente: ${TEXTO_DA_RENUNCIA}`)
        refFrase.current?.focus()
        return
      }
    }
    envio.current = true
    ocupar(true)
    setErro('')
    try {
      if (AUTH_SIMULADA) throw new Error('Conta simulada')
      const { obterSupabase } = await import('@/lib/supabase')
      const { data, error } = await obterSupabase().functions.invoke('aluno-excluir-conta', {
        body: corpoDoPedido(senha, credito && escolha ? { escolha, frase, renuncia: precisaFrase } : null),
        signal: AbortSignal.timeout(20_000),
      })
      const detalhe = error?.context instanceof Response ? await error.context.json().catch(() => null) : null
      const estado = data?.estado ?? detalhe?.estado
      if (estado === 'excluida') {
        setSenha('')
        mostrar({ titulo: 'Conta excluída', descricao: 'Seu acesso e os dados elegíveis foram apagados.', tipo: 'sucesso' })
        await sair().catch(() => undefined)
        navegar('/entrar', { replace: true })
      } else if (estado === 'em_analise') {
        setPendente(true)
        abrir(false)
        limpar()
        await carregar()
      } else {
        setErro(ERROS_DA_EXCLUSAO[estado] ?? ERRO_GENERICO_DA_EXCLUSAO)
        if (estado === 'creditos' || estado === 'prazo' || estado === 'encontro_agendado') await carregar()
      }
    } catch {
      setErro(ERRO_GENERICO_DA_EXCLUSAO)
    } finally {
      setSenha('')
      envio.current = false
      ocupar(false)
    }
  }
  return (
    <section className="mt-6 rounded-card border border-linha bg-superficie p-4 sm:p-6" aria-labelledby="encerrar-conta">
      <h2 id="encerrar-conta" className="text-h3">Excluir conta</h2>
      {pendente || pedido ? (
        <p role="status" className="mt-2 text-sm text-texto-2">{mensagemDoPedidoAberto(pedido)}</p>
      ) : (
        <>
          <p className="mt-2 mb-4 text-sm text-texto-2">Encerre seu acesso e apague os dados elegíveis da sua conta.</p>
          <Button variante="perigo" onClick={() => { abrir(true); void carregar() }}>{titulo}</Button>
        </>
      )}
      <Modal aberto={aberto} onFechar={fechar} titulo={titulo}>
        <form className="grid gap-4" onSubmit={enviar} aria-label="Confirmar exclusão da conta">
          {credito ? (
            <>
              <div id={idSaldo} className="rounded-botao border-l-4 border-petroleo bg-agua px-4 py-3 text-sm">
                <p className="font-semibold">Você tem {creditosPorExtenso(credito.livres)} livres.</p>
                <p className="mt-1">
                  Conta com crédito livre não é excluída na hora, porque o crédito é algo que você pagou. Escolha o que fazer.
                </p>
              </div>
              {credito.encontroAgendado ? (
                <p role="alert" className="text-sm font-semibold text-erro">
                  Você tem um encontro marcado. Cancele o encontro no <Link className="underline" to={ROTAS.aluno.inicio}>início do painel</Link> antes de pedir a exclusão.
                </p>
              ) : (
                <fieldset ref={refEscolha} tabIndex={-1} className="grid gap-3" aria-describedby={`${idSaldo}${erroEscolha ? ` ${idErroEscolha}` : ''}`}>
                  <legend className="mb-1 font-semibold">O que você quer fazer com os créditos?</legend>
                  <p className="text-sm">
                    <Link className="font-semibold underline" to={ROTAS.aluno.agendar}>Usar meus créditos</Link>
                    <span className="text-texto-2"> — marque e faça os encontros que faltam. Quando não sobrar crédito, exclua a conta.</span>
                  </p>
                  {credito.reembolsoCreditos > 0 && (
                    <div className="flex items-start gap-2 text-sm">
                      <input className="mt-1" type="radio" id={`${id}-arrep`} name={`${id}-escolha`} checked={escolha === 'arrependimento'}
                        disabled={ocupado} aria-describedby={`${id}-arrep-desc`} onChange={() => escolher('arrependimento')} />
                      <div>
                        <label htmlFor={`${id}-arrep`} className="font-semibold">Desistir da compra (até 7 dias) e excluir</label>
                        <p id={`${id}-arrep-desc`} className="text-texto-2">
                          Você recebe de volta {formatarReais(credito.reembolsoValor)} pelos {creditosPorExtenso(credito.reembolsoCreditos)} não
                          usados dessa compra. A devolução é feita pela GESCOMP, pela InfinitePay, fora deste site; depois dela a sua conta é excluída.
                          {creditosARenunciar(credito, 'arrependimento') > 0 &&
                            ` Os outros ${creditosPorExtenso(creditosARenunciar(credito, 'arrependimento'))}, de compras mais antigas, precisam ser renunciados, sem reembolso.`}
                        </p>
                      </div>
                    </div>
                  )}
                  <div className="flex items-start gap-2 text-sm">
                    <input className="mt-1" type="radio" id={`${id}-renuncia`} name={`${id}-escolha`} checked={escolha === 'renuncia'}
                      disabled={ocupado} aria-describedby={`${id}-renuncia-desc`} onChange={() => escolher('renuncia')} />
                    <div>
                      <label htmlFor={`${id}-renuncia`} className="font-semibold">Renunciar aos créditos e excluir</label>
                      <p id={`${id}-renuncia-desc`} className="text-texto-2">Você abre mão de todos os créditos livres, sem receber nada de volta, e a conta é excluída.</p>
                    </div>
                  </div>
                  {erroEscolha && <p id={idErroEscolha} role="alert" className="text-sm font-semibold text-erro">{erroEscolha}</p>}
                </fieldset>
              )}
              {escolha && precisaFrase && credito && (
                <div className="grid gap-3">
                  <p id={idAviso} className={destaque}>{avisoDaRenuncia(creditosARenunciar(credito, escolha))}</p>
                  <Input
                    ref={refFrase}
                    id={idFrase}
                    rotulo={`Para confirmar, digite: ${TEXTO_DA_RENUNCIA}`}
                    ajuda="Digite a frase exatamente como está escrita, em letras maiúsculas e com acento."
                    erro={erroFrase || undefined}
                    aria-describedby={`${idAviso} ${idFrase}-ajuda${erroFrase ? ` ${idFrase}-erro` : ''}`}
                    value={frase}
                    disabled={ocupado}
                    autoComplete="off"
                    spellCheck={false}
                    maxLength={60}
                    onChange={(evento) => { setFrase(evento.target.value); setErroFrase('') }}
                  />
                </div>
              )}
            </>
          ) : (
            <p className="text-sm text-texto-2">
              A exclusão não pode ser desfeita. Se você tiver créditos livres, vamos pedir que escolha o que fazer com eles. Se houver compras, encontros, arquivos ou registros que precisem ser preservados, o pedido irá para análise. Esta ação não cancela compras nem solicita reembolso.
            </p>
          )}
          <CampoDeSenha rotulo="Senha atual" autoComplete="current-password" maxLength={256} required value={senha} disabled={ocupado} onChange={(evento) => setSenha(evento.target.value)} />
          <label className="flex items-start gap-2 text-sm">
            <input type="checkbox" required checked={confirmado} disabled={ocupado} onChange={(evento) => confirmar(evento.target.checked)} />
            <span>Confirmo que quero excluir minha conta.</span>
          </label>
          {erro && <p ref={refErro} tabIndex={-1} className="text-sm text-erro" role="alert">{erro}</p>}
          <p className="text-sm text-texto-2">Veja seus créditos e encontros no <Link className="font-semibold underline" to={ROTAS.aluno.inicio}>início do painel</Link>. Cancelar um encontro devolve o crédito ao seu saldo.</p>
          <div className="flex flex-wrap justify-end gap-2">
            <Button variante="contorno" onClick={fechar} disabled={ocupado}>Voltar</Button>
            <Button variante="perigo" type="submit" disabled={!confirmado || !senha || Boolean(credito?.encontroAgendado)} carregando={ocupado}>Confirmar exclusão</Button>
          </div>
        </form>
      </Modal>
    </section>
  )
}
