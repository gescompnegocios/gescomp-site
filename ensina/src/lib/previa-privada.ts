export function usarRotasPrivadas() {
  return (
    __GESCOMP_PREVIA_PRIVADA__ &&
    window.location.origin === 'https://gescomp-ensina-hml-20261201.gescompnegocios.workers.dev'
  )
}
