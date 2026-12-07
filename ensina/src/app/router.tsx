import { createBrowserRouter } from 'react-router-dom'
import { ROTAS } from '@/config/rotas'
import { AUTH_SIMULADA, obterAgendaSimulada } from '@/features/auth/cliente'

import { LayoutPublico } from './layouts/LayoutPublico'
import { RaizDoApp } from './RaizDoApp'
import { ErroDeRota } from './paginas/ErroDeRota'
import { NaoEncontrada } from './paginas/NaoEncontrada'
import { PaginaInicial } from './paginas/publico/PaginaInicial'

export const roteador = createBrowserRouter([
  {
    element: <RaizDoApp />,
    hydrateFallbackElement: (
      <main className="grid min-h-dvh place-items-center bg-chao text-petroleo-escuro">
        <p role="status">Carregando…</p>
      </main>
    ),
    children: [
      {
        element: <LayoutPublico />,
        errorElement: <ErroDeRota />,
        children: [
          { path: ROTAS.inicio, element: <PaginaInicial /> },
          {
            path: ROTAS.funil,
            lazy: async () => ({
              Component: (await import('./paginas/publico/PaginaFunil')).PaginaFunil,
            }),
          },
          {
            path: ROTAS.funilObrigado,
            lazy: async () => ({
              Component: (await import('./paginas/publico/PaginaFunilObrigado'))
                .PaginaFunilObrigado,
            }),
          },
          {
            path: '/cadastro/:token',
            lazy: async () => ({
              Component: (await import('./paginas/publico/PaginaCadastro')).PaginaCadastro,
            }),
          },
          {
            path: ROTAS.entrar,
            lazy: async () => ({
              Component: (await import('./paginas/publico/PaginaEntrar')).PaginaEntrar,
            }),
          },
          {
            path: ROTAS.esqueciSenha,
            lazy: async () => ({
              Component: (await import('./paginas/publico/PaginaEsqueciSenha')).PaginaEsqueciSenha,
            }),
          },
          {
            path: ROTAS.redefinirSenha,
            lazy: async () => ({
              Component: (await import('./paginas/publico/PaginaRedefinirSenha'))
                .PaginaRedefinirSenha,
            }),
          },
          {
            path: ROTAS.regras,
            lazy: async () => ({
              Component: (await import('./paginas/publico/PaginaRegras')).PaginaRegras,
            }),
          },
          {
            path: ROTAS.privacidade,
            lazy: async () => ({
              Component: (await import('./paginas/publico/PaginaPrivacidade')).PaginaPrivacidade,
            }),
          },
          {
            path: ROTAS.cookies,
            lazy: async () => ({
              Component: (await import('./paginas/publico/PaginaCookies')).PaginaCookies,
            }),
          },
          {
            path: ROTAS.seusDireitos,
            lazy: async () => ({
              Component: (await import('./paginas/publico/PaginaSeusDireitos')).PaginaSeusDireitos,
            }),
          },
          { path: '*', element: <NaoEncontrada /> },
        ],
      },
      {
        path: '/aluno',
        lazy: async () => ({ Component: (await import('./layouts/LayoutAluno')).LayoutAluno }),
        errorElement: <ErroDeRota />,
        children: [
          {
            index: true,
            lazy: async () => ({
              Component: (await import('./paginas/aluno/PaginaAlunoInicio')).PaginaAlunoInicio,
            }),
          },
          {
            path: 'agendar',
            lazy: async () => ({
              Component: (await import('./paginas/aluno/PaginaAlunoAgendar')).PaginaAlunoAgendar,
            }),
          },
          {
            path: 'materiais',
            lazy: async () => ({
              Component: (await import('./paginas/aluno/PaginaAlunoMateriais'))
                .PaginaAlunoMateriais,
            }),
          },
          {
            path: 'perfil',
            lazy: async () => ({
              Component: (await import('./paginas/aluno/PaginaAlunoPerfil')).PaginaAlunoPerfil,
            }),
          },
        ],
      },
      {
        path: '/painel',
        lazy: async () => ({ Component: (await import('./layouts/LayoutPainel')).LayoutPainel }),
        errorElement: <ErroDeRota />,
        children: [
          {
            index: true,
            lazy: async () => ({
              Component: (await import('./paginas/painel/PaginaPainelResumo')).PaginaPainelResumo,
            }),
          },
          {
            path: 'interessados',
            // Carregada só quando a Gabriela abre a lista (mantém o pacote inicial menor).
            lazy: async () => ({
              Component: (await import('./paginas/painel/PaginaPainelInteressados'))
                .PaginaPainelInteressados,
            }),
          },
          {
            path: 'alunos',
            lazy: async () => ({
              Component: (await import('./paginas/painel/PaginaPainelAlunos')).PaginaPainelAlunos,
            }),
          },
          {
            path: 'alunos/:id',
            lazy: async () => ({
              Component: (await import('./paginas/painel/PaginaPainelAluno')).PaginaPainelAluno,
            }),
          },
          {
            path: 'agenda',
            lazy: async () => {
              const [{ PaginaPainelAgenda }, simulacao] = await Promise.all([
                import('./paginas/painel/PaginaPainelAgenda'),
                AUTH_SIMULADA ? obterAgendaSimulada() : undefined,
              ])
              return { Component: () => <PaginaPainelAgenda simulacao={simulacao} /> }
            },
          },
          {
            path: 'disponibilidade',
            lazy: async () => ({
              Component: (await import('./paginas/painel/PaginaPainelDisponibilidade'))
                .PaginaPainelDisponibilidade,
            }),
          },
          {
            path: 'configuracoes',
            lazy: async () => ({
              Component: (await import('./paginas/painel/PaginaPainelConfiguracoes'))
                .PaginaPainelConfiguracoes,
            }),
          },
          {
            path: 'pedidos-titular',
            lazy: async () => ({
              Component: (await import('./paginas/painel/PaginaPainelPedidosTitular'))
                .PaginaPainelPedidosTitular,
            }),
          },
          {
            path: 'meus-dados',
            lazy: async () => ({
              Component: (await import('./paginas/painel/PaginaPainelMeusDados'))
                .PaginaPainelMeusDados,
            }),
          },
        ],
      },
    ],
  },
])
