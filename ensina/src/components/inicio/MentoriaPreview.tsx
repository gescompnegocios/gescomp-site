import { Fragment, useEffect, useRef, useState, type CSSProperties } from 'react'
import { Plus } from 'lucide-react'
import { PREVIA_LOCAL_DA_MENTORIA } from '@/config/ambiente'
import { lerVideoDaVslPublico } from '@/lib/video'
import { useMidiaDaVslPublica } from '@/features/painel/agenda/midia-vsl-previa'
import { useConfiguracaoPublica } from '@/features/contato/useWhatsAppDasMentorias'
import type { FormatoDeMentoria } from '@/config/pagina-inicial'
import type { Modulo } from '@/config/modulos'
import { RodapeDaMentoria } from './RodapeDaMentoria'
import { QuizDaMentoria } from './QuizDaMentoria'
import './mentoria-preview.css'

const moeda = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' })
const rotulo = (n: number) => n + (n === 1 ? ' encontro' : ' encontros')
const duvidas = [
  ['Preciso já trabalhar na área?', 'Não. A mentoria atende estudantes, recém-formados e profissionais que querem reforçar um assunto.'],
  ['Não sei qual tema escolher. E agora?', 'No quiz, marque “Ainda não sei”. Você pode conversar sobre isso com a Gabriela ao agendar.'],
  ['Preciso assistir ao vídeo para continuar?', 'Não. Você pode abrir o quiz a qualquer momento.'],
  ['O que acontece após a confirmação do pagamento?', 'Você recebe um link por e-mail. Depois, combina o horário com a Gabriela pelo WhatsApp.'],
  ['Não recebi o e-mail. E agora?', 'Confira o spam e as promoções. Se não estiver lá, fale com o suporte da GESCOMP Ensina.'],
  ['A mentoria substitui uma formação?', 'Não. Cada módulo é focado em uma etapa da rotina de escritório.'],
]
type DepoimentoAutorizado = { autor: string; texto: string }
const exemplos = [
  'Espaço para um depoimento autorizado sobre o que mudou na prática.',
  'Espaço para um depoimento autorizado sobre uma dúvida resolvida no encontro.',
  'Espaço para um depoimento autorizado sobre o atendimento individual.',
  'Espaço para um depoimento autorizado sobre a rotina com clientes.',
].map(texto => ({ texto, autor: 'Exemplo de prévia · não é um depoimento real' }))

function Depoimentos({ itens }: { itens: readonly DepoimentoAutorizado[] }) {
  const [pausada, pausar] = useState(false)
  const papeis = [
    ['pautado', 300, -2.2, 0], ['quadric', 270, 1.7, 22],
    ['liso', 330, -1.1, -12], ['pautado', 285, 2.5, 10],
  ] as const
  if (!itens.length) return null
  const voltas = Math.max(2, Math.ceil(6 / itens.length))
  return <section className="band tint dep-band" id="depoimentos" aria-labelledby="depoimentos-titulo">
    <div className="wrap dep-controls">
      <h2 id="depoimentos-titulo">Depoimentos</h2>
      <button type="button" onClick={() => pausar(!pausada)}>{pausada ? 'Retomar animação' : 'Pausar animação'}</button>
    </div>
    <ul className="vh">{itens.map(({ autor, texto }, i) => <li key={i}>{texto} {autor}</li>)}</ul>
    <div className="esteira" data-pausada={pausada} aria-hidden="true">
      <div className="fila" style={{ '--dur': Math.max(45, itens.length * voltas * 8) + 's' } as CSSProperties}>
        {[0, 1].map(volta => <div className="grupo" key={volta}>{Array.from({ length: voltas }, (_, copia) => itens.map((item, i) => {
          const [tipo, largura, rotacao, desvio] = papeis[i % papeis.length] ?? papeis[0]
          return <figure className="recorte" key={copia + ':' + i} data-copia={copia > 0}
            style={{ '--w': largura + 'px', '--r': rotacao + 'deg', '--y': desvio + 'px' } as CSSProperties}>
            {tipo !== 'quadric' && <span className="fita" />}
            <div className={'pp ' + tipo}><blockquote>{item.texto}</blockquote><figcaption><b>{item.autor}</b></figcaption></div>
          </figure>
        }))}</div>)}
      </div>
    </div>
  </section>
}

