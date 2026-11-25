/** Ponto único de entrada dos modelos de e-mail (E1 a E10). */
export { CORES, renderizarEmail, rodapeTexto } from './layout.ts'
export type { Bloco, ConteudoEmail, EmailRenderizado, Trecho } from './layout.ts'
export { ErroDeModelo } from './base.ts'
export type { EmailComAnexos } from './base.ts'
export {
  emailBoasVindas,
  emailEncontroConfirmado,
  emailEncontroRemarcado,
  emailLembrete24h,
  emailLembreteCadastro,
  emailMaterialDisponivel,
  emailNovaContratacao,
} from './modelos-aluno.ts'
export type {
  VariaveisE1,
  VariaveisE4,
  VariaveisE5,
  VariaveisE6,
  VariaveisE8,
  VariaveisE9,
  VariaveisE10,
} from './modelos-aluno.ts'
export {
  emailEncontroAgendadoPeloAluno,
  emailNovoAluno,
  emailNovoInteressado,
} from './modelos-gabriela.ts'
export type { VariaveisE2, VariaveisE3, VariaveisE7 } from './modelos-gabriela.ts'
