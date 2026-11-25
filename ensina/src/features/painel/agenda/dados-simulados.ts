/**
 * Dados FICTÍCIOS da agenda para o modo de demonstração (`VITE_PAINEL_SIMULADO=true`) e para os testes.
 * Nada aqui é dado real da cliente: a disponibilidade é o exemplo do pacote (P7, segunda a sexta,
 * 19h às 22h) e os bloqueios e encontros são inventados em datas relativas a "agora".
 */
import { deBrasiliaParaInstante } from '../../../lib/datas.ts'
import { diaDeBrasilia, somarDias } from './horarios.ts'
import {
  CONFIGURACOES_PADRAO,
  type Bloqueio,
  type Configuracoes,
  type EncontroOcupado,
  type FaixaDeDisponibilidade,
  type FormatoDoCatalogo,
} from './tipos.ts'

export type DadosSimulados = {
  configuracoes: Configuracoes
  faixas: FaixaDeDisponibilidade[]
  bloqueios: Bloqueio[]
  encontros: EncontroOcupado[]
  formatos: FormatoDoCatalogo[]
}

/** Os três formatos do encarte (iguais aos da tabela `formatos` do pacote). */
export function formatosDeExemplo(): FormatoDoCatalogo[] {
  return [
    {
      encontros: 1,
      nome: 'Mentoria individual',
      valor_centavos: 15000,
      destaque: false,
      ativo: true,
    },
    {
      encontros: 2,
      nome: 'Treinamento específico',
      valor_centavos: 27000,
      destaque: false,
      ativo: true,
    },
    {
      encontros: 4,
      nome: 'Pacote de mentoria',
      valor_centavos: 50000,
      destaque: true,
      ativo: true,
    },
  ]
}

/** Segunda a sexta, 19:00 às 22:00 (exemplo P7). */
export function faixasDeExemplo(): FaixaDeDisponibilidade[] {
  return [1, 2, 3, 4, 5].map((dia) => ({
    id: `sim-faixa-${dia}`,
    dia_semana: dia,
    hora_inicio: '19:00',
    hora_fim: '22:00',
  }))
}

export function gerarDadosSimulados(agora: Date): DadosSimulados {
  const hoje = diaDeBrasilia(agora)
  const local = (deslocamento: number, hora: string) =>
    deBrasiliaParaInstante(`${somarDias(hoje, deslocamento)}T${hora}:00`).toISOString()

  return {
    configuracoes: { ...CONFIGURACOES_PADRAO },
    faixas: faixasDeExemplo(),
    formatos: formatosDeExemplo(),
    bloqueios: [
      {
        id: 'sim-bloqueio-1',
        inicio: local(-3, '19:00'),
        fim: local(-3, '21:00'),
        motivo: 'Compromisso pessoal',
        criado_em: local(-8, '10:00'),
      },
      {
        id: 'sim-bloqueio-2',
        inicio: local(3, '00:00'),
        fim: local(4, '00:00'),
        motivo: 'Folga',
        criado_em: local(-1, '09:30'),
      },
      {
        id: 'sim-bloqueio-3',
        inicio: local(5, '19:00'),
        fim: local(5, '20:30'),
        motivo: null,
        criado_em: local(-1, '09:40'),
      },
    ],
    encontros: [
      { inicio: local(1, '19:00'), fim: local(1, '20:30'), status: 'agendado' },
      { inicio: local(2, '20:45'), fim: local(2, '22:15'), status: 'agendado' },
    ],
  }
}
