export type StatusDoAluno = 'ativo' | 'inativo'
export type Contratacao = {
  id: string
  tema_slug: string | null
  tema_outro: string | null
  encontros_total: number
  valor: number
  forma_pagamento: string
  pago_em: string | null
  status: string
  criado_em: string
}
export type Encontro = {
  id: string
  contratacao_id: string
  numero: number
  inicio: string
  fim: string
  status: string
  link_reuniao: string | null
}
export type Material = {
  id: string
  contratacao_id: string
  encontro_id: string | null
  titulo: string
  arquivo_path: string
  nome_arquivo: string
  mime: string | null
  tamanho_bytes: number | null
  criado_em: string
}
export type Aluno = {
  id: string
  nome: string
  email: string
  whatsapp: string
  cidade: string | null
  uf: string | null
  tema: string
  formato: string
  progresso: string
  proximo_encontro: string | null
  status: StatusDoAluno
  ativo: boolean
  criado_em: string
  respostas: Record<string, string | null>
  contratacoes: Contratacao[]
  encontros: Encontro[]
  materiais: Material[]
  nota: string
}
export type DadosEditaveis = Pick<Aluno, 'nome' | 'email' | 'whatsapp' | 'cidade' | 'uf'>
export type NovaContratacao = Pick<
  Contratacao,
  'tema_slug' | 'tema_outro' | 'encontros_total' | 'valor' | 'forma_pagamento' | 'pago_em'
>
