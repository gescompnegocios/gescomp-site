import { useEffect, useRef, useState, type ReactNode } from 'react'
import { MOMENTOS_MENTORIA, TEMAS_ABERTOS_MENTORIA } from '@/config/mentoria-quiz'
import type { FormatoDeMentoria } from '@/config/pagina-inicial'
import { formatarWhatsApp } from '@/lib/whatsapp'
import { PREVIA_LOCAL_DA_MENTORIA } from '@/config/ambiente'
import './quiz-da-mentoria.css'

const moeda = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' })
const campanhas = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term']
const titulos = [
  'Qual é o seu momento hoje?',
  'Qual tema você quer trabalhar?',
  'Quantos encontros você quer?',
  'Para onde enviamos seu acesso?',
]
const dicas = [
  '',
  'Se quiser combinar temas, escolha o principal.',
  'Cada encontro tem 1h30. Quanto mais encontros, menor o valor de cada um.',
  'Depois do pagamento, o link para criar sua conta chega neste e-mail.',
]
const campos = {
  nome: { rotulo: 'Nome completo', tipo: 'text', erro: 'Escreva seu nome completo.', limite: 120 },
  email: {
    rotulo: 'E-mail',
    tipo: 'email',
    erro: 'Confira o e-mail. Use um endereço fictício terminado em .test.',
    limite: 160,
  },
  whatsapp: {
    rotulo: 'WhatsApp',
    tipo: 'tel',
    erro: 'Use o WhatsApp fictício da prévia: (11) 90000-0000.',
  },
} as const
type Campo = keyof typeof campos
const nomes = Object.keys(campos) as Campo[]
const vazio = { nome: '', email: '', whatsapp: '' }
const digitos = (valor: string) => valor.replace(/\D/g, '')

