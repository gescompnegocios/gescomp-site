/** Fábrica de fichas FICTÍCIAS para os testes (nenhum dado real). */
import type { Lead } from './tipos.ts'

export function fabricarLead(sobrescrever: Partial<Lead> = {}): Lead {
  return {
    id: '00000000-0000-4000-8000-000000000001',
    codigo: 'GE-4F7K',
    nome: 'Maria Teste da Silva',
    whatsapp: '5579900000012',
    email: 'maria@example.com',
    cidade: 'Aracaju',
    uf: 'SE',
    perfil: 'Estudante de Ciências Contábeis',
    crc_situacao: 'Não',
    tema_slug: 'mei-na-pratica',
    tema_outro: null,
    dificuldade: 'Quero entender o DAS e a DASN.',
    quando: 'O quanto antes',
    investimento: 'Sim',
    qualificado: true,
    pontuacao: 80,
    status: 'novo',
    utm: { utm_source: 'instagram' },
    observacoes: null,
    visto_em: null,
    criado_em: '2026-11-20T15:00:00.000Z',
    atualizado_em: '2026-11-20T15:00:00.000Z',
    ...sobrescrever,
  }
}
