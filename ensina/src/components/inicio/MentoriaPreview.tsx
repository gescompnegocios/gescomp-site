import { useEffect, useRef, useState } from 'react'
import type { FormatoDeMentoria } from '@/config/pagina-inicial'
import './mentoria-preview.css'

const momentos = ['Estou estudando', 'Estou começando a atender', 'Já trabalho na área', 'Outro momento']
const moeda = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' })
const campanhas = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term']
const titulos = ['Em que momento profissional você está?', 'Qual tema você quer trabalhar?', 'Quantos encontros você quer?', 'Revise e informe seus dados']

type DepoimentoAutorizado = { autor: string; texto: string }

export function MentoriaPreview({ formatos, temas, depoimentos = [] }: {
  formatos: readonly FormatoDeMentoria[]
  temas: string[]
  depoimentos?: readonly DepoimentoAutorizado[]
}) {
  const janela = useRef<HTMLDialogElement>(null)
  const titulo = useRef<HTMLHeadingElement>(null)
  const [passo, avancar] = useState(0)
  const [respostas, marcar] = useState(['', '', ''])
  const [video, mostrarVideo] = useState<string>()
  const opcoes = [momentos, temas, formatos.map(f => String(f.encontros))]
  const escolhido = formatos.find(f => String(f.encontros) === respostas[2])
  const origem = new URLSearchParams(window.location.search)

  useEffect(() => {
    const pedido = new AbortController()
    fetch('/compra/video', { signal: pedido.signal }).then(r => r.json()).then(d => {
      if (d.url === '/compra/midia') mostrarVideo(d.url)
    }).catch(() => {})
    return () => pedido.abort()
  }, [])

  useEffect(() => {
    if (janela.current?.open) titulo.current?.focus()
  }, [passo])

  function abrir(tema = '', formato = '') {
    janela.current?.querySelector('form')?.reset()
    marcar(['', tema, formato])
    avancar(0)
    janela.current?.showModal()
    titulo.current?.focus()
  }

  return (
    <div className="mentoria-preview">
      <section className="mentoria-hero" aria-labelledby="mentoria-vsl">
        <div className="mentoria-abertura">
          <h1 id="mentoria-vsl">Mentoria contábil individual e ao vivo com Gabriela Vieira</h1>
          <p>Você escolhe o tema e aprende com situações reais da rotina contábil.</p>
          <div className="mentoria-acao"><button className="mentoria-botao" onClick={() => abrir()}>Quero minha mentoria</button>
          <small>Responda 3 perguntas rápidas para montar sua mentoria</small></div>
        </div>
        <figure>
          <div className="mentoria-video">
            {video ? <video src={video} playsInline controls preload="metadata" aria-label="Vídeo sobre a mentoria" /> :
              <div className="mentoria-video-espera"><span aria-hidden="true">▶</span><p>Apresentação da mentoria</p><small>Vídeo pendente de aprovação</small></div>}
          </div>
          {video && <figcaption>Vídeo de teste da prévia</figcaption>}
        </figure>
      </section>
      <section className="mentoria-faixa">
        <h2>Você estudou a teoria. O cliente pergunta outra coisa.</h2>
        <p>Traga uma dúvida concreta da sua rotina e trabalhe o tema em um encontro individual ao vivo.</p>
      </section>
      <section className="mentoria-escura">
        <div className="mentoria-faixa mentoria-carta">
          <div><h2>Como funciona a mentoria</h2>
            <ol><li>Escolha o tema e o formato.</li><li>Depois do pagamento confirmado, confira o convite por e-mail.</li><li>Crie sua conta ou entre para combinar o horário com a Gabriela.</li></ol>
          </div>
          <div className="mentoria-papeis" aria-hidden="true"><b>GESCOMP Ensina</b><strong>Material de apoio</strong><span>Checklist · Resumo · Anotações</span></div>
        </div>
      </section>
      <section className="mentoria-faixa" id="temas">
        <h2>Escolha o tema do seu encontro.</h2>
        <ul className="mentoria-grade">{temas.map(tema => <li key={tema}><button onClick={() => abrir(tema)}>{tema}</button></li>)}</ul>
      </section>
      <section className="mentoria-faixa">
        <h2>Quem vai estar do outro lado da tela.</h2>
        <blockquote className="mentoria-papel">
          <p>Minha proposta é te levar para a prática e tornar o aprendizado mais próximo da sua realidade.</p>
          <p>Por isso o encontro é individual: quero conhecer você, ouvir suas dificuldades e direcionar o estudo para o que você realmente precisa.</p>
          <cite>Gabriela Vieira · Contadora</cite>
        </blockquote>
      </section>
      {depoimentos.length > 0 && <section className="mentoria-depoimentos" aria-label="Depoimentos sobre a mentoria">
        <ul>{[...depoimentos, ...depoimentos].map(({ autor, texto }, indice) =>
          <li key={indice} aria-hidden={indice >= depoimentos.length || undefined}>
            <blockquote className="mentoria-papel"><p>{texto}</p><cite>{autor}</cite></blockquote>
          </li>
        )}</ul>
      </section>}
      <section className="mentoria-escura" id="formatos">
        <div className="mentoria-faixa">
          <h2>Escolha quantos encontros você quer.</h2>
          <ul className="mentoria-grade">{formatos.map(f => <li key={f.encontros}><button onClick={() => abrir('', String(f.encontros))}>{f.nome} · {moeda.format(f.valor)}</button></li>)}</ul>
        </div>
      </section>
      <section className="mentoria-faixa">
        <h2>Dúvidas antes de marcar.</h2>
        <details><summary>Preciso assistir ao vídeo para comprar?</summary><p>Você pode abrir o questionário a qualquer momento.</p></details>
        <details><summary>Quando posso agendar?</summary><p>Após o pagamento confirmado e o acesso à sua conta, você poderá combinar o horário com a Gabriela.</p></details>
        <button className="mentoria-botao" onClick={() => abrir()}>Quero minha mentoria</button>
      </section>

      <p className="mentoria-identidade">Connect Negócios · Dados de cobrança pendentes de confirmação.</p>

      <dialog ref={janela} className="mentoria-quiz" aria-labelledby="mentoria-pergunta">
        <div className="mentoria-quiz-topo">
          <span aria-live="polite">{passo < 3 ? 'Pergunta ' + (passo + 1) + ' de 3' : 'Seus dados'}</span>
          <button type="button" aria-label="Fechar questionário" onClick={() => janela.current?.close()}>×</button>
        </div>
        <progress value={passo + 1} max={4} aria-label="Progresso do questionário" />
        <h2 id="mentoria-pergunta" tabIndex={-1} ref={titulo}>{titulos[passo]}</h2>
        <form method="post" action="/compra/iniciar" onSubmit={evento => {
          if (passo === 3) return
          evento.preventDefault()
          if (respostas[passo]) avancar(passo + 1)
        }}>
          {passo < 3 && <fieldset key={passo} className="mentoria-opcoes" aria-labelledby="mentoria-pergunta">
            {(opcoes[passo] ?? []).map(opcao => <label key={opcao}>
              <input type="radio" name="resposta" value={opcao} checked={respostas[passo] === opcao} required
                onChange={() => marcar(respostas.map((valor, i) => i === passo ? opcao : valor))} />
              {passo === 2 ? formatos.find(f => String(f.encontros) === opcao)?.nome : opcao}
            </label>)}
          </fieldset>}
          <fieldset hidden={passo !== 3} disabled={passo !== 3}>
            <p>{respostas[0]} · {respostas[1]} · {escolhido?.nome} · {moeda.format(escolhido?.valor ?? 0)}</p>
            <p>Ambiente de teste. Use dados fictícios. Nenhuma cobrança ou mensagem será enviada.</p>
            <input type="hidden" name="momento" value={respostas[0]} />
            <input type="hidden" name="tema" value={respostas[1]} />
            <input type="hidden" name="formato" value={respostas[2]} />
            <input type="hidden" name="visto" value={Math.round((escolhido?.valor ?? 0) * 100)} />
            {campanhas.map(chave => <input key={chave} type="hidden" name={chave} value={origem.get(chave) ?? ''} />)}
            <label>Nome <input name="nome" required maxLength={120} autoComplete="off" /></label>
            <label>E-mail fictício (.test) <input required type="email" name="email" maxLength={160} autoComplete="off" /></label>
            <label>WhatsApp fictício (11900000000) <input required type="tel" name="whatsapp" pattern="11900000000" placeholder="11900000000" autoComplete="off" /></label>
          </fieldset>
          <div className="mentoria-quiz-acoes">
            {passo > 0 && <button type="button" onClick={() => avancar(passo - 1)}>Voltar</button>}
            <button type="submit" className="mentoria-botao">{passo === 3 ? 'Ir para o checkout' : 'Continuar'}</button>
          </div>
        </form>
      </dialog>
    </div>
  )
}
