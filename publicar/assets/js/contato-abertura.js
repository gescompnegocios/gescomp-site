(() => {
  const abertura = document.getElementById('inicio')
  const atalho = document.getElementById('fab')
  if (!abertura || !atalho || !('IntersectionObserver' in window)) return

  // No celular, o cabeçalho já oferece o contato durante a abertura.
  new IntersectionObserver(([entrada]) => {
    atalho.classList.toggle('gc-no-hero-fab', entrada.isIntersecting)
  }).observe(abertura)
})()
