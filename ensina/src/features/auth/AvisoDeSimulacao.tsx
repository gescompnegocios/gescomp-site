import { AUTH_SIMULADA } from './cliente'
import { CONTAS_SIMULADAS, SENHA_DE_TESTE } from './api-simulada'

/**
 * Aviso e contas de teste da simulação de login. Só aparece quando `VITE_AUTH_SIMULADA=true`; em produção
 * a constante é falsa e o bundler descarta este conteúdo junto com a API simulada.
 */
export function AvisoDeSimulacao() {
  if (!AUTH_SIMULADA) return null
  return (
    <aside
      aria-label="Modo de demonstração"
      className="mt-10 border-t-2 border-dashed border-borda-campo pt-5 text-sm text-texto-2"
    >
      <p className="font-semibold text-texto">
        Modo de demonstração: contas fictícias, sem servidor.
      </p>
      <ul className="mt-2 space-y-1">
        {CONTAS_SIMULADAS.map((c) => (
          <li key={c.email}>
            <code>{c.email}</code>
            {c.perfil
              ? ` · ${c.perfil.papel}${c.perfil.ativo ? '' : ' desativada'}`
              : ' · sem perfil'}
          </li>
        ))}
      </ul>
      <p className="mt-2">
        Senha de todas: <code>{SENHA_DE_TESTE}</code>
      </p>
    </aside>
  )
}
