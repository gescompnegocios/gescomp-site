import { contratacoesDisponiveis } from '../../aluno/agendamento/api.ts'
import type { Aluno } from '../alunos/tipos.ts'
import type { EncontroSimulado } from './encontros-simulados.ts'

type AlunoAgenda = Pick<Aluno, 'id' | 'nome'> & {
  contratacoes: Pick<Aluno['contratacoes'][number], 'id' | 'tema_outro' | 'tema_slug'>[]
  encontros: Aluno['encontros']
}
export type EncontroAgenda = EncontroSimulado & { alunoId?: string }
export function encontrosDaAgenda(alunos: AlunoAgenda[]): EncontroAgenda[] {
  return alunos.flatMap((aluno) =>
    aluno.encontros.map((e) => {
      const contrato = aluno.contratacoes.find((c) => c.id === e.contratacao_id)
      return {
        id: e.id,
        alunoId: aluno.id,
        contratacao: e.contratacao_id,
        aluno: aluno.nome,
        tema: contrato?.tema_outro || contrato?.tema_slug || 'Mentoria',
        inicio: e.inicio,
        fim: e.fim,
        status: e.status as EncontroAgenda['status'],
        remarcacoes: 0,
        link: e.link_reuniao || '',
      }
    }),
  )
}

export function contratosDaAgenda(
  alunos: Pick<Aluno, 'nome' | 'ativo' | 'contratacoes' | 'encontros'>[],
) {
  return alunos
    .filter((aluno) => aluno.ativo)
    .flatMap((aluno) => {
      const aptos = new Set(
        contratacoesDisponiveis(aluno.contratacoes, aluno.encontros).map((c) => c.id),
      )
      return aluno.contratacoes
        .filter((c) => aptos.has(c.id))
        .map((c) => ({
          id: c.id,
          aluno: aluno.nome,
          tema: c.tema_outro || c.tema_slug || 'Mentoria',
          criadoEm: c.criado_em,
        }))
    })
    .sort((a, b) => a.criadoEm.localeCompare(b.criadoEm))
}
