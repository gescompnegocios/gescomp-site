/**
 * Excluir a conta com crédito livre (T-070; regras da mentoria 3.1). Quem decide é o servidor (função
 * `exclusao_conta_situacao` para mostrar a tela e Edge `aluno-excluir-conta` para valer); aqui ficam só os textos,
 * a leitura da resposta e as contas de exibição.
 */
export type ModalidadeDaExclusao = 'arrependimento' | 'renuncia'

/** Frase que o aluno digita para renunciar. O servidor confere a mesma frase e a versão do texto mostrado. */
export const TEXTO_DA_RENUNCIA = 'RENUNCIO AOS MEUS CRÉDITOS'
export const VERSAO_DA_RENUNCIA = 'renuncia-v1'

export interface PedidoDeExclusao {
  modalidade: 'sem_credito' | ModalidadeDaExclusao
  creditosReembolso: number
  valorReembolso: number
  creditosRenunciados: number
}

export interface SituacaoDaExclusao {
  livres: number
  encontroAgendado: boolean
  /** Créditos não usados de compra com até 7 dias, e o valor proporcional a devolver. */
  reembolsoCreditos: number
  reembolsoValor: number
  pedido: PedidoDeExclusao | null
}

const numero = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) && v >= 0 ? v : null)

/** Lê a resposta de `exclusao_conta_situacao`. Qualquer formato inesperado vira `null` (a tela usa o fluxo simples). */
export function lerSituacao(dados: unknown): SituacaoDaExclusao | null {
  if (typeof dados !== 'object' || dados === null) return null
  const d = dados as Record<string, unknown>
  const livres = numero(d.livres)
  const reembolsoCreditos = numero(d.reembolso_creditos)
  const reembolsoValor = numero(d.reembolso_valor)
  if (livres === null || reembolsoCreditos === null || reembolsoValor === null) return null
  if (typeof d.encontro_agendado !== 'boolean') return null
  let pedido: PedidoDeExclusao | null = null
  if (d.pedido !== null && d.pedido !== undefined) {
    const p = d.pedido as Record<string, unknown>
    const creditosReembolso = numero(p.creditos_reembolso)
    const valorReembolso = numero(p.valor_reembolso)
    const creditosRenunciados = numero(p.creditos_renunciados)
    if (
      typeof p !== 'object' ||
      (p.modalidade !== 'sem_credito' && p.modalidade !== 'arrependimento' && p.modalidade !== 'renuncia') ||
      creditosReembolso === null ||
      valorReembolso === null ||
      creditosRenunciados === null
    )
      return null
    pedido = { modalidade: p.modalidade, creditosReembolso, valorReembolso, creditosRenunciados }
  }
  return { livres, encontroAgendado: d.encontro_agendado, reembolsoCreditos, reembolsoValor, pedido }
}

export const formatarReais = (valor: number) =>
  valor.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })

export const creditosPorExtenso = (n: number) => `${n} ${n === 1 ? 'crédito' : 'créditos'}`

/** Créditos a que o aluno precisa renunciar em cada escolha (no arrependimento, só os de compras mais antigas). */
export function creditosARenunciar(s: SituacaoDaExclusao, escolha: ModalidadeDaExclusao): number {
  return escolha === 'renuncia' ? s.livres : Math.max(0, s.livres - s.reembolsoCreditos)
}

export const exigeFrase = (s: SituacaoDaExclusao, escolha: ModalidadeDaExclusao) => creditosARenunciar(s, escolha) > 0

export const avisoDaRenuncia = (n: number) =>
  `Você perde ${creditosPorExtenso(n)}, sem reembolso. Essa ação não pode ser desfeita.`

export const fraseConfere = (digitado: string) => digitado.normalize('NFC').trim() === TEXTO_DA_RENUNCIA

/** Corpo enviado à Edge. A frase e a versão só vão quando há renúncia; o servidor confere tudo de novo. */
export function corpoDoPedido(
  senha: string,
  credito: { escolha: ModalidadeDaExclusao; frase: string; renuncia: boolean } | null,
) {
  if (!credito) return { confirmar: true, senha }
  return {
    confirmar: true,
    senha,
    modalidade: credito.escolha,
    ...(credito.renuncia ? { confirmacao: credito.frase.normalize('NFC').trim(), versao: VERSAO_DA_RENUNCIA } : {}),
  }
}

export function mensagemDoPedidoAberto(pedido: PedidoDeExclusao | null): string {
  const bloqueio = 'Enquanto o pedido está em análise, não é possível marcar novos encontros.'
  if (pedido?.modalidade === 'arrependimento')
    return `Pedido de desistência recebido. A GESCOMP vai devolver ${formatarReais(pedido.valorReembolso)} (${creditosPorExtenso(pedido.creditosReembolso)} não usados) pela InfinitePay, fora deste site, e depois conclui a exclusão da sua conta. ${bloqueio}`
  if (pedido?.modalidade === 'renuncia')
    return `Pedido de exclusão recebido, com renúncia a ${creditosPorExtenso(pedido.creditosRenunciados)}. A GESCOMP vai concluir a exclusão da sua conta. ${bloqueio}`
  return 'Pedido de exclusão recebido. A GESCOMP vai revisar os registros vinculados. Sua conta continua ativa durante a análise.'
}

export const ERROS_DA_EXCLUSAO: Record<string, string> = {
  senha: 'A senha atual está incorreta.',
  creditos: 'Você tem créditos livres. Escolha uma das opções para continuar: usar os créditos, desistir da compra (até 7 dias) ou renunciar.',
  encontro_agendado: 'Você tem um encontro marcado. Cancele o encontro antes de pedir a exclusão da conta.',
  prazo: 'A desistência só vale para compras de até 7 dias. Use os créditos ou renuncie a eles.',
  renuncia_necessaria: 'Você tem créditos de uma compra mais antiga. Para continuar, digite a frase de renúncia a esses créditos.',
  confirmacao: 'A frase digitada não confere. Digite exatamente o texto indicado.',
  limite: 'Muitas tentativas. Aguarde 15 minutos para tentar novamente.',
  acesso: 'Seu acesso mudou. Entre novamente para continuar.',
  sessao: 'Sua sessão expirou. Entre novamente.',
}
export const ERRO_GENERICO_DA_EXCLUSAO = 'Não foi possível confirmar a exclusão. Entre novamente ou fale com a GESCOMP.'
