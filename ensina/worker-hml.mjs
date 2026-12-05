const encoder = new TextEncoder()
const host = 'gescomp-ensina-hml-20261201.gescompnegocios.workers.dev'
const headers = {'Cache-Control':'private, no-store','X-Robots-Tag':'noindex, nofollow, noarchive','Referrer-Policy':'no-referrer','X-Content-Type-Options':'nosniff'}
export default {async fetch(request, env) {
  const url = new URL(request.url)
  const send = (text,status,extra={}) => new Response(request.method==='HEAD'?null:text,{status,headers:{...headers,...extra}})
  if (url.hostname !== host || url.protocol !== 'https:') return send('Não encontrado.',404)
  if (!env.SENHA_PREVIA || env.SENHA_PREVIA.length < 32) return send('Prévia indisponível.',503)
  const expected = 'Basic '+btoa('rafael:'+env.SENHA_PREVIA)
  const actual = request.headers.get('Authorization') ?? ''
  const authorized = actual.length===expected.length && crypto.subtle.timingSafeEqual(encoder.encode(actual),encoder.encode(expected))
  if (!authorized) return send('Prévia privada da GESCOMP.',401,{'WWW-Authenticate':'Basic realm="GESCOMP Ensina HML", charset="UTF-8"'})
  const routes = /^\/api\/t042\/(funil-enviar|convite-validar|cadastro-concluir)$/.exec(url.pathname)
  if (routes) {
    if (request.method!=='POST') return send('',405,{Allow:'POST'})
    if (request.headers.get('Origin')!==url.origin || !/^application\/json(?:\s*;|$)/i.test(request.headers.get('Content-Type')??'')) return send('',403)
    if (request.headers.has('Content-Encoding') || !request.body) return send('',400)
    const ip=request.headers.get('CF-Connecting-IP')??''
    const key=env.ENSINA_T042_GATEWAY
    if (!/^[a-f0-9]{64}$/.test(key??'') || !/^[0-9a-f:.]{3,64}$/i.test(ip)) return send('',503)
    const reader=request.body.getReader(); const pieces=[]; let size=0
    while(true){const part=await reader.read(); if(part.done)break; size+=part.value.length; if(size>16384){await reader.cancel();return send('',413)} pieces.push(part.value)}
    const body=new Uint8Array(size); let pos=0
    for(const part of pieces){body.set(part,pos);pos+=part.length}
    try{
      const up=await fetch('https://qoyvypeyqspdlkfermmd.supabase.co/functions/v1/'+routes[1],{
       method:'POST', redirect:'manual', body,
       headers:{'content-type':'application/json','accept':'application/json',apikey:'sb_publishable_G8VcfFUc1DkmaGL1ebMSJw_mw1bGfg2',origin:url.origin,'x-ensina-hml-client':ip,'x-ensina-hml-service':key}
      })
      if(up.status>=300&&up.status<400)return send('',503)
      const kind=up.headers.get('content-type')??''
      if(!/^application\/json(?:\s*;|$)/i.test(kind))return send('', up.status===404?404:503)
      return new Response(up.body,{status:up.status,headers:{...headers,'Content-Type':'application/json; charset=UTF-8'}})
    }catch{return send('',503)}
  }
  if (!['GET','HEAD'].includes(request.method)) return send('Operação indisponível na prévia.',405,{Allow:'GET, HEAD'})
  if (url.pathname==='/compra/video' || url.pathname==='/compra/midia') {
    try {
      const upstream='https://qoyvypeyqspdlkfermmd.supabase.co'
      if (!env.VSL_FONTE_CHAVE || env.VSL_FONTE_CHAVE.length!==64) return send('Vídeo indisponível.',503)
      const info=await fetch(upstream+'/functions/v1/ensina-hml-vsl-fonte',{
        redirect:'manual',headers:{apikey:'sb_publishable_G8VcfFUc1DkmaGL1ebMSJw_mw1bGfg2', Authorization:'Bearer '+env.VSL_FONTE_CHAVE, Accept:'application/json'},
      })
      if(!info.ok) return send('Vídeo indisponível.',503)
      const data=await info.json()
      const signed=typeof data.url==='string'?new URL(data.url):null
      if(signed && (signed.origin!==upstream || signed.username || signed.password ||
        !/^\/storage\/v1\/object\/sign\/vsl-homologacao\/principal\/[0-9a-f-]{36}[.](mp4|webm)$/.test(signed.pathname))) return send('Vídeo indisponível.',503)
      if(url.pathname==='/compra/video') return send(JSON.stringify({url:signed?'/compra/midia':null}),200,{'Content-Type':'application/json'})
      if(!signed) return send('Vídeo não encontrado.',404)
      const range=request.headers.get('Range')
      if(range && !/^bytes=(?:[0-9]{1,12}-[0-9]{0,12}|-[0-9]{1,12})$/.test(range)) return send('Intervalo inválido.',416)
      const file=await fetch(signed,{method:request.method,redirect:'manual',headers:range?{Range:range}:{}})
      if(![200,206,416].includes(file.status)) return send('Vídeo indisponível.',503)
      const h=new Headers(headers)
      for(const k of ['content-type','content-length','content-range','accept-ranges']) {
        const v=file.headers.get(k); if(v) h.set(k,v)
      }
      if(file.status!==416 && !/^video\/(mp4|webm)$/i.test(h.get('content-type')??'')) return send('Vídeo indisponível.',503)
      return new Response(file.body,{status:file.status,headers:h})
    } catch {return send('Vídeo indisponível.',503)}
  }
  if (/^\/compra(?:\/|$)/.test(url.pathname)) return send('Checkout não habilitado nesta homologação.',503)
  const cleanHeaders=new Headers(request.headers)
  cleanHeaders.delete('authorization')
  const assetUrl = new URL(url)
  if (!assetUrl.pathname.split('/').pop().includes('.')) assetUrl.pathname='/index.html'
  const asset = await env.ASSETS.fetch(new Request(assetUrl,{method:request.method,headers:cleanHeaders}))
  const safe = new Headers(asset.headers)
  for (const [key, value] of Object.entries({"content-security-policy":"default-src 'self'; base-uri 'none'; object-src 'none'; frame-ancestors 'none'; frame-src 'none'; form-action 'self'; script-src 'self' https://connect.facebook.net; style-src 'self' 'unsafe-inline'; font-src 'self' data:; img-src 'self' data: blob: https://www.facebook.com; media-src 'self' blob: https:; connect-src 'self' https://qoyvypeyqspdlkfermmd.supabase.co https://www.facebook.com https://connect.facebook.net","permissions-policy":"camera=(), microphone=(), geolocation=()","strict-transport-security":"max-age=31536000","x-frame-options":"DENY"})) safe.set(key,value)
  for (const [key,value] of Object.entries(headers)) safe.set(key,value)
  return new Response(asset.body,{status:asset.status,headers:safe})
}}
