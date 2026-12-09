(() => {
  const links = document.querySelectorAll('#aditivo-link-mentoria, [data-link-mentoria]')
  const entrada = new URL(location.href).searchParams
  for (const link of links) {
    const destino = new URL(link.href)
    for (const chave of ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term']) {
      const valor = entrada.get(chave)?.trim()
      if (valor && /^[\p{L}\p{N} ._~+:-]{1,120}$/u.test(valor) && !/\d(?:[ .-]*\d){7}/.test(valor)) {
        destino.searchParams.set(chave, valor)
      }
    }
    link.href = destino.href
  }
})()