export function MentoriaPreview({ formatos, modulos, depoimentos = [] }: {
  formatos: readonly FormatoDeMentoria[]
  modulos: readonly Modulo[]
  depoimentos?: readonly DepoimentoAutorizado[]
}) {
  const configuracao = useConfiguracaoPublica().data
  const raiz = useRef<HTMLDivElement>(null)
  const [escolhido, escolher] = useState(2)
  const [fixar, definirFixar] = useState(false)
  const selecionado = formatos.find(f => f.encontros === escolhido) ?? formatos[0]
  const itens = depoimentos.length ? depoimentos : PREVIA_LOCAL_DA_MENTORIA ? exemplos : []
  const videoConfigurado = lerVideoDaVslPublico(
    configuracao, window.location.origin, PREVIA_LOCAL_DA_MENTORIA,
  )
  const midiaPublica = useMidiaDaVslPublica()
  const [videoComErro, marcarVideoComErro] = useState<string>()
  const fonteDoVideo = midiaPublica.data ?? (midiaPublica.isFetching ? undefined : videoConfigurado)
  const video = fonteDoVideo !== videoComErro ? fonteDoVideo : undefined

  useEffect(() => {
    const area = raiz.current
    if (!area || !('IntersectionObserver' in window)) return
    const animacao = new IntersectionObserver(entradas => {
      for (const e of entradas) if (e.isIntersecting) {
        e.target.classList.add('in')
        animacao.unobserve(e.target)
      }
    }, { threshold: 0.25 })
    const botao = area.querySelector('.act')
    const fim = area.querySelector('#fim')
    let passou = false
    let noFim = false
    const barra = new IntersectionObserver(entradas => {
      for (const e of entradas) {
        if (e.target === botao) passou = !e.isIntersecting && e.boundingClientRect.bottom < 0
        if (e.target === fim) noFim = e.isIntersecting || e.boundingClientRect.bottom < 0
      }
      definirFixar(passou && !noFim)
    })
    const ancora = window.location.hash.slice(1)
    const destino = Array.from(area.querySelectorAll('section[id]')).find(secao => secao.id === ancora)
    const rolar = destino ? requestAnimationFrame(() => destino.scrollIntoView()) : undefined
    area.classList.add('js')
    area.querySelectorAll('[data-anim]').forEach(e => animacao.observe(e))
    if (botao) barra.observe(botao)
    if (fim) barra.observe(fim)
    return () => {
      if (rolar !== undefined) cancelAnimationFrame(rolar)
      animacao.disconnect()
      barra.disconnect()
      area.classList.remove('js')
    }
  }, [])

  return <QuizDaMentoria formatos={formatos} modulos={modulos.map(tema => tema.titulo)}>{abrir =>
    <div className="mentoria-preview vsl-aprovada" ref={raiz}>
      <div className="capa"><section className="hero" id="topo">
    <div className="hero-in">
      <div className="h-copy">
        <h1>Aprenda a rotina contábil com quem vive nela há mais de 12 anos.</h1>
        <p className="lede">Mentoria individual e ao vivo com a contadora Gabriela Vieira. Você escolhe o tema e aprende com situações reais do escritório.</p>
        <div className="act" data-reveal>
          <button className="btn" type="button" onClick={() => abrir()}>Quero minha mentoria</button>
          <p className="micro">3 perguntas rápidas para montar sua mentoria.</p>
        </div>
      </div>

      <figure className="vsl">
        <div className="vsl-frame" data-mode={video ? "ready" : "empty"}>
          {video ? <video key={video} src={video} playsInline controls preload="metadata" aria-label="Vídeo da Gabriela explicando a mentoria" onError={() => marcarVideoComErro(video)} /> :
          <div className="ph">
            <p className="ph-q">“Quero te levar para a prática.”</p>
            <p className="ph-who"><strong>Gabriela Vieira</strong><span>Vídeo da mentoria a confirmar</span></p>
          </div>}
        </div>
        {video && <figcaption>Assista com o som ligado.</figcaption>}
      </figure>
    </div>
  </section></div>
      <section className="band" id="dor" aria-labelledby="dor-t">
  <div className="wrap">
    <h2 id="dor-t">Você estudou a teoria. O cliente pergunta outra coisa.</h2>
    <div className="razo" data-anim>
      <div className="razo-head" aria-hidden="true"><span>Na faculdade</span><span>No escritório</span></div>
      <ul className="razo-body">
        <li style={{ "--i": 0 } as CSSProperties}><span className="l">Natureza jurídica e porte</span><span className="r">“Abro como MEI ou como ME?”</span></li>
        <li style={{ "--i": 1 } as CSSProperties}><span className="l">Anexos do Simples Nacional</span><span className="r">“Meu serviço cai no Anexo III ou no V?”</span></li>
        <li style={{ "--i": 2 } as CSSProperties}><span className="l">Verbas rescisórias</span><span className="r">“Quanto vai dar a rescisão dela?”</span></li>
        <li style={{ "--i": 3 } as CSSProperties}><span className="l">Débito e crédito</span><span className="r">“Como eu lanço esse extrato?”</span></li>
      </ul>
      <div className="saldo" style={{ "--i": 4 } as CSSProperties}><span className="l">Saldo</span><span className="r"><strong>Vivência de escritório</strong></span></div>
    </div>
  </div>
</section>
      <section className="band dark" id="como" aria-labelledby="como-t">
  <div className="wrap como">
    <div>
      <h2 id="como-t">Não é curso gravado. É um encontro ao vivo, só seu.</h2>
      <ol className="steps">
        <li><span className="n">1</span><h3>Escolha o tema e o pacote</h3><p>Responda ao quiz e confira o seu pedido.</p></li>
        <li><span className="n">2</span><h3>Crie sua conta</h3><p>Após a confirmação do pagamento, o link chega por e-mail.</p></li>
        <li><span className="n">3</span><h3>Agende com a Gabriela</h3><p>Da sua conta você vai direto para o WhatsApp dela marcar o horário.</p></li>
        <li><span className="n">4</span><h3>Encontro ao vivo</h3><p>Participe online. Checklists, resumos e suas anotações ficam com você.</p></li>
      </ol>
    </div>
    <div className="pasta-wrap">
      <div className="pasta" data-anim aria-hidden="true">
        <div className="p-tab"></div>
        <div className="p-back"></div>
        <div className="folha f1">
          <b>Checklist</b><strong>Conferência do PGDAS-D</strong>
          <p className="cb ok"><i></i>Receita do mês por atividade</p>
          <p className="cb ok"><i></i>Segregação de receitas</p>
          <p className="cb"><i></i>Anexo e Fator R</p>
          <p className="cb"><i></i>Retenções informadas</p>
        </div>
        <div className="folha f2">
          <b>Resumo</b><strong>Fator R</strong>
          <div className="fr">
            <div><span>28% ou mais</span><span>Anexo III</span></div>
            <div><span>Abaixo de 28%</span><span>Anexo V</span></div>
          </div>
        </div>
        <div className="folha f3">
          <b>Anotações do encontro</b>
          <p className="hand">conferir o CNAE antes</p>
          <p className="hand">pró-labore entra no Fator R</p>
          <p className="hand">revisar segregação</p>
        </div>
        <div className="p-front"><strong>GESCOMP</strong><span>Material de apoio</span></div>
      </div>
      <p className="pasta-note">Exemplo de material do Módulo 03.</p>
    </div>
  </div>
</section>
      <section className="band" id="temas" aria-labelledby="temas-t">
  <div className="wrap temas">
    <div className="t-intro">
      <h2 id="temas-t">Escolha o tema do seu encontro.</h2>
      <p className="sub">Também há encontros pontuais sobre atendimento ao cliente, honorários, regularização de empresas, obrigações acessórias e IRPF.</p>
    </div>
    <div className="mods">
      {modulos.map((modulo, i) => (
        <details className="mod" name="modulo-mentoria" key={modulo.slug ?? modulo.titulo}>
          <summary><span className="mod-n">Módulo {String(i + 1).padStart(2, '0')}</span><span className="mod-t">{modulo.titulo}</span><Plus className="pm" aria-hidden="true" /></summary>
          <div className="mod-b"><ul>{modulo.conteudos.map(item => <li key={item}>{item}</li>)}</ul>
            {modulo.notas.map(nota => <p className="pratica" key={nota.rotulo}><b>{nota.rotulo}:</b> {nota.texto}</p>)}
            <button className="btn sm" type="button" onClick={() => abrir(modulo.titulo)}>Quero este tema</button>
          </div>
        </details>
      ))}
    </div>
  </div>
</section>
      <section className="band tint" id="gabriela" aria-labelledby="gab-t">
  <div className="wrap gab">
    <div className="carta">
      <h2 id="gab-t">Quem vai estar do outro lado da tela.</h2>
      <div className="papel" id="papel">
        <p>Minha proposta é te levar para a prática e tornar o aprendizado mais próximo da sua realidade.</p>
        <p>Por isso o encontro é individual: quero conhecer você, ouvir suas dificuldades e direcionar o estudo para o que você realmente precisa.</p>
        <p className="ass">Gabriela Vieira<span>Contadora e fundadora da GESCOMP</span></p>
      </div>
    </div>
    <aside className="bal" aria-label="Ficha da Gabriela">
      <dl>
        <div><dt>Empresas e clientes atendidos</dt><dd>mais de 200</dd></div>
        <div><dt>Empresas com contrato ativo</dt><dd>mais de 50</dd></div>
        <div><dt>Registro</dt><dd>CRC-SE 009186</dd></div>
        <div className="tot"><dt>Rotina de escritório</dt><dd>mais de 12 anos</dd></div>
      </dl>
      <p>Escritório em Barra dos Coqueiros (SE), com clientes em cinco estados. <a href="https://instagram.com/gescomp_">Veja os vídeos dela no Instagram</a></p>
    </aside>
  </div>
</section>
      <Depoimentos itens={itens} />
      <section className="band dark" id="investimento" aria-labelledby="inv-t">
  <div className="wrap inv">
    <div>
      <h2 id="inv-t">Escolha quantos encontros você quer.</h2>
      <p className="sub">Compare os formatos e escolha o que faz sentido para o seu tema.</p>
      <h3 className="inc-t">Em todos os pacotes</h3>
      <ul className="inclui">
        <li><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7.5"/></svg><span>Encontro individual ao vivo, só você e a Gabriela</span></li>
        <li><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7.5"/></svg><span>Conteúdo combinado antes, focado no seu tema</span></li>
        <li><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7.5"/></svg><span>Material de apoio: checklists, resumos e modelos</span></li>
        <li><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7.5"/></svg><span>As anotações do seu encontro</span></li>
        <li><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7.5"/></svg><span>Acesso à plataforma GESCOMP Ensina</span></li>
      </ul>
      <p className="agenda">Os encontros são individuais, por isso a agenda tem horários limitados.</p>
    </div>
    <fieldset className="planos">
      <legend className="vh">Quantidade de encontros</legend>
      {formatos.map(f => (
        <Fragment key={f.encontros}>
          <input className="plano-input" type="radio" name="formato-mentoria" id={'formato-' + f.encontros} checked={selecionado?.encontros === f.encontros} onChange={() => escolher(f.encontros)} />
          <label className="plano" htmlFor={'formato-' + f.encontros}>
            <span className="radio" aria-hidden="true"></span>
            <span className="p-qtd">{rotulo(f.encontros)}</span>
            <span className="p-det">{f.nome}{f.encontros > 1 && <em>{moeda.format(f.valor / f.encontros)} por encontro</em>}</span>
            <span className="p-val">{moeda.format(f.valor)}</span>
          </label>
        </Fragment>
      ))}
      <div className="p-foot">
        <button className="btn full" type="button" disabled={!selecionado} onClick={() => selecionado && abrir('', String(selecionado.encontros))}>{selecionado ? 'Quero ' + rotulo(selecionado.encontros) : 'Formatos indisponíveis'}</button>
        <p>Escolha o formato e revise o pedido no quiz.</p>
      </div>
    </fieldset>
  </div>
</section>
      <section className="band" id="duvidas" aria-labelledby="faq-t">
  <div className="wrap faq">
    <h2 id="faq-t">Dúvidas antes de marcar.</h2>
    <div className="faq-list">
        {duvidas.map(([pergunta, resposta]) => <details key={pergunta}><summary>{pergunta}<Plus className="pm" aria-hidden="true" /></summary><p className="ans">{resposta}</p></details>)}
      </div>
  </div>
</section>
      <section className="band fim" id="fim" aria-labelledby="fim-t">
  <div className="wrap">
    <h2 id="fim-t">Qual tema você quer levar para a prática primeiro?</h2>
    <button className="btn alt" type="button" onClick={() => abrir()}>Quero minha mentoria</button>
  </div>
</section>
      <div className={fixar ? 'sticky on' : 'sticky'}>
        <p>Mentoria individual com a Gabriela</p>
        <button className="btn" type="button" onClick={() => abrir()}>Quero minha mentoria</button>
      </div>
      <RodapeDaMentoria naVsl />
    </div>
  }</QuizDaMentoria>
}
