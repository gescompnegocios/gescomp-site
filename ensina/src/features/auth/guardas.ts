/**
 * Decisão dos guardas de rota, sem React: dado o estado da sessão, a área pedida e o caminho,
 * diz o que fazer. É a única regra de acesso do navegador (a segurança de verdade é a RLS).
 *
 *   papel  | /aluno          | /painel
 *   -------+-----------------+----------------
 *   aluno  | permitir        | -> /aluno
 *   aluno desativado | aviso | -> /aluno
 *   admin  | -> /painel      | permitir
 *   sem sessão | -> /entrar?voltar=<rota> (ou /entrar se acabou de sair)
 *   carregando | esqueleto (nada protegido aparece)
 */
import { ROTAS } from '../../config/rotas.ts'
import type { EstadoDaSessao } from './estado.ts'
import { enderecoDeEntrar, rotaInicialDoPapel } from './redirecionamento.ts'

export type AreaProtegida = 'aluno' | 'painel'

export type DecisaoDeAcesso =
  | { tipo: 'carregando' }
  | { tipo: 'permitir' }
  | { tipo: 'redirecionar'; para: string }
  | { tipo: 'desativado' }
  | { tipo: 'erro-de-perfil' }

export function decidirAcesso(
  estado: EstadoDaSessao,
  area: AreaProtegida,
  caminhoPedido: string,
): DecisaoDeAcesso {
  switch (estado.tipo) {
    case 'carregando':
      return { tipo: 'carregando' }
    case 'sem-sessao':
      return {
        tipo: 'redirecionar',
        para: estado.motivo === 'saiu' ? ROTAS.entrar : enderecoDeEntrar(caminhoPedido),
      }
    case 'perfil-indisponivel':
      return { tipo: 'erro-de-perfil' }
    case 'autenticado': {
      const { papel, ativo } = estado.perfil
      const areaDoPapel = papel === 'admin' ? 'painel' : 'aluno'
      if (area !== areaDoPapel) return { tipo: 'redirecionar', para: rotaInicialDoPapel(papel) }
      if (papel === 'aluno' && !ativo) return { tipo: 'desativado' }
      return { tipo: 'permitir' }
    }
  }
}

/** Tela de login com sessão já aberta: manda a pessoa para onde ela deveria estar. */
export type DecisaoDaTelaDeLogin =
  { tipo: 'carregando' } | { tipo: 'mostrar' } | { tipo: 'redirecionar'; para: string }

export function decidirTelaDeLogin(
  estado: EstadoDaSessao,
  destinoSeguro: (papel: 'admin' | 'aluno') => string,
): DecisaoDaTelaDeLogin {
  switch (estado.tipo) {
    case 'carregando':
      return { tipo: 'carregando' }
    case 'autenticado':
      return { tipo: 'redirecionar', para: destinoSeguro(estado.perfil.papel) }
    default:
      return { tipo: 'mostrar' }
  }
}
