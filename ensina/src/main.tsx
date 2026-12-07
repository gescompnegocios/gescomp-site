import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { RouterProvider } from 'react-router-dom'
import { Provedores } from '@/app/Provedores'
import { roteador } from '@/app/router'
import { armazenamentoDaSessao } from '@/lib/armazenamento-da-sessao'
import { capturarPrimeiraVisita, removerFbclid } from '@/lib/atribuicao'
import { consentimentoDoNavegador } from '@/lib/consentimento-cookies'
import './index.css'

// T-007: guarda UTMs, fbclid e referrer da primeira visita da sessão (o funil envia junto).
// T-051: o fbclid (identificador da Meta) só é guardado com o aceite de cookies e some se a pessoa revogar.
capturarPrimeiraVisita(
  armazenamentoDaSessao(),
  window.location.search,
  document.referrer,
  window.location.origin,
  consentimentoDoNavegador.escolha() === 'aceito',
)
consentimentoDoNavegador.assinar(() => {
  if (consentimentoDoNavegador.escolha() !== 'aceito') removerFbclid(armazenamentoDaSessao())
})

const raiz = document.getElementById('raiz')
if (!raiz) throw new Error('Elemento #raiz não encontrado no index.html.')

createRoot(raiz).render(
  <StrictMode>
    <Provedores>
      <RouterProvider router={roteador} />
    </Provedores>
  </StrictMode>,
)
