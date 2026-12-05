import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createInterface } from 'node:readline'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { criarPonteHml } from './ponte-checkout-hml.mjs'
import { jornadaLocal } from './jornada-aditivo-local.mjs'
import { build, createServer, preview } from 'vite'
import { createHash, randomBytes, timingSafeEqual } from 'node:crypto'
import { spawnSync } from 'node:child_process'
import { criarCheckoutLocal } from './checkout-local.mjs'
import { criarApiDeTemasLocal, ROTA_ADMIN_TEMAS } from './api-temas-locais.mjs'
import { LIMITE_VIDEO_VSL, conferirArquivoDaVsl } from '../src/lib/midia-vsl.ts'

const host = '127.0.0.1'
const porta = Number(process.env.GESCOMP_PREVIEW_PORT ?? (process.argv.includes('--hml') ? 4298 : 4288))
if (!Number.isInteger(porta) || porta < 1024 || porta > 65535) throw new Error('Porta local da prévia inválida.')
const app = `http://${host}:${porta}`
const provedor = `http://localhost:${porta}`
for (const chave of Object.keys(process.env)) {
  if (chave.startsWith('VITE_')) delete process.env[chave]
}
const senhaInformada = process.env.GESCOMP_ADMIN_TESTE
if (senhaInformada !== undefined && senhaInformada.length < 12)
  throw new Error('GESCOMP_ADMIN_TESTE deve ter 12 caracteres ou mais.')
const checkout = criarCheckoutLocal(process.env.GESCOMP_CHECKOUT_DB)
const ponte = process.argv.includes('--hml') ? criarPonteHml({
  simulador:process.env.CHECKOUT_HML_SIMULATOR_TOKEN,
  worker:process.env.CHECKOUT_HML_WORKER_TOKEN,
}) : null
if (ponte) checkout.sincronizarCatalogo(await ponte.catalogo())
export const operarPrevia = comando => ponte ? ponte.operar(comando,checkout) : 'indisponivel'
const moeda = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' })
const html = (titulo, corpo) => `<!doctype html><html lang="pt-BR"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><meta name="robots" content="noindex,nofollow"><title>${titulo} · GESCOMP Ensina</title><style>body{margin:0;background:#003f4a;color:#003f4a;font:1rem/1.5 system-ui}main{max-width:34rem;margin:8vh auto;background:#fff6e8;padding:clamp(1rem,4vw,2rem);border-radius:14px}button,a{display:inline-block;margin:.35rem;padding:.65rem 1rem;border:0;border-radius:8px;background:#004950;color:#fff;font:inherit}button{cursor:pointer}a:focus-visible,button:focus-visible{outline:3px solid #bd5100;outline-offset:2px}</style><main><p>GESCOMP Ensina · Ambiente de teste</p><h1>${titulo}</h1>${corpo}</main></html>`
const retorno = (id) => `${app}/compra/retorno/${id}`
const idValido = /^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/
const admin = senhaInformada ?? randomBytes(32).toString('hex')
const sessaoAdmin = randomBytes(32).toString('hex')
const hash = (value) => createHash('sha256').update(value ?? '').digest()
const iguais = (a, b) => timingSafeEqual(hash(a), hash(b))
const conferirSenha = (value) => iguais(admin, value)
const cookie = (req, nome) => (req.headers.cookie ?? '').split(';').map(v=>v.trim())
  .find(v=>v.startsWith(nome+'='))?.slice(nome.length+1)
