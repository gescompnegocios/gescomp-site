import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { RouterProvider } from 'react-router-dom'
import { Provedores } from '@/app/Provedores'
import { roteador } from '@/app/router'
import { armazenamentoDaSessao } from '@/features/funil/armazenamento'
import { capturarPrimeiraVisita } from '@/lib/atribuicao'
import './index.css'

// T-007: guarda UTMs, fbclid e referrer da primeira visita da sessão (o funil envia junto).
capturarPrimeiraVisita(
  armazenamentoDaSessao(),
  window.location.search,
  document.referrer,
  window.location.origin,
)

const raiz = document.getElementById('raiz')
if (!raiz) throw new Error('Elemento #raiz não encontrado no index.html.')

createRoot(raiz).render(
  <StrictMode>
    <Provedores>
      <RouterProvider router={roteador} />
    </Provedores>
  </StrictMode>,
)
