const assert = require('node:assert/strict')
const { readFile } = require('node:fs/promises')
const { join } = require('node:path')
const { chromium } = require(require.resolve('playwright', { paths:[process.argv[4]] }))

const [arquivo, capturas] = process.argv.slice(2)
const htmlSeguro = '<meta charset="utf-8"><meta name="viewport" content="width=device-width"><meta http-equiv="Content-Security-Policy" content="default-src \'none\'; style-src \'unsafe-inline\'; img-src data:">'
const barra = (texto, escala) => `<div class="q-top"><div class="q-row"><span class="q-count">${texto}</span><button class="q-close" aria-label="Fechar"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg></button></div><div class="q-prog"><i style="transform:scaleX(${escala})"></i></div></div>`
const rodape = '<div class="q-foot"><button class="linkbtn">Voltar</button></div>'
const fundos = 'body{background:#f1f5f2}dialog::backdrop{background:rgba(0,28,32,.66)}'
const fim = '</div></div>'

async function executar(){
  const original = await readFile(arquivo,'utf8')
  const style = original.match(/<style>([\s\S]+?)<\/style>/)?.[1]
  const etapa = original.match(/q: 'Qual é o seu momento hoje\?',\s*o: \[([^\]]+)\]/)?.[1]
  assert.ok(style && etapa)
  const opcoes = Array.from(etapa.matchAll(/'([^']+)'/g),m=>m[1]).map(texto=>
    `<button class="opt" aria-pressed="false"><span class="dot"></span><span>${texto}</span></button>`).join('')
  const passo = barra('Pergunta 1 de 3',.25)+'<div class="q-body"><div class="q-step"><h3>Qual é o seu momento hoje?</h3><div class="opts">'+opcoes+'</div>'+fim
  const resumo = barra('Resumo',1)+`<div class="q-body"><div class="q-step"><h3>Confira seu pedido, Pessoa.</h3>
    <dl class="q-sum"><div><dt>Pacote</dt><dd>1 encontro de 1h30</dd></div><div><dt>Tema</dt><dd>Módulo 02: MEI na prática</dd></div>
    <div><dt>Acesso em</dt><dd>aluno@example.test</dd></div><div class="q-tot"><dt>Total</dt><dd>R$ 150,00</dd></div></dl>
    <button class="btn full"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="5" y="10.5" width="14" height="10" rx="2"/><path d="M8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5"/></svg>Ir para o pagamento</button>
    <p class="q-alt">Depois do pagamento, você cria sua conta pelo e-mail e agenda o encontro com a Gabriela no WhatsApp.</p>
    <p class="q-demo">Prévia com dados fictícios. Nenhuma cobrança ou mensagem será enviada.</p>${fim}${rodape}`
  const browser = await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe'})
  try{
    for(const width of [390,1440]){
      const p=await browser.newPage({viewport:{width,height:900},reducedMotion:'reduce'})
      await p.route('**/*',r=>r.abort())
      for(const [chave,markup] of [['passo1',passo],['resumo',resumo]]){
        await p.setContent(htmlSeguro+`<style>${style}${fundos}</style><dialog class="quiz">${markup}</dialog>`)
        await p.locator('dialog').evaluate(el=>{el.showModal();const h=el.querySelector('h3');h.tabIndex=-1;h.focus()})
        const ref = await p.screenshot()
        const real = await readFile(join(capturas,`quiz-${chave}-${width}.png`))
        await p.setViewportSize({width:width*2,height:928})
        const fig = (caption,img) => `<figure><figcaption>${caption}</figcaption><img src="data:image/png;base64,${img.toString('base64')}"></figure>`
        await p.setContent(htmlSeguro+`<style>body{margin:0;background:#00363c;color:white;font:16px system-ui;display:grid;grid-template-columns:1fr 1fr}figure{margin:0}figcaption{height:28px;text-align:center}img{display:block;width:100%}</style>`+
          fig('Referência do ZIP',ref)+fig('Prévia integrada',real))
        await p.screenshot({path:join(capturas,`comparacao-${chave}-${width}.png`)})
        await p.setViewportSize({width,height:900})
      }
      await p.close()
    }
  }finally{await browser.close()}
}
executar().catch(error=>{console.error(error.message);process.exitCode=1})
