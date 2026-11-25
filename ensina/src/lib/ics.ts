/**
 * Arquivo .ics (RFC 5545) e link do Google Agenda para os encontros da GESCOMP Ensina.
 *
 * ATENÇÃO: este arquivo existe em DUAS cópias idênticas, sem imports:
 *   - supabase/functions/_shared/ics.ts   (Edge Functions, anexo dos e-mails E5 e E6)
 *   - ensina/src/lib/ics.ts               (botão "Salvar na agenda" da área do aluno)
 * Edite as duas juntas. O teste `ics.test.ts` falha se elas ficarem diferentes.
 *
 * Regras (01-produto/emails.md):
 *  - METHOD:PUBLISH; UID fixo por encontro (`encontro-<id>@gescompnegocios.com.br`), que não muda
 *    na remarcação, para a agenda atualizar o evento em vez de criar outro;
 *  - SEQUENCE = número de remarcações (`encontros.remarcacoes`);
 *  - DTSTART/DTEND em UTC (sufixo Z). O evento é o mesmo instante em qualquer fuso e aparece em
 *    horário de Brasília para quem usa Brasília, então não precisa de VTIMEZONE;
 *  - duração padrão de 90 minutos (1h30), ou o `fim` do encontro quando informado;
 *  - linhas terminadas em CRLF e dobradas em 75 octetos (UTF-8, sem partir um caractere).
 */

export const DOMINIO_UID = 'gescompnegocios.com.br'
export const DURACAO_PADRAO_MINUTOS = 90
export const NOME_ARQUIVO_ICS = 'encontro.ics'
export const FUSO_DA_AGENDA = 'America/Sao_Paulo'

export interface DadosEncontroIcs {
  /** Id do encontro (uuid). Vira o UID, que é fixo. */
  id: string
  /** Título do tema (ex.: "Folha de pagamento"). */
  tema: string
  inicio: string | Date
  /** Fim do encontro. Sem ele vale `inicio` + `duracaoMinutos`. */
  fim?: string | Date | null
  duracaoMinutos?: number
  /** `encontros.remarcacoes`: vira o SEQUENCE. */
  remarcacoes?: number
  /** Link do Zoom (vai em LOCATION e URL). */
  linkReuniao?: string | null
  /** Endereço da área do aluno (vai na descrição). */
  urlAreaAluno?: string | null
  numero?: number | null
  encontrosTotal?: number | null
  /** Instante de geração (DTSTAMP). Sem ele usa a hora atual. */
  geradoEm?: string | Date
}

function paraData(valor: string | Date, rotulo: string): Date {
  const data = valor instanceof Date ? valor : new Date(valor)
  if (Number.isNaN(data.getTime()))
    throw new RangeError(`${rotulo} inválido para o arquivo de agenda.`)
  return data
}

/** 20261125T220000Z */
export function formatarUtc(data: Date): string {
  return data.toISOString().replace(/[-:]|\.\d{3}/g, '')
}

function calcularFim(d: DadosEncontroIcs, inicio: Date): Date {
  if (d.fim) {
    const fim = paraData(d.fim, 'Fim')
    if (fim.getTime() <= inicio.getTime())
      throw new RangeError('O fim do encontro deve ser depois do início.')
    return fim
  }
  const minutos = d.duracaoMinutos ?? DURACAO_PADRAO_MINUTOS
  if (!Number.isFinite(minutos) || minutos <= 0) throw new RangeError('Duração inválida.')
  return new Date(inicio.getTime() + minutos * 60_000)
}

function validarId(id: string): string {
  if (!/^[A-Za-z0-9-]{1,64}$/.test(id))
    throw new TypeError('Id do encontro inválido para o arquivo de agenda.')
  return id
}

/** Só endereços http(s), sem espaços nem caracteres de controle. */
function linkSeguro(valor: string | null | undefined): string | null {
  if (!valor) return null
  try {
    const url = new URL(valor)
    if (url.protocol !== 'https:' && url.protocol !== 'http:') return null
    return url.toString()
  } catch {
    return null
  }
}

/** Texto (valor TEXT do RFC 5545): barra, ponto e vírgula, vírgula e quebras de linha. */
export function escaparTextoIcs(valor: string): string {
  return (
    valor
      .replace(/\\/g, '\\\\')
      .replace(/;/g, '\\;')
      .replace(/,/g, '\\,')
      .replace(/\r\n|\r|\n/g, '\\n')
      // eslint-disable-next-line no-control-regex
      .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, '')
  )
}