export function QuizDaMentoria({
  formatos,
  modulos,
  children,
}: {
  formatos: readonly FormatoDeMentoria[]
  modulos: readonly string[]
  children: (abrir: (tema?: string, formato?: string) => void) => ReactNode
}) {
  const dialogo = useRef<HTMLDialogElement>(null)
  const corpo = useRef<HTMLDivElement>(null)
  const pergunta = useRef<HTMLHeadingElement>(null)
  const transicao = useRef<number | undefined>(undefined)
  const [aberto, setAberto] = useState(false)
  const [passo, ir] = useState(0)
  const [respostas, marcar] = useState(['', '', ''])
  const [dados, atualizar] = useState(vazio)
  const [erros, validar] = useState<Campo[]>([])
  const escolhido = formatos.find((f) => String(f.encontros) === respostas[2])
  const origem = new URLSearchParams(window.location.search)
  const opcoes = [
    MOMENTOS_MENTORIA.map((valor) => ({ valor, texto: valor })),
    [
      ...modulos.map((valor, i) => ({
        valor,
        texto: `Módulo ${String(i + 1).padStart(2, '0')}: ${valor}`,
      })),
      ...TEMAS_ABERTOS_MENTORIA.map((valor) => ({ valor, texto: valor })),
    ],
    formatos.map((f) => ({
      valor: String(f.encontros),
      texto: `${f.encontros} ${f.encontros === 1 ? 'encontro' : 'encontros'}, ${moeda.format(f.valor)}`,
    })),
  ]
  const titulo = titulos[passo] ?? `Confira seu pedido, ${dados.nome.trim().split(/\s+/)[0]}.`
  const compraLocal = PREVIA_LOCAL_DA_MENTORIA
  const fimSemCompra = !compraLocal && (passo === 3 || (passo === 2 && !formatos.length))
  const dica = fimSemCompra ? undefined : dicas[passo]
  const limparTransicao = () => window.clearTimeout(transicao.current)
  useEffect(() => {
    const pendente = transicao
    return () => window.clearTimeout(pendente.current)
  }, [])

  useEffect(() => {
    const elemento = dialogo.current
    if (aberto && elemento) {
      if (!elemento.open) elemento.showModal()
      corpo.current?.scrollTo(0, 0)
      pergunta.current?.focus({ preventScroll: true })
    }
  }, [aberto, passo])

  function abrir(tema = '', formato = '') {
    marcar(['', tema, formato])
    atualizar(vazio)
    validar([])
    ir(0)
    setAberto(true)
  }

  function proximas(valores = respostas) {
    const proxima = valores.findIndex((valor, indice) => indice > passo && !valor)
    ir(proxima === -1 ? 3 : proxima)
  }

  function selecionar(valor: string) {
    const novas = respostas.map((antiga, indice) => (indice === passo ? valor : antiga))
    marcar(novas)
    limparTransicao()
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) proximas(novas)
    else transicao.current = window.setTimeout(() => proximas(novas), 220)
  }

  function revisar() {
    const invalidos = {
      nome: dados.nome.trim().split(/\s+/).length < 2,
      email: !/^[a-z0-9._+-]{1,64}@[a-z0-9.-]+\.test$/i.test(dados.email.trim()),
      whatsapp: digitos(dados.whatsapp) !== '11900000000',
    }
    const faltas = nomes.filter((campo) => invalidos[campo])
    validar(faltas)
    const primeiro = faltas[0]
    if (primeiro)
      dialogo.current?.querySelector<HTMLInputElement>('#mentoria-quiz-' + primeiro)?.focus()
    else ir(4)
  }

  return (
    <>
      {children(abrir)}
      <dialog
        ref={dialogo}
        className="mentoria-quiz"
        aria-labelledby="mentoria-pergunta"
        onClose={() => {
          limparTransicao()
          setAberto(false)
        }}
      >
        <form
          method="post"
          action={compraLocal ? "/compra/iniciar" : undefined}
          noValidate
          onSubmit={(evento) => {
            if (compraLocal && passo === 4 && escolhido) return
            evento.preventDefault()
            if (compraLocal && passo === 3) revisar()
          }}
        >
          <div className="q-top">
            <div className="q-row">
              <span aria-live="polite">
                {fimSemCompra
                  ? 'Próximo passo'
                  : passo < 3
                  ? 'Pergunta ' + (passo + 1) + ' de 3'
                  : passo === 3
                    ? 'Seus dados'
                    : 'Resumo'}
              </span>
              <button
                className="q-close"
                type="button"
                aria-label="Fechar questionário"
                onClick={() => dialogo.current?.close()}
              >
                <svg
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  aria-hidden="true"
                >
                  <path d="M6 6l12 12M18 6 6 18" />
                </svg>
              </button>
            </div>
            <progress
              value={Math.min(4, passo + 1)}
              max={4}
              aria-label="Progresso do questionário"
            />
          </div>
          <div className="q-body" ref={corpo}>
            <div className="q-step" key={passo}>
              <h2 id="mentoria-pergunta" tabIndex={-1} ref={pergunta}>
                {fimSemCompra ? "Fale com a GESCOMP sobre sua mentoria" : titulo}
              </h2>
              {dica && <p className="q-hint">{dica}</p>}
              {fimSemCompra && (
                <>
                  <p className="q-hint">A compra online ainda não está disponível.</p>
                  <a className="mentoria-botao" href="#rodape-mentoria" onClick={() => dialogo.current?.close()}>
                    Ver canais de atendimento
                  </a>
                </>
              )}
              {passo < 3 && !fimSemCompra && (
                <div className="q-opts" role="group" aria-labelledby="mentoria-pergunta">
                  {(opcoes[passo] ?? []).map(({ valor, texto }) => (
                    <button
                      key={valor}
                      type="button"
                      className="q-opt"
                      aria-pressed={respostas[passo] === valor}
                      onClick={() => selecionar(valor)}
                    >
                      <span className="q-dot" aria-hidden="true" />
                      <span>{texto}</span>
                    </button>
                  ))}
                </div>
              )}
              {compraLocal && passo === 3 &&
                nomes.map((campo) => {
                  const config = campos[campo]
                  const id = 'mentoria-quiz-' + campo
                  const invalido = erros.includes(campo)
                  return (
                    <div className="q-field" key={campo}>
                      <label htmlFor={id}>{config.rotulo}</label>
                      <input
                        id={id}
                        type={config.tipo}
                        value={dados[campo]}
                        autoComplete="off"
                        maxLength={'limite' in config ? config.limite : undefined}
                        placeholder={campo === 'whatsapp' ? '(11) 90000-0000' : undefined}
                        aria-invalid={invalido}
                        aria-describedby={invalido ? id + '-erro' : undefined}
                        onChange={(evento) => {
                          const valor = evento.target.value
                          atualizar((atual) => ({
                            ...atual,
                            [campo]: campo === 'whatsapp' ? formatarWhatsApp(valor) : valor,
                          }))
                          validar((atuais) => atuais.filter((item) => item !== campo))
                        }}
                      />
                      {invalido && (
                        <p className="q-erro" id={id + '-erro'} role="alert">
                          {config.erro}
                        </p>
                      )}
                    </div>
                  )
                })}
              {compraLocal && passo === 4 && escolhido && (
                <>
                  <dl className="q-sum">
                    <div>
                      <dt>Pacote</dt>
                      <dd>
                        {escolhido.encontros} {escolhido.encontros === 1 ? 'encontro' : 'encontros'}{' '}
                        de 1h30
                      </dd>
                    </div>
                    <div>
                      <dt>Tema</dt>
                      <dd>
                        {(opcoes[1] ?? []).find((o) => o.valor === respostas[1])?.texto ??
                          respostas[1]}
                      </dd>
                    </div>
                    <div>
                      <dt>Acesso em</dt>
                      <dd>{dados.email.trim()}</dd>
                    </div>
                    <div className="q-tot">
                      <dt>Total</dt>
                      <dd>{moeda.format(escolhido.valor)}</dd>
                    </div>
                  </dl>
                  <input type="hidden" name="momento" value={respostas[0]} />
                  <input type="hidden" name="tema" value={respostas[1]} />
                  <input type="hidden" name="formato" value={respostas[2]} />
                  <input type="hidden" name="visto" value={Math.round(escolhido.valor * 100)} />
                  <input type="hidden" name="nome" value={dados.nome.trim()} />
                  <input type="hidden" name="email" value={dados.email.trim()} />
                  <input type="hidden" name="whatsapp" value={digitos(dados.whatsapp)} />
                  {campanhas.map((chave) => (
                    <input key={chave} type="hidden" name={chave} value={origem.get(chave) ?? ''} />
                  ))}
                  <button type="submit" className="mentoria-botao q-pay">
                    <svg
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      aria-hidden="true"
                    >
                      <rect x="5" y="10.5" width="14" height="10" rx="2" />
                      <path d="M8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5" />
                    </svg>
                    Ir para o pagamento
                  </button>
                  <p className="q-alt">
                    Depois do pagamento, você cria sua conta pelo e-mail e agenda o encontro com a
                    Gabriela no WhatsApp.
                  </p>
                  <p className="q-demo">
                    Prévia com dados fictícios. Nenhuma cobrança ou mensagem será enviada.
                  </p>
                </>
              )}
            </div>
          </div>
          {(passo > 0 || respostas[passo]) && (
            <div className="q-foot">
              {passo > 0 && (
                <button
                  type="button"
                  className="q-back"
                  onClick={() => {
                    limparTransicao()
                    ir(passo - 1)
                  }}
                >
                  Voltar
                </button>
              )}
              {compraLocal && passo === 3 && (
                <button type="submit" className="mentoria-botao">
                  Revisar pedido
                </button>
              )}
              {passo < 3 && respostas[passo] && (
                <button
                  type="button"
                  className="mentoria-botao"
                  onClick={() => {
                    limparTransicao()
                    proximas()
                  }}
                >
                  Continuar
                </button>
              )}
            </div>
          )}
        </form>
      </dialog>
    </>
  )
}
