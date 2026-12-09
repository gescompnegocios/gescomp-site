import { ArrowDown, ArrowUp, ArrowUpDown } from 'lucide-react'
import { formatarData, formatarHora } from '@/lib/datas'
import { cn } from '@/lib/cn'
import { linkDoWhatsApp, perfilDoLead, temaCurto } from './ficha'
import type { Ordem } from './filtros'
import { SeloDeStatus } from './SeloDeStatus'
import type { Lead } from './tipos'

type Props = {
  itens: readonly Lead[]
  ordem: Ordem
  aoMudarOrdem: (ordem: Ordem) => void
  aoAbrir: (lead: Lead) => void
}

/** Ponto de destaque dos não vistos, com o texto para leitores de tela. */
function MarcaDeNaoVisto({ visivel }: { visivel: boolean }) {
  // Sem o ponto, reserva o mesmo espaço para os nomes ficarem alinhados.
  if (!visivel) return <span aria-hidden="true" className="inline-block size-2.5 shrink-0" />
  return (
    <>
      <span
        aria-hidden="true"
        className="mt-[0.45em] inline-block size-2.5 shrink-0 rounded-full bg-petroleo"
      />
      <span className="sr-only">Ainda não visto. </span>
    </>
  )
}

function LinkDoWhatsApp({ lead, className }: { lead: Lead; className?: string }) {
  const link = linkDoWhatsApp(lead)
  if (!link) {
    return <span className="text-sm text-texto-2">WhatsApp inválido</span>
  }
  return (
    <a
      href={link}
      target="_blank"
      rel="noopener noreferrer"
      className={cn(
        'inline-flex min-h-11 items-center gap-2 rounded-botao px-3 font-semibold text-petroleo no-underline hover:bg-agua',
        className,
      )}
      aria-label={`Abrir WhatsApp de ${lead.nome} (abre em outra aba)`}
      title="Abrir WhatsApp"
    >
      <img src="/img/whatsapp-logo-verde.svg" className="size-5 shrink-0" alt="" />
      <span className="xl:sr-only">Abrir WhatsApp</span>
    </a>
  )
}

function Pontuacao({ lead }: { lead: Lead }) {
  return (
    <>
      <span className="font-semibold tabular-nums">{lead.pontuacao}</span>
      <span className="block text-sm text-texto-2">
        {lead.qualificado ? 'Qualificado' : 'Não qualificado'}
      </span>
    </>
  )
}

function CabecalhoOrdenavel({
  rotulo,
  ativo,
  sentido,
  aoClicar,
  alinharADireita,
  largura,
}: {
  rotulo: string
  ativo: boolean
  sentido: 'asc' | 'desc'
  aoClicar: () => void
  alinharADireita?: boolean
  largura: string
}) {
  const Icone = !ativo ? ArrowUpDown : sentido === 'asc' ? ArrowUp : ArrowDown
  return (
    <th
      scope="col"
      aria-sort={ativo ? (sentido === 'asc' ? 'ascending' : 'descending') : 'none'}
      className={cn('px-3 py-2 font-semibold', largura, alinharADireita && 'text-right')}
    >
      <button
        type="button"
        onClick={aoClicar}
        className={cn(
          'inline-flex min-h-11 items-center gap-1.5 rounded-botao px-1 font-semibold hover:text-petroleo',
          ativo ? 'text-petroleo' : 'text-texto-2',
        )}
      >
        {rotulo}
        <Icone className="size-4" aria-hidden="true" />
      </button>
    </th>
  )
}

