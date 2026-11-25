/** Caminhos do app, em um só lugar (ver 01-produto/telas.md). */
export const ROTAS = {
  inicio: '/',
  funil: '/quero-minha-mentoria',
  funilObrigado: '/quero-minha-mentoria/obrigado',
  cadastro: (token: string) => `/cadastro/${token}`,
  entrar: '/entrar',
  esqueciSenha: '/esqueci-a-senha',
  redefinirSenha: '/redefinir-senha',
  regras: '/regras',
  privacidade: '/privacidade',
  aluno: {
    inicio: '/aluno',
    agendar: '/aluno/agendar',
    materiais: '/aluno/materiais',
    perfil: '/aluno/perfil',
  },
  painel: {
    resumo: '/painel',
    interessados: '/painel/interessados',
    alunos: '/painel/alunos',
    aluno: (id: string) => `/painel/alunos/${id}`,
    agenda: '/painel/agenda',
    disponibilidade: '/painel/disponibilidade',
    configuracoes: '/painel/configuracoes',
    meusDados: '/painel/meus-dados',
  },
} as const
