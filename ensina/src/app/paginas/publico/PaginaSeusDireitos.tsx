import { useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { Select } from '@/components/ui/Select'
import { Textarea } from '@/components/ui/Textarea'
import { comAvisoDeTextoLivre } from '@/config/aviso-texto-livre'
import { ROTAS } from '@/config/rotas'
import { focarPrimeiroErro } from '@/lib/foco-no-erro'
import { BotaoWhatsAppDaGabriela } from '@/features/contato/BotaoWhatsAppDaGabriela'
import { CONTEUDO_SEUS_DIREITOS as C, TIPOS_DE_PEDIDO } from '@/features/titular/conteudo'
import {
  criarApiTitular,
  ErroPedidoTitular,
  FORMULARIO_VAZIO,
  LIMITE_DA_DESCRICAO,
  validarFormulario,
} from '@/features/titular/pedido'

const api = criarApiTitular({
  urlDoProjeto: (import.meta.env.VITE_SUPABASE_URL ?? '').trim(),
  chavePublica: (import.meta.env.VITE_SUPABASE_ANON_KEY ?? '').trim() || undefined,
  fetch: (url, init) => fetch(url, init),
})

export function PaginaSeusDireitos() {
  const [dados, setDados] = useState(FORMULARIO_VAZIO)
  const [erros, setErros] = useState<ReturnType<typeof validarFormulario>>({})
  const [falha, setFalha] = useState('')
  const [protocolo, setProtocolo] = useState('')
  const [ocupado, setOcupado] = useState(false)
  const alterar = (campo: keyof typeof dados, valor: string) => setDados((d) => ({ ...d, [campo]: valor }))

  async function enviar(e: FormEvent) {
    e.preventDefault()
    if (ocupado) return
    setFalha('')
    const problemas = validarFormulario(dados)
    setErros(problemas)
    if (Object.keys(problemas).length > 0) {
      focarPrimeiroErro(e.currentTarget as HTMLFormElement)
      return
    }
    setOcupado(true)
    try {
      setProtocolo(await api.enviar(dados))
      setDados(FORMULARIO_VAZIO)
    } catch (erro) {
      setFalha(erro instanceof ErroPedidoTitular ? erro.message : 'Não foi possível enviar seu pedido agora. Tente novamente em instantes.')
    } finally {
      setOcupado(false)
    }
  }

  return (
    <article className="max-w-prose">
      <h1 className="text-h1">{C.titulo}</h1>
      <p className="mt-8 text-lg">{C.introducao}</p>

      <section aria-labelledby="seus-direitos" className="mt-10 border-t border-linha pt-8">
        <h2 id="seus-direitos" className="text-h3">
          O que você pode pedir
        </h2>
        <ul className="mt-4 list-disc space-y-2 pl-6 text-lg marker:text-petroleo-vibrante">
          {C.direitos.map((d) => (
            <li key={d}>{d}</li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="prazo" className="mt-10 border-t border-linha pt-8">
        <h2 id="prazo" className="text-h3">
          Prazo e como respondemos
        </h2>
        <div className="mt-4 space-y-4 text-lg">
          {C.prazo.map((p) => (
            <p key={p}>{p}</p>
          ))}
          <p>
            {C.aluno} <Link to={ROTAS.aluno.perfil}>Abrir "Meus dados"</Link>.
          </p>
        </div>
      </section>

      <section aria-labelledby="exclusao" className="mt-10 border-t border-linha pt-8">
        <h2 id="exclusao" className="text-h3">
          {C.exclusao.titulo}
        </h2>
        <ul className="mt-4 list-disc space-y-2 pl-6 text-lg marker:text-petroleo-vibrante">
          {C.exclusao.itens.map((i) => (
            <li key={i}>{i}</li>
          ))}
        </ul>
        <h3 className="mt-6 text-lg font-semibold">{C.canal.titulo}</h3>
        <p className="mt-2 text-lg">{C.canal.texto}</p>
      </section>

      <section aria-labelledby="pedido" className="mt-10 border-t border-linha pt-8">
        <h2 id="pedido" className="text-h3">
          {C.formulario.titulo}
        </h2>
        {protocolo ? (
          <p
            role="status"
            className="mt-6 rounded-botao border-l-4 border-sucesso bg-sucesso-fundo px-4 py-3 font-semibold text-sucesso"
          >
            {C.formulario.sucesso(protocolo)}
          </p>
        ) : (
          <form onSubmit={enviar} noValidate className="relative mt-6 grid gap-4">
            <Input
              rotulo="Nome completo"
              required
              maxLength={120}
              autoComplete="name"
              value={dados.nome}
              erro={erros.nome}
              onChange={(e) => alterar('nome', e.target.value)}
            />
            <Input
              rotulo="E-mail"
              required
              type="email"
              maxLength={254}
              autoComplete="email"
              ajuda={C.formulario.ajudaEmail}
              value={dados.email}
              erro={erros.email}
              onChange={(e) => alterar('email', e.target.value)}
            />
            <Select
              rotulo="O que você quer pedir"
              required
              value={dados.tipo}
              erro={erros.tipo}
              onChange={(e) => alterar('tipo', e.target.value)}
            >
              <option value="">Escolha uma opção</option>
              {TIPOS_DE_PEDIDO.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.rotulo}
                </option>
              ))}
            </Select>
            <Textarea
              rotulo="Conte mais (opcional)"
              ajuda={comAvisoDeTextoLivre()}
              maxLength={LIMITE_DA_DESCRICAO}
              value={dados.descricao}
              erro={erros.descricao}
              onChange={(e) => alterar('descricao', e.target.value)}
            />
            {/* Campo isca: fora da tela, fora da ordem de tabulação e escondido de leitores de tela. */}
            <div aria-hidden="true" className="absolute -left-[9999px] h-px w-px overflow-hidden">
              <label>
                Não preencha este campo
                <input
                  type="text"
                  tabIndex={-1}
                  autoComplete="off"
                  className="text-base"
                  value={dados.site_empresa}
                  onChange={(e) => alterar('site_empresa', e.target.value)}
                />
              </label>
            </div>
            {falha && (
              <p role="alert" className="rounded-botao border-l-4 border-erro bg-erro-fundo px-4 py-3 font-semibold text-erro">
                {falha}
              </p>
            )}
            <div className="flex flex-wrap items-center gap-3">
              <Button type="submit" carregando={ocupado} className="w-full sm:w-auto">
                Enviar pedido
              </Button>
              <BotaoWhatsAppDaGabriela texto="Olá! Quero fazer um pedido sobre meus dados pessoais.">
                Prefiro falar pelo WhatsApp
              </BotaoWhatsAppDaGabriela>
            </div>
          </form>
        )}
      </section>

      <p className="mt-10 border-t border-linha pt-6 text-texto-2">{C.anpd}</p>
      <p className="mt-4">
        <Link to={ROTAS.privacidade}>Voltar à política de privacidade</Link>
      </p>
    </article>
  )
}