/** Tabela do computador (a partir de 1280 px). */
function Tabela({ itens, ordem, aoMudarOrdem, aoAbrir }: Props) {
  return (
    <div className="hidden overflow-hidden rounded-card border border-linha bg-superficie xl:block">
      <table className="w-full table-fixed text-left">
        <caption className="sr-only">Interessados que responderam o funil</caption>
        <thead className="border-b border-linha bg-campo text-sm">
          <tr>
            <CabecalhoOrdenavel
              rotulo="Data"
              largura="w-[11%]"
              ativo={ordem === 'recentes' || ordem === 'antigos'}
              sentido={ordem === 'antigos' ? 'asc' : 'desc'}
              aoClicar={() => aoMudarOrdem(ordem === 'recentes' ? 'antigos' : 'recentes')}
            />
            <th scope="col" className="w-[22%] px-3 py-2 font-semibold text-texto-2">
              Nome
            </th>
            <th scope="col" className="w-[17%] px-3 py-2 font-semibold text-texto-2">
              Tema
            </th>
            <th scope="col" className="w-[16%] px-3 py-2 font-semibold text-texto-2">
              Perfil
            </th>
            <CabecalhoOrdenavel
              rotulo="Pontos"
              largura="w-[14%]"
              ativo={ordem === 'pontos_desc' || ordem === 'pontos_asc'}
              sentido={ordem === 'pontos_asc' ? 'asc' : 'desc'}
              aoClicar={() => aoMudarOrdem(ordem === 'pontos_desc' ? 'pontos_asc' : 'pontos_desc')}
            />
            <th scope="col" className="w-[13%] px-3 py-2 font-semibold text-texto-2">
              Status
            </th>
            <th scope="col" className="w-[7%] px-3 py-2 text-right font-semibold text-texto-2">
              Ações
            </th>
          </tr>
        </thead>
        <tbody>
          {itens.map((lead) => {
            const naoVisto = lead.visto_em === null
            return (
              <tr
                key={lead.id}
                onClick={() => aoAbrir(lead)}
                className={cn(
                  'cursor-pointer border-b border-linha last:border-b-0 hover:bg-campo',
                  naoVisto && 'bg-agua/45',
                )}
              >
                <td className="px-3 py-3 align-top text-sm whitespace-nowrap">
                  <span className="tabular-nums">{formatarData(lead.criado_em)}</span>
                  <span className="block text-texto-2 tabular-nums">
                    {formatarHora(lead.criado_em)}
                  </span>
                </td>
                <td className="px-3 py-3 align-top">
                  <div className="flex items-start gap-2">
                    <MarcaDeNaoVisto visivel={naoVisto} />
                    <div className="min-w-0">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation()
                          aoAbrir(lead)
                        }}
                        className={cn(
                          'block max-w-full rounded-sm text-left break-words text-texto underline-offset-4 hover:underline',
                          naoVisto ? 'font-bold' : 'font-semibold',
                        )}
                      >
                        {lead.nome}
                      </button>
                      <span className="block text-sm text-texto-2 tabular-nums">{lead.codigo}</span>
                    </div>
                  </div>
                </td>
                <td className="px-3 py-3 align-top text-sm break-words">{temaCurto(lead)}</td>
                <td className="px-3 py-3 align-top text-sm break-words">
                  {perfilDoLead(lead) ?? <span className="text-texto-2">Não informado</span>}
                </td>
                <td className="px-3 py-3 align-top text-sm">
                  <Pontuacao lead={lead} />
                </td>
                <td className="px-3 py-3 align-top text-sm">
                  <SeloDeStatus status={lead.status} />
                </td>
                <td
                  className="px-3 py-1.5 text-right align-top"
                  onClick={(e) => e.stopPropagation()}
                >
                  <LinkDoWhatsApp lead={lead} />
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}

/** Cards do celular e do tablet (abaixo de 1280 px). */
function Cartoes({ itens, aoAbrir }: Pick<Props, 'itens' | 'aoAbrir'>) {
  return (
    <ul className="flex flex-col gap-3 xl:hidden">
      {itens.map((lead) => {
        const naoVisto = lead.visto_em === null
        return (
          <li
            key={lead.id}
            className={cn(
              'overflow-hidden rounded-botao border border-linha bg-superficie',
              naoVisto && 'border-petroleo/50 bg-agua/45',
            )}
          >
            <button
              type="button"
              onClick={() => aoAbrir(lead)}
              className="block w-full px-4 py-3 text-left"
            >
              <span className="flex items-start justify-between gap-3">
                <span className="flex min-w-0 items-start gap-2">
                  <MarcaDeNaoVisto visivel={naoVisto} />
                  <span
                    className={cn(
                      'min-w-0 break-words text-texto',
                      naoVisto ? 'font-bold' : 'font-semibold',
                    )}
                  >
                    {lead.nome}
                  </span>
                </span>
                <span className="shrink-0 text-sm text-texto-2 tabular-nums">
                  {formatarData(lead.criado_em)}
                </span>
              </span>
              <span className="mt-1 block text-sm break-words text-texto-2">{temaCurto(lead)}</span>
              <span className="mt-2 block text-sm text-texto-2">
                <span className="tabular-nums">{lead.codigo}</span>
                {' · '}
                <span className="tabular-nums">{lead.pontuacao} pontos</span>
              </span>
              <span className="mt-2 block">
                <SeloDeStatus status={lead.status} />
              </span>
            </button>
            <div className="border-t border-linha px-1 py-0.5">
              <LinkDoWhatsApp lead={lead} />
            </div>
          </li>
        )
      })}
    </ul>
  )
}

export function ListaDeInteressados(props: Props) {
  return (
    <>
      <Tabela {...props} />
      <Cartoes itens={props.itens} aoAbrir={props.aoAbrir} />
    </>
  )
}
