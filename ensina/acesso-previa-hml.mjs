const encoder = new TextEncoder()
const cookie = '__Host-gescomp-previa'
const entrada = '/_previa/entrar'
const ttl = 30 * 60
const marca = 'https://mbeeksbnnabszuqzbyvu.supabase.co/storage/v1/object/public/marca-ensina/logo-email-gescomp-ensina.png'

async function chave(senha) {
  return crypto.subtle.importKey('raw',encoder.encode(senha),{name:'HMAC',hash:'SHA-256'},false,['sign','verify'])
}
function codificar(bytes) {
  return Array.from(new Uint8Array(bytes),byte=>byte.toString(16).padStart(2,'0')).join('')
}
function decodificar(hex) {
  return Uint8Array.from(hex.match(/../g),dupla=>parseInt(dupla,16))
}
async function assinatura(key,texto) {
  return crypto.subtle.sign('HMAC',key,encoder.encode(texto))
}
function pagina(nonce) {
  return `<!doctype html><html lang="pt-BR"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>Acesso à homologação · GESCOMP Ensina</title>
<style nonce="${nonce}">*{box-sizing:border-box}body{margin:0;min-height:100vh;display:grid;place-items:center;padding:20px;background:#003f4a;color:#00313a;font:1rem/1.5 system-ui,sans-serif}main{width:min(100%,28rem);padding:clamp(1.4rem,5vw,2.4rem);border-radius:16px;background:#fff6e8}.marca{display:block;width:min(13.5rem,100%);height:auto}h1{font-size:clamp(1.6rem,5vw,2rem);line-height:1.15;margin:.8em 0 .5em}label,input,button{display:block;width:100%}input,button{min-height:46px;border-radius:8px;font:inherit;padding:.4rem .7rem}.campo-senha{position:relative;margin:.35rem 0 1rem}input{border:1px solid #557176;min-height:48px;padding-right:3.4rem}input::-ms-reveal{display:none}button{border:none;background:#f28a1e;color:#00313a;font-weight:700;cursor:pointer}.olho{position:absolute;right:2px;top:2px;width:44px;height:44px;min-height:44px;padding:0;display:grid;place-items:center;color:#005763;background:transparent}.olho:hover{background:#e7f2f1}.olho svg{width:22px;height:22px}.olho .risco{display:none}input[type=text]+.olho .risco{display:block}button:focus-visible,input:focus-visible{outline:3px solid #005763;outline-offset:3px}#mensagem{color:#8f291a;min-height:1.5em}</style>
<main><img class="marca" src="${marca}" alt="GESCOMP Ensina" width="720" height="240" referrerpolicy="no-referrer"><h1>Acesso à homologação</h1><p>Entre com a senha da prévia para continuar no endereço que você abriu.</p>
<form><label for="senha">Senha da prévia</label><div class="campo-senha"><input id="senha" type="password" autocomplete="current-password" maxlength="200" required>
<button class="olho" type="button" aria-label="Mostrar senha" aria-controls="senha"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/><path class="risco" d="m3 3 18 18"/></svg></button></div><button type="submit">Continuar</button><p id="mensagem" role="status"></p></form>
<noscript>Ative o JavaScript para entrar na prévia.</noscript></main>
<script nonce="${nonce}">const campoSenha=document.getElementById('senha');
const olho=document.querySelector('.olho');
function mostrarSenha(visivel){
  campoSenha.type=visivel?'text':'password';
  olho.setAttribute('aria-label',visivel?'Ocultar senha':'Mostrar senha');
}
olho.addEventListener('click',()=>mostrarSenha(campoSenha.type==='password'));
document.querySelector('form').addEventListener('submit',async e=>{e.preventDefault();mostrarSenha(false);const f=document.getElementById('senha'),m=document.getElementById('mensagem');try{const r=await fetch('${entrada}',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({senha:f.value}),redirect:'error'});f.value='';if(r.ok){location.reload();return}m.textContent=r.status===403?'Senha da prévia incorreta.':'A prévia está indisponível. Tente novamente.'}catch{m.textContent='Não foi possível acessar a prévia. Tente novamente.'}});</script></html>`
}

export async function acessoPrevia(request,url,senha,send) {
  if (!senha || senha.length < 32) return send('Prévia indisponível.',503)
  const key = await chave(senha)
  const agora = Math.floor(Date.now()/1000)

  if (url.pathname === entrada) {
    if(request.method !== 'POST') return send('',405,{Allow:'POST'})
    if(request.headers.get('Origin') !== url.origin || request.headers.get('Content-Type') !== 'application/json') return send('',403)
    const limite = 1024
    const leitor = request.body?.getReader()
    if (!leitor) return send('',400)
    const dados = new Uint8Array(limite)
    let total = 0
    for (;;) {
      const {done,value} = await leitor.read()
      if (done) break
      if (total + value.length > limite) { await leitor.cancel(); return send('',413) }
      dados.set(value,total)
      total += value.length
    }
    let recebida
    try { recebida=JSON.parse(new TextDecoder().decode(dados.subarray(0,total)))?.senha }
    catch { return send('',400) }
    if (typeof recebida !== 'string' || recebida.length > 200) return send('',403)
    const correta=await assinatura(key,'previa/login/v1/'+senha)
    if (!await crypto.subtle.verify('HMAC',key,correta,encoder.encode('previa/login/v1/'+recebida))) return send('',403)
    const expira=String(agora+ttl)
    const marcar=codificar(await assinatura(key,'previa/sessao/v1/'+expira))
    return new Response(null,{status:204,headers:{'Cache-Control':'private, no-store','Set-Cookie':`${cookie}=${expira}.${marcar}; Path=/; Max-Age=${ttl}; Secure; HttpOnly; SameSite=Lax`}})
  }

  const sessao=(request.headers.get('Cookie')??'').match(/(?:^|;\s*)__Host-gescomp-previa=(\d{10})\.([a-f0-9]{64})(?:;|$)/)
  if(sessao && Number(sessao[1]) > agora &&
      await crypto.subtle.verify('HMAC',key,decodificar(sessao[2]),encoder.encode('previa/sessao/v1/'+sessao[1]))) return null

  const atual=request.headers.get('Authorization')??''
  if (atual.length <= 360 && atual.startsWith('Basic ')) {
    const esperado='Basic '+btoa('rafael:'+senha)
    const conferir=await assinatura(key,'previa/basic/v1/'+esperado)
    if (await crypto.subtle.verify('HMAC',key,conferir,encoder.encode('previa/basic/v1/'+atual))) return null
  }

  const paginaHtml=request.method === 'GET' && request.headers.get('Accept')?.includes('text/html')
  if (!paginaHtml || /^\/(?:api|assets|compra)(?:\/|$)/.test(url.pathname)) return send('Prévia privada da GESCOMP.',401)
  const nonce=codificar(crypto.getRandomValues(new Uint8Array(16)))
  return send(pagina(nonce),401,{
    'Content-Type':'text/html; charset=UTF-8',
    'Content-Security-Policy':`default-src 'none'; img-src ${marca}; script-src 'nonce-${nonce}'; style-src 'nonce-${nonce}'; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'`,
  })
}
