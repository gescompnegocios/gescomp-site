/**
 * Exportação da lista de interessados em planilha (CSV para o Excel brasileiro):
 * UTF-8 com BOM, separador ";", fim de linha CRLF, datas dd/mm/aaaa em America/Sao_Paulo.
 * Células de texto que começariam com = + - @ (ou tabulação/retorno) ganham um apóstrofo na frente
 * para o Excel não executá-las como fórmula (injeção de fórmula).
 */
import { formatarData, formatarDataHora } from '../../../lib/datas.ts'
import { ROTULO_DO_STATUS } from './status.ts'
import { perfilDoLead, resumoDaOrigem, temaDoLead, rotuloDaOpcao } from './ficha.ts'
import { INVESTIMENTO, QUANDO, CRC_SITUACOES } from '../../../config/funil.ts'
import { formatarTelefone } from './texto.ts'
import type { Lead } from './tipos.ts'

export const BOM = '﻿'
export const SEPARADOR = ';'
export const FIM_DE_LINHA = '\r\n'

const INICIOS_PERIGOSOS = /^[=+\-@\t\r]/

/** Texto seguro para uma célula: neutraliza fórmula e escapa `;`, aspas e quebras de linha. */
export function celulaSegura(valor: string | number | boolean | null | undefined): string {
  let texto = valor === null || valor === undefined ? '' : String(valor)
  if (typeof valor !== 'number' && INICIOS_PERIGOSOS.test(texto)) texto = `'${texto}`
  if (/[;"\r\n]/.test(texto)) texto = `"${texto.replace(/"/g, '""')}"`
  return texto
}

export const CABECALHO_DO_CSV: readonly string[] = [
  'Código',
  'Data',
  'Nome',
  'WhatsApp',
  'E-mail',
  'Cidade',
  'UF',
  'Perfil',
  'CRC',
  'Tema',
  'Dificuldade',
  'Quando quer fazer',
  'Investimento',
  'Qualificado',
  'Pontuação',
  'Status',
  'Origem',
  'Campanha',
  'Visto',
  'Anotações',
]

function linhaDoLead(lead: Lead): (string | number)[] {
  const { origem, campanha } = resumoDaOrigem(lead.utm)
  return [
    lead.codigo,
    formatarData(lead.criado_em),
    lead.nome,
    formatarTelefone(lead.whatsapp),
    lead.email ?? '',
    lead.cidade ?? '',
    lead.uf ?? '',
    perfilDoLead(lead) ?? '',
    rotuloDaOpcao(CRC_SITUACOES, lead.crc_situacao) ?? '',
    temaDoLead(lead),
    lead.dificuldade ?? '',
    rotuloDaOpcao(QUANDO, lead.quando) ?? '',
    rotuloDaOpcao(INVESTIMENTO, lead.investimento) ?? '',
    lead.qualificado ? 'Sim' : 'Não',
    lead.pontuacao,
    ROTULO_DO_STATUS[lead.status],
    origem,
    campanha,
    lead.visto_em ? `Sim, em ${formatarDataHora(lead.visto_em)}` : 'Não',
    lead.observacoes ?? '',
  ]
}

/** O arquivo inteiro: BOM, cabeçalho e uma linha por interessado, na ordem recebida. */
export function gerarCsv(leads: readonly Lead[]): string {
  const linhas = [CABECALHO_DO_CSV, ...leads.map(linhaDoLead)]
  return (
    BOM + linhas.map((l) => l.map(celulaSegura).join(SEPARADOR)).join(FIM_DE_LINHA) + FIM_DE_LINHA
  )
}

/** `interessados-2026-11-21.csv`, com a data de Brasília. */
export function nomeDoArquivoCsv(agora: Date): string {
  const [dia, mes, ano] = formatarData(agora).split('/')
  return `interessados-${ano}-${mes}-${dia}.csv`
}
