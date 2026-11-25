import { createContext, useContext, useEffect, useMemo, useSyncExternalStore } from 'react'
import type { Papel, PerfilDoUsuario, UsuarioAuth } from './api'
import type { ControladorDeSessao, ResultadoDaEntrada } from './controlador'
import type { EstadoDaSessao } from './estado'

export const ContextoDaSessao = createContext<ControladorDeSessao | null>(null)

export type Sessao = {
  estado: EstadoDaSessao
  carregando: boolean
  usuario: UsuarioAuth | null
  perfil: PerfilDoUsuario | null
  papel: Papel | null
  entrar: (email: string, senha: string) => Promise<ResultadoDaEntrada>
  sair: () => Promise<void>
  recarregarPerfil: () => Promise<void>
  recuperarSenha: (email: string) => Promise<void>
  definirNovaSenha: (novaSenha: string) => Promise<void>
  trocarSenha: (senhaAtual: string, novaSenha: string) => Promise<void>
  abrirLinkDeRecuperacaoSimulado: () => Promise<boolean>
}

/**
 * Usuário, perfil e papel da sessão atual. Na primeira vez que alguma tela usa este hook, a sessão é
 * restaurada (as páginas públicas, que não o usam, nem tocam no Supabase).
 */
export function useSessao(): Sessao {
  const controlador = useContext(ContextoDaSessao)
  if (!controlador) throw new Error('useSessao precisa estar dentro de <ProvedorDeSessao>.')

  useEffect(() => {
    void controlador.iniciar()
  }, [controlador])

  const estado = useSyncExternalStore(
    controlador.assinar,
    controlador.obterEstado,
    controlador.obterEstado,
  )

  // As ações têm identidade estável (não mudam a cada troca de estado): podem ir em dependências de efeitos.
  const acoes = useMemo(
    () => ({
      entrar: (email: string, senha: string) => controlador.entrar(email, senha),
      sair: () => controlador.sair(),
      recarregarPerfil: () => controlador.recarregarPerfil(),
      recuperarSenha: (email: string) => controlador.recuperarSenha(email),
      definirNovaSenha: (nova: string) => controlador.definirNovaSenha(nova),
      trocarSenha: (atual: string, nova: string) => controlador.trocarSenha(atual, nova),
      abrirLinkDeRecuperacaoSimulado: () => controlador.abrirLinkDeRecuperacaoSimulado(),
    }),
    [controlador],
  )

  return useMemo<Sessao>(() => {
    const autenticado = estado.tipo === 'autenticado'
    return {
      estado,
      carregando: estado.tipo === 'carregando',
      usuario: autenticado || estado.tipo === 'perfil-indisponivel' ? estado.usuario : null,
      perfil: autenticado ? estado.perfil : null,
      papel: autenticado ? estado.perfil.papel : null,
      ...acoes,
    }
  }, [estado, acoes])
}
