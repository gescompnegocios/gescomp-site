import { primeiroNome } from '../_shared/texto.ts'
import { dataCivil, moeda } from '../_shared/datas.ts'
import { emailBoasVindas } from '../_shared/emails/modelos-aluno.ts'
import { emailNovoAluno } from '../_shared/emails/modelos-gabriela.ts'
export type DadosEmails = {
  nome: string
  email: string
  whatsapp: string
  tema: string
  encontros: number
  valor: number
  formaPagamento: string
  pagoEm: string | null
  prazo: string
  whatsappGabriela: string
  site: string
  alunoId: string
  dificuldade: string | null
}
export function prepararEmails(d: DadosEmails) {
  const site = d.site.replace(/\/+$/, '')
  const formato = `${d.encontros} ${d.encontros === 1 ? 'encontro' : 'encontros'}`
  const whatsapp = `https://wa.me/${d.whatsappGabriela}`
  return {
    e1: emailBoasVindas({
      primeiro_nome: primeiroNome(d.nome),
      tema: d.tema,
      formato,
      encontros_total: d.encontros,
      url_login: `${site}/entrar`,
      email: d.email,
      prazo_agendamento: dataCivil(d.prazo),
      link_whatsapp: whatsapp,
      url_regras: `${site}/regras`,
    }),
    e2: emailNovoAluno({
      nome: d.nome,
      tema: d.tema,
      formato,
      valor: moeda(d.valor),
      forma_pagamento: d.formaPagamento,
      data_pagamento: d.pagoEm ? dataCivil(d.pagoEm) : null,
      whatsapp: d.whatsapp,
      email: d.email,
      dificuldade: d.dificuldade,
      url_ficha: `${site}/painel/alunos/${d.alunoId}`,
      link_whatsapp: whatsapp,
    }),
  }
}