const setCookie = (nome, valor, path, maxAge) => `${nome}=${valor}; HttpOnly; SameSite=Lax; Path=${path}; Max-Age=${maxAge}`
const esc = (value) => String(value).replace(/[&<>"']/g,s=>({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' })[s])
const money = (centavos) => moeda.format(centavos / 100)
const resumo = (pedido) => `<p>${esc(pedido.nome)} · ${money(pedido.centavos)}</p><p>Referência ${pedido.id.slice(0,8)}</p>`
const limiteVideo = LIMITE_VIDEO_VSL
const apiVsl = '/compra/painel/api/vsl'
const temSessaoAdmin = (req) => iguais(sessaoAdmin,cookie(req,'admin_teste'))
const cookieDeSessaoAdmin = () => setCookie('admin_teste',sessaoAdmin,'/compra/painel',3600)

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
function json(res, value, status = 200, cookieValue) {
  res.writeHead(status, {
    'content-type': 'application/json; charset=utf-8',
    'cache-control': 'no-store',
    'x-content-type-options': 'nosniff',
    ...(cookieValue ? { 'set-cookie':cookieValue } : {}),
  })
  res.end(JSON.stringify(value))
}

async function arquivoDeVideo(req) {
  const tipo = req.headers['content-type'] ?? ''
  if (!tipo.startsWith('multipart/form-data;')) return null
  if (Number(req.headers['content-length']) > limiteVideo + 4096) return null
  const partes = []
  let total = 0
  for await (const parte of req) {
    total += parte.length
    if (total > limiteVideo + 4096) return null
    partes.push(parte)
  }
  const dados = await new Request(app, {method:'POST',headers:{'content-type':tipo},body:Buffer.concat(partes)}).formData()
  const arquivos = dados.getAll('video')
  const f = arquivos[0]
  if (arquivos.length !== 1 || !(f instanceof File)) return null
  const formato = conferirArquivoDaVsl(f)
  if (!formato.valido) return null
  const validado = validarVideo(formato.tipo,Buffer.from(await f.arrayBuffer()))
  if (!validado) return null
  const nome = (f.name.split(/[\\/]/).at(-1) ?? '').replace(/\p{Cc}/gu,'').trim().slice(0,120)
  return { ...validado, nome: nome || (formato.tipo === 'video/webm' ? 'vsl.webm' : 'vsl.mp4') }
}

function validarVideo(tipo,bytes) {
  const mp4 = tipo === 'video/mp4' && bytes.subarray(4,8).toString() === 'ftyp'
  const webm = tipo === 'video/webm' && bytes.subarray(0,4).toString('hex') === '1a45dfa3' &&
    // WebM e Matroska usam EBML; o tipo de documento precisa ser WebM.
    bytes.subarray(0,128).includes(Buffer.from([0x42,0x82,0x84,0x77,0x65,0x62,0x6d]))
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

async function painelDaVsl(req,res,pathname) {
  if (pathname === apiVsl + '/entrar' && req.method === 'POST') {
    const form = await formulario(req)
    if (!conferirSenha(form?.get('senha')))
      return json(res,{erro:'Senha do painel local incorreta.'},403)
    return json(res,{midia:checkout.infoDaMidia()},200,cookieDeSessaoAdmin())
  }
  if (pathname !== apiVsl) return json(res,{erro:'Operação indisponível.'},404)
  if (!temSessaoAdmin(req)) return json(res,{erro:'Confirme o acesso para salvar.'},401)
  if (req.method === 'GET') return json(res,{midia:checkout.infoDaMidia()})
  if (req.method !== 'POST') return json(res,{erro:'Operação indisponível.'},405)
  if (Number(req.headers['content-length']) > limiteVideo + 4096)
    return json(res,{erro:'O vídeo ultrapassa o limite de 12 MB desta prévia.'},413)
  const arquivo = await arquivoDeVideo(req).catch(()=>null)
  if (!arquivo)
    return json(res,{erro:'Arquivo recusado. Use um vídeo MP4 ou WebM de até 12 MB que abra normalmente.'},422)
  try {
    checkout.salvarMidia(arquivo.tipo,arquivo.bytes,arquivo.nome)
    return json(res,{midia:checkout.infoDaMidia()})
  } catch {
    return json(res,{erro:'Não foi possível salvar o vídeo. Tente novamente.'},500)
  }
}

const atenderTemas = criarApiDeTemasLocal({
  catalogo:checkout.temas,json,autorizado:temSessaoAdmin,
  conferirSenha,cookieDeSessao:cookieDeSessaoAdmin,formulario,
})

async function painel(req,res,pathname) {
  if (pathname === ROTA_ADMIN_TEMAS || pathname.startsWith(ROTA_ADMIN_TEMAS + '/'))
    return atenderTemas(req,res,pathname)
  if (pathname === apiVsl || pathname.startsWith(apiVsl + '/')) return painelDaVsl(req,res,pathname)
  if (pathname === '/compra/painel/entrar' && req.method === 'POST') {
    const form = await formulario(req)
    if (!conferirSenha(form?.get('senha'))) return resposta(res,403,html('Acesso negado',''))
    return resposta(res,303,'','/compra/painel',cookieDeSessaoAdmin())
  }
  if (!temSessaoAdmin(req)) {
    if (pathname !== '/compra/painel' || req.method !== 'GET') return resposta(res,403,html('Acesso negado',''))
    return resposta(res,200,html('Painel local', '<form method="post" action="/compra/painel/entrar"><label>Senha de teste <input type="password" name="senha" required></label><button>Entrar</button></form>'))
  }
  if (req.method === 'POST') {
    let ok = false
    if (pathname === '/compra/painel/video') {
      const arquivo = await arquivoDeVideo(req).catch(()=>null)
      if (arquivo) { checkout.salvarMidia(arquivo.tipo,arquivo.bytes,arquivo.nome); ok = true }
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

const atenderJornada = jornadaLocal(checkout,{ html, resposta, formulario, esc, resumo, cookie, setCookie })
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
  if (pathname === '/compra/temas' && req.method === 'GET') return json(res,checkout.temas.ativos())
  if (pathname.startsWith('/compra/painel') && !ponte) return painel(req,res,pathname)
  if (pathname === '/compra/video' && req.method === 'GET') {
    const midia = checkout.infoDaMidia()
    return json(res,{url:checkout.video(),revisao:midia?.revisao ?? null})
  }
  if (pathname === '/compra/midia' && (req.method === 'GET' || req.method === 'HEAD')) {
    const revisao = new URL(req.url,app).searchParams.get('v')
    if (revisao && revisao !== checkout.infoDaMidia()?.revisao) return resposta(res,404,'')
    const video = checkout.midia()
    if (!video) return resposta(res,404,'')
    const bytes = video.bytes
    const headers = { 'content-type':video.tipo, 'x-content-type-options':'nosniff', 'cache-control':'no-store', 'accept-ranges':'bytes' }
    const intervalo = req.headers.range?.match(/^bytes=(\d*)-(\d*)$/)
    if (req.headers.range) {
      const inicio = intervalo?.[1] ? Number(intervalo[1]) : Math.max(0,bytes.length - Number(intervalo?.[2]))
      const fim = intervalo?.[1] && intervalo[2] ? Math.min(Number(intervalo[2]),bytes.length-1) : bytes.length-1
      if (!intervalo || !Number.isSafeInteger(inicio) || inicio > fim || inicio < 0) {
        res.writeHead(416,{ 'content-range':`bytes */${bytes.length}` })
        return res.end()
      }
      res.writeHead(206,{ ...headers,'content-length':fim-inicio+1,'content-range':`bytes ${inicio}-${fim}/${bytes.length}` })
      return res.end(req.method === 'HEAD' ? undefined : bytes.subarray(inicio,fim+1))
    }
    res.writeHead(200,{ ...headers,'content-length':bytes.length })
    return res.end(req.method === 'HEAD' ? undefined : bytes)
  }
  if (inicio && req.method === 'POST') {
    const form = await formulario(req)
    if (form && Number(form.get('visto')) !== checkout.precificar(form.get('formato'))?.centavos) {
      return resposta(res,409,html('Revise o preço atual','<a href="/#formatos">Voltar aos formatos</a>'))
    }
    if (ponte && (form?.get('email')?.trim().toLowerCase() !== 'comprador-checkout@example.test' ||
        form?.get('nome')?.trim() !== 'Pessoa Teste')) {
      return resposta(res,422,html('Use somente a identidade fictícia do ensaio','<a href="/#formatos">Voltar aos formatos</a>'))
    }
    const pedido = form && checkout.iniciar(form)
    if (ponte && pedido) {
      if (!await ponte.cotar(pedido,Number(form.get('formato')))) {
        checkout.sincronizarCatalogo(await ponte.catalogo())
        return resposta(res,409,html('Revise o preço atual','<a href="/#formatos">Voltar aos formatos</a>'))
      }
      return resposta(res,303,'',retorno(pedido.id))
    }
    if (pedido) return resposta(res,303,'',`${provedor}/simulador-infinitepay/${pedido.id}`)
    return resposta(res,400,html('Revise o tema, o formato e os dados fictícios','<a href="/#formatos">Voltar aos formatos</a>'))
  }
  const id = pathname.split('/').at(-1)
  if (!ponte) {
    const jornada = await atenderJornada(req,res,pathname)
    if (jornada !== false) return jornada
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
  const pedido = checkout.buscar(id)
  if (simular) {
    const controles = [['confirmado','Aprovar teste'],['pendente','Manter pendente'],['falhou','Simular falha']]
      .map(([estado, rotulo]) => `<button name="estado" value="${estado}">${rotulo}</button>`).join('')
    return resposta(res, 200, html('Checkout simulado', `<p>${moeda.format(pedido.centavos / 100)}</p><p>Use um resultado de teste. Nenhuma cobrança será criada.</p><form method="post">${controles}</form>`))
  }
  if (pedido.estado === 'confirmado') {
    const convite = ponte ? null : checkout.conviteDeTeste(id)
    return resposta(res,200,html('Pagamento confirmado. Confira seu e-mail para criar sua conta',(convite ? '<a href="'+esc(convite)+'">Abrir convite de teste</a>' : '') + (ponte ? '<p>O processador de homologação cuida do envio sintético.</p>' : '<p>O convite fica na caixa de e-mail simulada.</p>') + '<ol><li>Pagamento confirmado.</li><li>Crie sua conta ou entre usando o convite.</li><li>Com acesso válido, combine o horário com a Gabriela.</li></ol>'))
  }
  const falhou = pedido.estado === 'falhou'
  return resposta(res, 200, html(falhou ? 'Pagamento não concluído' : 'Aguardando confirmação do pagamento',
    `<p>${falhou ? 'A simulação retornou uma falha.' : 'Depois de confirmado, enviaremos o link de acesso por e-mail.'}</p><a href="/#formatos">Voltar aos formatos</a>`))
}

const raiz = fileURLToPath(new URL('..',import.meta.url))
const definirPrevia = {
  __GESCOMP_PREVIA_PRIVADA__: 'true',
  ...(ponte ? {} : {
    'import.meta.env.VITE_CHECKOUT_LOCAL': JSON.stringify('true'),
    'import.meta.env.VITE_PAINEL_SIMULADO': JSON.stringify('true'),
    'import.meta.env.VITE_AUTH_SIMULADA': JSON.stringify('true'),
    'import.meta.env.VITE_SUPABASE_URL': JSON.stringify(''),
    'import.meta.env.VITE_SUPABASE_ANON_KEY': JSON.stringify(''),
  }),
}
function instalar(middlewares) {
  middlewares.use((req,res,next) => {
    if (ponte && (req.headers.host !== new URL(app).host ||
        req.headers.forwarded || req.headers['x-forwarded-host'])) return resposta(res,403,'')
    const { pathname } = new URL(req.url,app)
    if (ponte) {
      res.setHeader('X-Robots-Tag','noindex, nofollow')
      res.setHeader('Cache-Control','no-store')
      if (pathname.startsWith('/simulador-infinitepay/')) return resposta(res,404,'')
    }
    if (!pathname.startsWith('/compra/') && !pathname.startsWith('/simulador-infinitepay/')) return next()
    void atender(req,res,pathname).catch(() => resposta(res,503,html('Não foi possível consultar o pedido','')))
  })
}

async function abrirPrevia() {
  const rede = { host,port:porta,strictPort:true }
  // configLoader 'runner': a previa nao escreve .vite-temp na pasta compartilhada.
  const base = {root:raiz,configLoader:'runner',envDir:false,cacheDir:join(tmpdir(),'gescomp-aditivo-vite-'+porta),define:definirPrevia}
  if (!ponte) {
    const servidor = await createServer({
      ...base,server:rede,
      plugins:[{name:'gescomp-checkout-local',configureServer:app => instalar(app.middlewares)}],
    })
    await servidor.listen()
    return servidor
  }

  const outDir = await mkdtemp(join(tmpdir(),'gescomp-previa-privada-'))
  try {
    await build({...base,logLevel:'warn',build:{outDir,sourcemap:false,emptyOutDir:false}})
    const servidor = await preview({
      ...base,build:{outDir},preview:rede,
      plugins:[{name:'gescomp-checkout-hml',configurePreviewServer:app => instalar(app.middlewares)}],
    })
    servidor.httpServer.once('close',() => { void rm(outDir,{recursive:true,force:true}) })
    return servidor
  } catch (erro) {
    await rm(outDir,{recursive:true,force:true})
    throw erro
  }
}

export const vite = await abrirPrevia()
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  vite.printUrls()
  if (ponte) {
    const entrada = createInterface({ input:process.stdin })
    for await (const linha of entrada) {
      try { console.log(await operarPrevia(JSON.parse(linha))) }
      catch { console.log('erro_temporario') }
    }
  }
}