const CODIFICADOR = new TextEncoder()

/** Dobra a linha em até 75 octetos; as continuações começam com um espaço. */
export function dobrarLinha(linha: string): string {
  if (CODIFICADOR.encode(linha).length <= 75) return linha
  const partes: string[] = []
  let atual = ''
  let tamanho = 0
  let limite = 75
  for (const letra of linha) {
    const bytes = CODIFICADOR.encode(letra).length
    if (tamanho + bytes > limite) {
      partes.push(atual)
      atual = ''
      tamanho = 0
      limite = 74 // o espaço inicial da continuação também conta
    }
    atual += letra
    tamanho += bytes
  }
  if (atual) partes.push(atual)
  return partes.join('\r\n ')
}

export function uidDoEncontro(id: string): string {
  return `encontro-${validarId(id)}@${DOMINIO_UID}`
}

function titulo(tema: string): string {
  return `Mentoria GESCOMP Ensina: ${tema.replace(/\s+/g, ' ').trim()}`
}

function descricao(d: DadosEncontroIcs): string {
  const linhas: string[] = []
  if (d.numero && d.encontrosTotal) linhas.push(`Encontro ${d.numero} de ${d.encontrosTotal}.`)
  const area = linkSeguro(d.urlAreaAluno)
  if (area) linhas.push(`Área do aluno: ${area}`)
  const zoom = linkSeguro(d.linkReuniao)
  if (zoom) linhas.push(`Link do Zoom: ${zoom}`)
  return linhas.join('\n')
}

/** Gera o conteúdo do arquivo `encontro.ics`. */
export function criarIcs(d: DadosEncontroIcs): string {
  const inicio = paraData(d.inicio, 'Início')
  const fim = calcularFim(d, inicio)
  const geradoEm = d.geradoEm ? paraData(d.geradoEm, 'Data de geração') : new Date()
  const sequencia = Math.max(0, Math.trunc(d.remarcacoes ?? 0))
  const zoom = linkSeguro(d.linkReuniao)
  const texto = descricao(d)

  const linhas = [
    'BEGIN:VCALENDAR',
    'PRODID:-//GESCOMP//GESCOMP Ensina//PT-BR',
    'VERSION:2.0',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:${uidDoEncontro(d.id)}`,
    `DTSTAMP:${formatarUtc(geradoEm)}`,
    `DTSTART:${formatarUtc(inicio)}`,
    `DTEND:${formatarUtc(fim)}`,
    `SEQUENCE:${sequencia}`,
    `SUMMARY:${escaparTextoIcs(titulo(d.tema))}`,
  ]
  if (zoom) {
    linhas.push(`LOCATION:${escaparTextoIcs(zoom)}`)
    linhas.push(`URL:${zoom}`)
  }
  if (texto) linhas.push(`DESCRIPTION:${escaparTextoIcs(texto)}`)
  linhas.push('STATUS:CONFIRMED', 'TRANSP:OPAQUE', 'END:VEVENT', 'END:VCALENDAR')
  return linhas.map(dobrarLinha).join('\r\n') + '\r\n'
}

/** Link "Adicionar ao Google Agenda". O Google recebe o horário em UTC e o fuso de Brasília. */
export function linkGoogleAgenda(d: DadosEncontroIcs): string {
  const inicio = paraData(d.inicio, 'Início')
  const fim = calcularFim(d, inicio)
  const zoom = linkSeguro(d.linkReuniao)
  const partes = [
    'action=TEMPLATE',
    `text=${encodeURIComponent(titulo(d.tema))}`,
    `dates=${formatarUtc(inicio)}/${formatarUtc(fim)}`,
    `ctz=${encodeURIComponent(FUSO_DA_AGENDA)}`,
  ]
  const texto = descricao(d)
  if (texto) partes.push(`details=${encodeURIComponent(texto)}`)
  if (zoom) partes.push(`location=${encodeURIComponent(zoom)}`)
  return `https://calendar.google.com/calendar/render?${partes.join('&')}`
}

/** Endereço `data:` para baixar o .ics direto do navegador (botão "Salvar na agenda"). */
export function enderecoDeDadosIcs(ics: string): string {
  return `data:text/calendar;charset=utf-8,${encodeURIComponent(ics)}`
}
