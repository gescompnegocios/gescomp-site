import { createBrowserRouter } from 'react-router-dom'
import { ROTAS } from '@/config/rotas'
import { LayoutAluno } from './layouts/LayoutAluno'
import { LayoutPainel } from './layouts/LayoutPainel'
import { LayoutPublico } from './layouts/LayoutPublico'
import { RaizDoApp } from './RaizDoApp'
import { ErroDeRota } from './paginas/ErroDeRota'
import { NaoEncontrada } from './paginas/NaoEncontrada'
import { PaginaAlunoAgendar } from './paginas/aluno/PaginaAlunoAgendar'
import { PaginaAlunoInicio } from './paginas/aluno/PaginaAlunoInicio'
import { PaginaAlunoMateriais } from './paginas/aluno/PaginaAlunoMateriais'
import { PaginaAlunoPerfil } from './paginas/aluno/PaginaAlunoPerfil'
import { PaginaPainelAgenda } from './paginas/painel/PaginaPainelAgenda'
import { PaginaPainelAluno } from './paginas/painel/PaginaPainelAluno'
import { PaginaPainelAlunos } from './paginas/painel/PaginaPainelAlunos'
import { PaginaPainelMeusDados } from './paginas/painel/PaginaPainelMeusDados'
import { PaginaPainelResumo } from './paginas/painel/PaginaPainelResumo'
import { PaginaCadastro } from './paginas/publico/PaginaCadastro'
import { PaginaEntrar } from './paginas/publico/PaginaEntrar'
import { PaginaEsqueciSenha } from './paginas/publico/PaginaEsqueciSenha'
import { PaginaFunil } from './paginas/publico/PaginaFunil'
import { PaginaFunilObrigado } from './paginas/publico/PaginaFunilObrigado'
import { PaginaInicial } from './paginas/publico/PaginaInicial'
import { PaginaPrivacidade } from './paginas/publico/PaginaPrivacidade'
import { PaginaRedefinirSenha } from './paginas/publico/PaginaRedefinirSenha'
import { PaginaRegras } from './paginas/publico/PaginaRegras'

export const roteador = createBrowserRouter([
  {
    element: <RaizDoApp />,
    children: [
      {
        element: <LayoutPublico />,
        errorElement: <ErroDeRota />,
        children: [
          { path: ROTAS.inicio, element: <PaginaInicial /> },
          { path: ROTAS.funil, element: <PaginaFunil /> },
          { path: ROTAS.funilObrigado, element: <PaginaFunilObrigado /> },
          { path: '/cadastro/:token', element: <PaginaCadastro /> },
          { path: ROTAS.entrar, element: <PaginaEntrar /> },
          { path: ROTAS.esqueciSenha, element: <PaginaEsqueciSenha /> },
          { path: ROTAS.redefinirSenha, element: <PaginaRedefinirSenha /> },
          { path: ROTAS.regras, element: <PaginaRegras /> },
          { path: ROTAS.privacidade, element: <PaginaPrivacidade /> },
          { path: '*', element: <NaoEncontrada /> },
        ],
      },
      {
        path: '/aluno',
        element: <LayoutAluno />,
        errorElement: <ErroDeRota />,
        children: [
          { index: true, element: <PaginaAlunoInicio /> },
          { path: 'agendar', element: <PaginaAlunoAgendar /> },
          { path: 'materiais', element: <PaginaAlunoMateriais /> },
          { path: 'perfil', element: <PaginaAlunoPerfil /> },
        ],
      },
      {
        path: '/painel',
        element: <LayoutPainel />,
        errorElement: <ErroDeRota />,
        children: [
          { index: true, element: <PaginaPainelResumo /> },
          {
            path: 'interessados',
            // Carregada só quando a Gabriela abre a lista (mantém o pacote inicial menor).
            lazy: async () => ({
              Component: (await import('./paginas/painel/PaginaPainelInteressados'))
                .PaginaPainelInteressados,
            }),
          },
          { path: 'alunos', element: <PaginaPainelAlunos /> },
          { path: 'alunos/:id', element: <PaginaPainelAluno /> },
          { path: 'agenda', element: <PaginaPainelAgenda /> },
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
          { path: 'meus-dados', element: <PaginaPainelMeusDados /> },
        ],
      },
    ],
  },
])
