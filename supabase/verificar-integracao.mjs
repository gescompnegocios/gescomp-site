import { pathToFileURL } from 'node:url'

const funcoes = [
  'funil-enviar',
  'convite-validar',
  'cadastro-concluir',
  'convite-gerar',
  'notificar',
  'aluno-boas-vindas',
]
const protegidas = ['convite-gerar', 'notificar', 'aluno-boas-vindas']

function origemValida(valor) {
  try {
    const url = new URL(valor)
    return (
      url.protocol === 'https:' &&
      !url.username &&
      !url.password &&
      url.pathname === '/' &&
      !url.search &&
      !url.hash &&
      url.origin === valor.replace(/\/$/, '')
    )
  } catch {
    return false
  }
}

export async function verificar({ url, origin, key, fetch = globalThis.fetch }) {
  const resultados = []
  if (!origemValida(url) || !origemValida(origin) || !key?.startsWith('sb_publishable_')) {
    return {
      ok: false,
      resultados: [
        'Configuração pendente: URL e origem HTTPS válidas e chave publicável são obrigatórias.',
      ],
    }
  }
  url = url.replace(/\/$/, '')
  origin = origin.replace(/\/$/, '')
  const rejeitada =
    origin === 'https://origem-rejeitada.invalid'
      ? 'https://outra-origem.invalid'
      : 'https://origem-rejeitada.invalid'
  async function checar(nome, caminho, opcoes, validar) {
    try {
      const resposta = await fetch(url + caminho, {
        ...opcoes,
        redirect: 'error',
        signal: AbortSignal.timeout(10000),
      })
      const correto = await validar(resposta)
      resultados.push(
        `${correto ? 'OK' : 'PENDENTE'}: ${nome}${correto ? '' : ` (HTTP ${resposta.status})`}`,
      )
    } catch (erro) {
      resultados.push(
        `PENDENTE: ${nome} (${erro?.name === 'TimeoutError' ? 'tempo esgotado' : 'erro de conexão ou resposta inválida'})`,
      )
    }
  }
  await checar(
    'cadastro público desativado',
    '/auth/v1/settings',
    { method: 'GET', headers: { apikey: key } },
    async (r) => r.ok && (await r.json()).disable_signup === true,
  )
  for (const nome of [...protegidas, 'lembretes']) {
    await checar(
      `${nome}: acesso anônimo`,
      `/functions/v1/${nome}`,
      { method: 'GET', headers: {} },
      (r) => r.status === 401,
    )
  }
  for (const nome of funcoes) {
    const caminho = `/functions/v1/${nome}`
    await checar(
      `${nome}: GET`,
      caminho,
      { method: 'GET', headers: { apikey: key } },
      (r) => r.status === 405,
    )
    for (const [descricao, origem, status] of [
      ['origem do site', origin, 204],
      ['origem rejeitada', rejeitada, 403],
    ]) {
      await checar(
        `${nome}: CORS ${descricao}`,
        caminho,
        {
          method: 'OPTIONS',
          headers: { apikey: key, Origin: origem, 'Access-Control-Request-Method': 'POST' },
        },
        (r) =>
          r.status === status &&
          (status === 204
            ? r.headers.get('access-control-allow-origin') === origin
            : !r.headers.has('access-control-allow-origin')),
      )
    }
  }
  return { ok: resultados.every((r) => r.startsWith('OK:')), resultados }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const args = process.argv.slice(2)
  const origin = args.length === 2 && args[0] === '--origin' ? args[1] : undefined
  const resultado = await verificar({
    url: process.env.VITE_SUPABASE_URL,
    key: process.env.VITE_SUPABASE_ANON_KEY,
    origin,
  })
  console.log(resultado.resultados.join('\n'))
  process.exitCode = resultado.ok ? 0 : 1
}
