import { createServer } from 'vite'
import { criarCheckoutLocal } from './checkout-local.mjs'

const app = 'http://127.0.0.1:4288'
const provedor = 'http://localhost:4288'
for (const chave of Object.keys(process.env)) {
  if (chave.startsWith('VITE_')) delete process.env[chave]
}
const checkout = criarCheckoutLocal(process.env.GESCOMP_CHECKOUT_DB, '5500000000000')
const moeda = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' })
const html = (titulo, corpo) => `<!doctype html><html lang="pt-BR"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><meta name="robots" content="noindex,nofollow"><title>${titulo} · GESCOMP Ensina</title><style>body{margin:0;background:#003f4a;color:#003f4a;font:1rem/1.5 system-ui}main{max-width:34rem;margin:8vh auto;background:#fff6e8;padding:clamp(1rem,4vw,2rem);border-radius:14px}button,a{display:inline-block;margin:.35rem;padding:.65rem 1rem;border:0;border-radius:8px;background:#004950;color:#fff;font:inherit}button{cursor:pointer}a:focus-visible,button:focus-visible{outline:3px solid #bd5100;outline-offset:2px}</style><main><p>GESCOMP Ensina · Ambiente de teste</p><h1>${titulo}</h1>${corpo}</main></html>`
const retorno = (id) => `${app}/compra/retorno/${id}`
const idValido = /^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/

function resposta(res, status, markup, location) {
  res.writeHead(status, {
    'content-type': 'text/html; charset=utf-8',
    'cache-control': 'no-store',
    'referrer-policy': 'strict-origin',
    'x-robots-tag': 'noindex, nofollow',
    'content-security-policy': `default-src 'none'; style-src 'unsafe-inline'; form-action 'self' ${app}; frame-ancestors 'none'`,
    ...(location ? { location } : {}),
  })
  res.end(markup)
}

async function formulario(req) {
  if (!req.headers['content-type']?.startsWith('application/x-www-form-urlencoded')) return null
  let body = ''
  for await (const parte of req) {
    body += parte
    if (Buffer.byteLength(body) > 4096) return null
  }
  return new URLSearchParams(body)
}

async function atender(req, res, pathname) {
  const inicio = pathname === '/compra/iniciar'
  const simular = pathname.startsWith('/simulador-infinitepay/')
  const origem = simular ? provedor : app
  if (req.headers.host !== new URL(origem).host ||
      (req.method === 'POST' && req.headers.origin !== origem)) {
    return resposta(res, 403, html('Solicitação fora da prévia', ''))
  }
  if (pathname === '/compra/catalogo' && req.method === 'GET') {
    res.writeHead(200, { 'content-type': 'application/json', 'cache-control': 'no-store' })
    return res.end(JSON.stringify(checkout.catalogo().map(({ encontros, nome, centavos }) => ({
      encontros, nome, valor: centavos / 100, destaque: encontros === 4, ativo: true, ordem: encontros,
    }))))
  }
  if (inicio && req.method === 'POST') {
    const form = await formulario(req)
    const pedido = form && checkout.iniciar(form)
    if (pedido) return resposta(res, 303, '', `${provedor}/simulador-infinitepay/${pedido.id}`)
    return resposta(res, 400, html('Formato indisponível', '<a href="/#formatos">Voltar aos formatos</a>'))
  }
  const id = pathname.split('/').at(-1)
  if (!(simular || pathname.startsWith('/compra/retorno/')) ||
      !idValido.test(id) || !checkout.buscar(id)) {
    return resposta(res, 404, html('Pedido não encontrado', ''))
  }
  if (simular && req.method === 'POST') {
    const form = await formulario(req)
    if (!form || !checkout.simular(id, form.get('estado'))) {
      return resposta(res, 400, html('Resultado inválido', ''))
    }
    checkout.confirmar(id)
    return resposta(res, 303, '', retorno(id))
  }
  if (req.method !== 'GET') return resposta(res, 405, '')
  const pedido = simular ? checkout.buscar(id) : checkout.confirmar(id)
  if (simular) {
    const controles = [['confirmado','Aprovar teste'],['pendente','Manter pendente'],['falhou','Simular falha']]
      .map(([estado, rotulo]) => `<button name="estado" value="${estado}">${rotulo}</button>`).join('')
    return resposta(res, 200, html('Checkout simulado', `<p>${moeda.format(pedido.centavos / 100)}</p><p>Use um resultado de teste. Nenhuma cobrança será criada.</p><form method="post">${controles}</form>`))
  }
  const whatsapp = checkout.whatsapp(pedido)
  if (whatsapp) return resposta(res, 200, html('Pagamento confirmado no teste', `<p>Referência ${pedido.id.slice(0, 8)}</p><a data-whatsapp-teste href="${whatsapp}">Marcar pelo WhatsApp de teste</a>`))
  const falhou = pedido.estado === 'falhou'
  return resposta(res, 200, html(falhou ? 'Pagamento não concluído' : 'Pagamento pendente',
    `<p>${falhou ? 'A simulação retornou uma falha.' : 'Volte a esta página para consultar a confirmação.'}</p><a href="/#formatos">Voltar aos formatos</a>`))
}

const vite = await createServer({
  envDir: false,
  cacheDir: process.env.TEMP + '/gescomp-aditivo-vite',
  server: { host: '127.0.0.1', port: 4288, strictPort: true },
  plugins: [{
    name: 'gescomp-checkout-isolado',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const { pathname } = new URL(req.url, app)
        if (!pathname.startsWith('/compra/') && !pathname.startsWith('/simulador-infinitepay/')) return next()
        void atender(req, res, pathname).catch(() => resposta(res, 500, html('Não foi possível consultar o pedido', '')))
      })
    },
  }],
  define: { 'import.meta.env.VITE_CHECKOUT_LOCAL': JSON.stringify('true') },
})
await vite.listen()
vite.printUrls()
