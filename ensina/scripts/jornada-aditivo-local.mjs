export function jornadaLocal(checkout, { html, resposta, formulario, esc, resumo, cookie, setCookie }) {
  function continuar(res, entrada) {
    return resposta(res,303,'',entrada.pedido ? '/compra/agendar/'+entrada.pedido : '/compra/aluno',
      setCookie('aluno_teste',entrada.sessao,'/compra',3600))
  }
  const senha = '<label>Senha de teste <input type="password" name="senha" required minlength="8" maxlength="72"></label>'
  const formEntrar = '<form method="post"><label>E-mail fictício (.test) <input type="email" name="email" required></label>'+senha+'<button>Entrar</button></form>'
  return async function atenderJornada(req,res,pathname) {
    const sessao = cookie(req,'aluno_teste')
    const token = pathname.split('/').at(-1)
    if (pathname.startsWith('/compra/recibo/')) {
      if (!checkout.acesso.verificar(token)) return resposta(res,404,html('Convite indisponível ou expirado',''))
      if (req.method === 'POST') {
        const form = await formulario(req)
        const entrada = form && await checkout.acesso.concluir(token,form)
        if (entrada) return continuar(res,entrada)
        return resposta(res,422,html('Cadastro não concluído',`<p>Revise os dados. Se já tem conta, <a href="/compra/entrar/${token}">entre com sua senha</a>.</p><a href="${pathname}">Voltar ao cadastro</a>`))
      }
      if (req.method !== 'GET') return resposta(res,405,'')
      return resposta(res,200,html('Crie sua conta de teste',`<p>O acesso será vinculado ao e-mail do pedido.</p>
        <form method="post"><label>Nome de teste <input name="nome" required maxlength="120"></label>${senha}
        <label><input type="checkbox" name="regras" required> Aceito as regras de teste</label>
        <label><input type="checkbox" name="privacidade" required> Aceito o uso de dados fictícios</label>
        <label><input type="checkbox" name="maioridade" required> Declaro que tenho 18 anos ou mais</label>
        <button>Criar conta</button></form><a href="/compra/entrar/${token}">Já tenho conta</a>`))
    }
    if (pathname === '/compra/entrar' || pathname.startsWith('/compra/entrar/')) {
      const codigo = pathname === '/compra/entrar' ? undefined : token
      if (codigo && !checkout.acesso.verificar(codigo)) return resposta(res,404,html('Convite indisponível ou expirado',''))
      if (req.method === 'GET') return resposta(res,200,html('Entrar na área do aluno de teste',formEntrar))
      if (req.method !== 'POST') return resposta(res,405,'')
      const form = await formulario(req)
      const entrada = form && checkout.acesso.entrar(form,codigo)
      if (entrada) return continuar(res,entrada)
      return resposta(res,403,html('Acesso não confirmado',formEntrar))
    }
    if (pathname === '/compra/aluno' && req.method === 'GET') {
      const pedidos = checkout.acesso.pedidos(sessao)
      if (!pedidos.length) return resposta(res,403,html('Entre para acessar seus pedidos','<a href="/compra/entrar">Entrar</a>'))
      return resposta(res,200,html('Seus pedidos de teste',pedidos.map(({pedido}) => `<p>${esc(checkout.buscar(pedido).nome)} <a href="/compra/agendar/${pedido}">Abrir pedido</a></p>`).join('')))
    }
    if (req.method === 'GET' && (pathname.startsWith('/compra/agendar/') || pathname.startsWith('/compra/contato-teste/'))) {
      const pedido = checkout.buscar(token)
      if (!pedido || pedido.estado !== 'confirmado' || !checkout.acesso.temAcesso(sessao,token)) return resposta(res,403,html('Entre para acessar o pedido','<a href="/compra/entrar">Entrar</a>'))
      if (pathname.startsWith('/compra/contato-teste/')) return resposta(res,200,html('WhatsApp simulado',`<p>Quero combinar o horário de ${esc(pedido.nome)}. Referência ${pedido.id.slice(0,8)}.</p><p>Nenhuma mensagem foi enviada. O horário ainda precisa ser confirmado.</p>`))
      return resposta(res,200,html('Sua mentoria',`${resumo(pedido)}<a href="/compra/contato-teste/${pedido.id}">Agendar com a Gabriela</a><p>O contato é simulado nesta prévia.</p>`))
    }
    return false
  }
}
