/** Formulário público de pedidos do titular: validação (a mesma regra do servidor) e envio à Edge `titular-pedido`. */
import { TIPOS_DE_PEDIDO } from './conteudo.ts'

export interface FormularioDoPedido {
  nome: string
  email: string
  tipo: string
  descricao: string
  /** Campo isca (honeypot): fica escondido; pessoas não o preenchem. */
  site_empresa: string
}

export const FORMULARIO_VAZIO: FormularioDoPedido = { nome: '', email: '', tipo: '', descricao: '', site_empresa: '' }
export const LIMITE_DA_DESCRICAO = 1000
const EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/

export function validarFormulario(f: FormularioDoPedido): Partial<Record<'nome' | 'email' | 'tipo' | 'descricao', string>> {
  const erros: Partial<Record<'nome' | 'email' | 'tipo' | 'descricao', string>> = {}
  const nome = f.nome.trim()
  const email = f.email.trim()
  if (nome.length < 2 || nome.length > 120) erros.nome = 'Informe seu nome completo.'
  if (email.length > 254 || !EMAIL.test(email)) erros.email = 'Informe um e-mail válido.'
  if (!TIPOS_DE_PEDIDO.some((t) => t.id === f.tipo)) erros.tipo = 'Escolha o que você quer pedir.'
  if (f.descricao.trim().length > LIMITE_DA_DESCRICAO) erros.descricao = 'Use até 1.000 caracteres na descrição.'
  return erros
}

export class ErroPedidoTitular extends Error {
  constructor(mensagem: string) {
    super(mensagem)
    this.name = 'ErroPedidoTitular'
  }
}

export type FetchLike = (
  url: string,
  init: { method: 'POST'; headers: Record<string, string>; body: string; signal?: AbortSignal },
) => Promise<{ ok: boolean; status: number; text(): Promise<string> }>

const MSG_SEM_CONEXAO = 'Sem conexão com o servidor. Confira sua internet e tente de novo.'
const MSG_ERRO_GERAL = 'Não foi possível enviar seu pedido agora. Tente novamente em instantes.'

export function criarApiTitular(opcoes: { urlDoProjeto: string; chavePublica?: string; fetch: FetchLike; tempoLimiteMs?: number }) {
  return {
    /** Envia o pedido e devolve o protocolo. Lança `ErroPedidoTitular` com mensagem pronta para a pessoa. */
    async enviar(f: FormularioDoPedido): Promise<string> {
      const base = opcoes.urlDoProjeto.trim().replace(/\/+$/, '')
      if (!base) throw new ErroPedidoTitular('O envio ainda não está disponível neste ambiente.')
      const cabecalhos: Record<string, string> = { 'Content-Type': 'application/json' }
      if (opcoes.chavePublica) cabecalhos.apikey = opcoes.chavePublica
      const controle = new AbortController()
      const relogio = setTimeout(() => controle.abort(), opcoes.tempoLimiteMs ?? 15000)
      let resposta: Awaited<ReturnType<FetchLike>>
      let texto: string
      try {
        resposta = await opcoes.fetch(`${base}/functions/v1/titular-pedido`, {
          method: 'POST',
          headers: cabecalhos,
          body: JSON.stringify({
            nome: f.nome.trim(),
            email: f.email.trim(),
            tipo: f.tipo,
            descricao: f.descricao.trim(),
            site_empresa: f.site_empresa,
          }),
          signal: controle.signal,
        })
        texto = await resposta.text()
      } catch {
        throw new ErroPedidoTitular(MSG_SEM_CONEXAO)
      } finally {
        clearTimeout(relogio)
      }
      let dados: Record<string, unknown> = {}
      try {
        const lido: unknown = JSON.parse(texto)
        if (lido && typeof lido === 'object') dados = lido as Record<string, unknown>
      } catch {
        /* resposta que não é JSON cai na mensagem geral */
      }
      if (!resposta.ok) {
        throw new ErroPedidoTitular(typeof dados.erro === 'string' && dados.erro ? dados.erro : MSG_ERRO_GERAL)
      }
      if (dados.ok !== true || typeof dados.protocolo !== 'string' || !/^[0-9A-F]{8}$/.test(dados.protocolo)) {
        throw new ErroPedidoTitular(MSG_ERRO_GERAL)
      }
      return dados.protocolo
    },
  }
}
