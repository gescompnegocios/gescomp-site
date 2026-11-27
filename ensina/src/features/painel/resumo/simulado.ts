import { TEMAS } from '@/config/funil'
import { obterAlunosSimulados } from '../alunos/estado-simulado'
import { lerEncontros } from '../agenda/encontros-simulados'
import { gerarLeadsSimulados } from '../interessados/dados-simulados'
import type { Fila, ItemResumo, Resumo } from './dados'

const diaSP = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'America/Sao_Paulo',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
})
const diaMs = 24 * 60 * 60 * 1000

export function resumoSimulado(agora = new Date()): Resumo {
  const alunos = obterAlunosSimulados()
  const gravados = lerEncontros()
  const diaAtual = diaSP.format(agora)
  const hojeUTC = Date.parse(diaAtual + 'T00:00:00Z')
  const inicioSemana = hojeUTC - ((new Date(hojeUTC).getUTCDay() + 6) % 7) * diaMs
  const fichas = new Map(
    alunos.flatMap((aluno) => aluno.contratacoes.map((c) => [c.id, aluno] as const)),
  )
  const nomes = new Map(alunos.map((aluno) => [aluno.id, aluno]))
  const porId = new Map<string, ItemResumo & { status: string }>(
    alunos.flatMap((aluno) =>
      aluno.encontros.map(
        (e) =>
          [
            e.id,
            {
              id: e.id,
              alunoId: aluno.id,
              titulo: aluno.nome,
              descricao: aluno.tema,
              quando: e.inicio,
              alerta: false,
              status: e.status,
            },
          ] as const,
      ),
    ),
  )
  for (const e of gravados) {
    porId.set(e.id, {
      id: e.id,
      alunoId: fichas.get(e.contratacao)?.id ?? null,
      titulo: e.aluno,
      descricao: e.tema,
      quando: e.inicio,
      alerta: false,
      status: e.status,
    })
  }
  const encontros = [...porId.values()]
  const agendados = encontros.filter((e) => e.status === 'agendado')
  const agendadosContratos = new Set([
    ...gravados.filter((e) => e.status === 'agendado').map((e) => e.contratacao),
    ...alunos.flatMap((aluno) =>
      aluno.encontros.filter((e) => e.status === 'agendado').map((e) => e.contratacao_id),
    ),
  ])
  const leads = gerarLeadsSimulados(agora)
  const lead = (l: (typeof leads)[number]): ItemResumo => ({
    id: l.codigo,
    alunoId: null,
    titulo: l.nome,
    descricao:
      l.tema_outro ?? TEMAS.find((t) => t.id === l.tema_slug)?.rotulo ?? 'Tema não informado',
    quando: l.criado_em,
    alerta: false,
  })
  const listas: Record<Fila, ItemResumo[]> = {
    interessados: leads
      .filter((l) => l.qualificado && !l.visto_em && ['novo', 'em_conversa'].includes(l.status))
      .map(lead),
    ultimos: leads.map(lead),
    aguardando: alunos
      .filter((aluno) => aluno.ativo)
      .flatMap((aluno) => {
        const contrato = aluno.contratacoes
          .filter((c) => c.status === 'aguardando_agendamento' && !agendadosContratos.has(c.id))
          .sort((a, b) => a.criado_em.localeCompare(b.criado_em))[0]
        if (!contrato) return []
        return [
          {
            id: aluno.id,
            alunoId: aluno.id,
            titulo: aluno.nome,
            descricao: contrato.tema_outro ?? contrato.tema_slug ?? 'Mentoria',
            quando: contrato.criado_em,
            alerta: agora.getTime() - Date.parse(contrato.criado_em) > 5 * diaMs,
          },
        ]
      }),
    hoje: agendados.filter((e) => diaSP.format(new Date(e.quando)) === diaAtual),
    semana: agendados.filter((e) => {
      const d = Date.parse(diaSP.format(new Date(e.quando)) + 'T00:00:00Z')
      return d >= inicioSemana && d < inicioSemana + 7 * diaMs
    }),
    proximos: agendados.filter(
      (e) =>
        Date.parse(e.quando) >= agora.getTime() &&
        Date.parse(e.quando) < agora.getTime() + 7 * diaMs,
    ),
    materiais: encontros.filter(
      (e) =>
        e.status === 'realizado' &&
        !(e.alunoId && nomes.get(e.alunoId)?.materiais.some((m) => m.encontro_id === e.id)),
    ),
    falhas: [],
  }
  return Object.fromEntries(
    Object.entries(listas).map(([fila, itens]) => {
      const recentes = ['interessados', 'ultimos', 'materiais', 'falhas'].includes(fila)
      itens.sort((a, b) => (Date.parse(a.quando) - Date.parse(b.quando)) * (recentes ? -1 : 1))
      return [fila, { total: itens.length, itens: itens.slice(0, 50) }]
    }),
  )
}
