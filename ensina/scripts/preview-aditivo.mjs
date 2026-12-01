import { createServer } from 'vite'
import { createHash, randomBytes, timingSafeEqual } from 'node:crypto'
import { spawnSync } from 'node:child_process'
import { capturaOrigem, criarCheckoutLocal } from './checkout-local.mjs'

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
const admin = process.env.GESCOMP_ADMIN_TESTE ?? randomBytes(32).toString('hex')
const sessaoAdmin = randomBytes(32).toString('hex')
const hash = (value) => createHash('sha256').update(value ?? '').digest()
const conferirSenha = (value) => timingSafeEqual(hash(admin),hash(value))
const cookie = (req, nome) => (req.headers.cookie ?? '').split(';').map(v=>v.trim())
  .find(v=>v.startsWith(nome+'='))?.slice(nome.length+1)
const setCookie = (nome, valor, path, maxAge) => `${nome}=${valor}; HttpOnly; SameSite=Lax; Path=${path}; Max-Age=${maxAge}`
const esc = (value) => String(value).replace(/[&<>"']/g,s=>({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' })[s])
const money = (centavos) => moeda.format(centavos / 100)
const campo = (nome, label) => `<label>${label}<textarea name="${nome}" maxlength="300"></textarea></label>`
const contato = (pedido) => `<a data-whatsapp-teste href="${esc(checkout.whatsapp(pedido))}">Agendar pelo WhatsApp</a>`
const resumo = (pedido) => `<p>${esc(pedido.nome)} · ${money(pedido.centavos)}</p><p>Referência ${pedido.id.slice(0,8)}</p>`
const limiteVideo = 12 * 1024 * 1024

function resposta(res, status, markup, location, cookieValue) {
  res.writeHead(status, {
    'content-type': 'text/html; charset=utf-8',
    'cache-control': 'no-store',
    'referrer-policy': 'strict-origin',
    'x-robots-tag': 'noindex, nofollow',
    'content-security-policy': `default-src 'none'; style-src 'unsafe-inline'; form-action 'self' ${app} ${provedor}; frame-ancestors 'none'`,
    ...(location ? { location } : {}),
    ...(cookieValue ? { 'set-cookie':cookieValue } : {}),
  })
  res.end(markup)
}
function json(res, value) {
  res.writeHead(200, { 'content-type': 'application/json', 'cache-control': 'no-store' })
  res.end(JSON.stringify(value))
}

async function arquivoDeVideo(req) {
  const tipo = req.headers['content-type'] ?? ''
  if (!tipo.startsWith('multipart/form-data;')) return null
  const partes = []
  let total = 0
  for await (const parte of req) {
    total += parte.length
    if (total > limiteVideo + 4096) return null
    partes.push(parte)
  }
  const dados = await new Request(app, {method:'POST',headers:{'content-type':tipo},body:Buffer.concat(partes)}).formData()
  const f = dados.get('video')
  if (!(f instanceof File) || !f.size || f.size > limiteVideo) return null
  return validarVideo(f.type,Buffer.from(await f.arrayBuffer()))
}

function validarVideo(tipo,bytes) {
  const mp4 = tipo === 'video/mp4' && bytes.subarray(4,8).toString() === 'ftyp'
  const webm = tipo === 'video/webm' && bytes.subarray(0,4).toString('hex') === '1a45dfa3'
  if (!mp4 && !webm) return null
  const teste = spawnSync('ffprobe', ['-v','error','-protocol_whitelist','pipe','-select_streams','v:0',
    '-show_entries','stream=codec_type,width,height','-of','json','-i','pipe:0'],
  {input:bytes,encoding:'utf8',timeout:4000,maxBuffer:16384,windowsHide:true})
  if (teste.status !== 0) return null
  const [video] = JSON.parse(teste.stdout).streams ?? []
  return video?.codec_type === 'video' && video.width > 0 && video.height > 0 ? {tipo,bytes} : null
}

async function importarVideo(valor) {
  const url = new URL(valor,app)
  if (url.origin !== app || url.search || url.hash || !/^\/(?:midia-teste\/)?[a-z0-9_-]+\.(mp4|webm)$/i.test(url.pathname)) return null
  const resposta = await fetch(url,{redirect:'error',signal:AbortSignal.timeout(4000)})
  const tipo = resposta.headers.get('content-type')?.split(';')[0]
  if (!resposta.ok || !['video/mp4','video/webm'].includes(tipo)) {
    await resposta.body?.cancel()
    return null
  }
  let tamanho = 0
  const partes = []
  for await (const parte of resposta.body) {
    tamanho += parte.length
    if (tamanho > limiteVideo) return null
    partes.push(parte)
  }
  return validarVideo(tipo,Buffer.concat(partes))
}

async function painel(req,res,pathname) {
  if (pathname === '/compra/painel/entrar' && req.method === 'POST') {
    const form = await formulario(req)
    if (!conferirSenha(form?.get('senha'))) return resposta(res,403,html('Acesso negado',''))
    return resposta(res,303,'','/compra/painel',setCookie('admin_teste',sessaoAdmin,'/compra/painel',3600))
  }
  if (cookie(req,'admin_teste') !== sessaoAdmin) {
    if (pathname !== '/compra/painel' || req.method !== 'GET') return resposta(res,403,html('Acesso negado',''))
    return resposta(res,200,html('Painel local', '<form method="post" action="/compra/painel/entrar"><label>Senha de teste <input type="password" name="senha" required></label><button>Entrar</button></form>'))
  }
  if (req.method === 'POST') {
    let ok = false
    if (pathname === '/compra/painel/video') {
      const arquivo = await arquivoDeVideo(req).catch(()=>null)
      if (arquivo) { checkout.salvarMidia(arquivo.tipo,arquivo.bytes); ok = true }
    } else {
      const form = await formulario(req)
      if (form && pathname === '/compra/painel/preco') ok = checkout.editarPreco(form.get('formato'),form.get('centavos'))
      if (form && pathname === '/compra/painel/horario') ok = checkout.registrarHorario(form.get('pedido'),form.get('horario'))
      if (form && pathname === '/compra/painel/video-url') {
        const arquivo = await importarVideo(form.get('url')).catch(()=>null)
        if (arquivo) { checkout.salvarMidia(arquivo.tipo,arquivo.bytes); ok = true }
      }
    }
    return ok ? resposta(res,303,'','/compra/painel') :
      resposta(res,422,html('Alteração inválida','<p>Os dados anteriores foram preservados.</p><a href="/compra/painel">Voltar ao painel</a>'))
  }
  if (req.method !== 'GET' || pathname !== '/compra/painel') return resposta(res,404,'')
  const formatos = checkout.catalogo().map(f=>`<form method="post" action="/compra/painel/preco"><input type="hidden" name="formato" value="${f.encontros}"><label>${esc(f.nome)} em centavos <input type="number" name="centavos" min="1" max="99999999" value="${f.centavos}" required></label><button>Salvar preço</button></form>`).join('')
  const r = checkout.relatorio()
  return resposta(res,200,html('Painel local',`<h2>Preços de teste</h2>${formatos}
    <h2>Vídeo</h2><form method="post" action="/compra/painel/video" enctype="multipart/form-data"><label>Vídeo MP4 ou WebM <input type="file" name="video" accept="video/mp4,video/webm" required></label><button>Salvar vídeo</button></form>
    <form method="post" action="/compra/painel/video-url"><label>URL no próprio ambiente de teste <input name="url" required></label><button>Importar vídeo local</button></form>
    ${checkout.video() ? '<p><a href="/compra/midia" aria-label="Prévia do vídeo salvo">Prévia do vídeo salvo</a></p>' : ''}
    <h2>Confirmar primeiro horário</h2><form method="post" action="/compra/painel/horario"><label>ID do pedido <input name="pedido" required></label><label>Horário de teste <input type="datetime-local" name="horario" required></label><button>Confirmar horário</button></form>
    <h2>Relatório offline</h2><p>Compras confirmadas: ${r.pagos}. Vendas atribuídas: ${r.atribuidos}. Horários confirmados: ${r.horarios}.</p><p>Percentual com horário: ${r.percentualComHorario ?? 'sem pedidos'}${r.percentualComHorario === null ? '' : '%'}. Custo por venda atribuída: sem gasto informado.</p>`))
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
    return json(res,checkout.catalogo().map(({ encontros, nome, centavos }) => ({
      encontros, nome, valor: centavos / 100, destaque: encontros === 4, ativo: true, ordem: encontros,
    })))
  }
  if (pathname.startsWith('/compra/painel')) return painel(req,res,pathname)
  if (pathname === '/compra/video' && req.method === 'GET') return json(res,{url:checkout.video()})
  if (pathname === '/compra/midia' && req.method === 'GET') {
    const video = checkout.midia()
    if (!video) return resposta(res,404,'')
    res.writeHead(200,{'content-type':video.tipo,'x-content-type-options':'nosniff','cache-control':'no-store'})
    return res.end(video.bytes)
  }
  if (pathname === '/compra/dados' && req.method === 'POST') {
    const form = await formulario(req)
    const codigo = form?.get('formato')
    const formato = checkout.precificar(codigo)
    if (!formato) return resposta(res,400,html('Formato indisponível',''))
    const utms = Object.entries(capturaOrigem(form)).map(([chave,valor])=>`<input type="hidden" name="${chave}" value="${esc(valor)}">`).join('')
    return resposta(res,200,html('Seu pedido de teste',`<p>${esc(formato.nome)} · ${money(formato.centavos)}</p><form method="post" action="/compra/iniciar">
      <input type="hidden" name="formato" value="${codigo}"><input type="hidden" name="visto" value="${formato.centavos}">${utms}
      <label>E-mail fictício (.test) <input type="email" name="email" autocomplete="email" maxlength="160" required></label><button>Ir para o checkout</button>
      </form>`))
  }
  if (inicio && req.method === 'POST') {
    const form = await formulario(req)
    if (form && Number(form.get('visto')) !== checkout.precificar(form.get('formato'))?.centavos) {
      return resposta(res,409,html('Revise o preço atual','<a href="/#formatos">Voltar aos formatos</a>'))
    }
    const pedido = form && checkout.iniciar(form)
    if (pedido) return resposta(res,303,'',`${provedor}/simulador-infinitepay/${pedido.id}`,
      setCookie('pedido_teste',pedido.id,'/compra',172800))
    return resposta(res,400,html('Informe um e-mail fictício .test','<a href="/#formatos">Voltar aos formatos</a>'))
  }
  const id = pathname.split('/').at(-1)
  if (pathname.startsWith('/compra/recibo/')) {
    const pedido = /^[a-f0-9]{64}$/.test(id) && checkout.recibo(id)
    if (!pedido || pedido.estado !== 'confirmado') return resposta(res,404,html('Link indisponível ou expirado',''))
    if (req.method === 'POST') {
      const form = await formulario(req)
      if (!form) return resposta(res,400,'')
      checkout.salvarPerguntas(pedido,form)
      return resposta(res,303,'',pathname)
    }
    if (req.method !== 'GET') return resposta(res,405,'')
    return resposta(res,200,html('Pagamento confirmado no teste',`${resumo(pedido)}${contato(pedido)}
      <p>O horário será confirmado pela equipe.</p><h2>Conte um pouco sobre você, se quiser</h2>
      <form method="post">${campo('objetivo','Objetivo ou dúvida')}${campo('momento','Momento profissional')}${campo('horario','Preferência de horário')}
      <button>Salvar respostas opcionais</button></form>`))
  }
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
  if (pedido.estado === 'confirmado') {
    const caminho = cookie(req,'pedido_teste') === pedido.id && checkout.caminhoRecibo(pedido.id)
    if (caminho && checkout.recibo(caminho.split('/').at(-1))) return resposta(res,303,'',caminho)
    return resposta(res,200,html('Pagamento confirmado no teste','<p>Consulte o link de acesso na caixa de e-mail simulada.</p>'))
  }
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
