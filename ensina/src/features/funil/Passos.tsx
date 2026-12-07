import { Controller, useController, useWatch, type UseFormReturn } from 'react-hook-form'
import { LinkLegal } from '@/components/AvisoLegal'
import { Checkbox } from '@/components/ui/Checkbox'
import { Input } from '@/components/ui/Input'
import { CamposMunicipio } from '@/components/ui/CamposMunicipio'
import { classesDoControle } from '@/components/ui/campo-classes'
import { AVISO_TEXTO_LIVRE, comAvisoDeTextoLivre, ID_AVISO_DIFICULDADE } from '@/config/aviso-texto-livre'
import { ROTAS } from '@/config/rotas'
import { DECLARACAO_MAIORIDADE } from '@/config/textos'
import {
  DIFICULDADE_MAXIMA,
  OPCOES_POR_CAMPO,
  TEMAS,
  TEMA_OUTRO,
  TEMA_OUTRO_MAXIMO,
  type CampoDeEscolha,
} from '@/config/funil'
import { cn } from '@/lib/cn'
import { formatarWhatsApp, type FormularioDoFunil } from './validacao'

type Formulario = UseFormReturn<FormularioDoFunil>

/**
 * Revalida o campo assim que ele muda, mas só se ele já estava com erro. Sem isso a mensagem de erro
 * só sumiria ao sair do campo, e o texto que desaparece empurra o botão seguinte para cima no meio do
 * toque (o toque no aceite ou no Enviar se perde).
 */
function revalidar(form: Formulario, campo: keyof FormularioDoFunil) {
  setTimeout(() => {
    if (form.getFieldState(campo).error) void form.trigger(campo)
  }, 0)
}

function registrar(form: Formulario, campo: keyof FormularioDoFunil) {
  return form.register(campo, { onChange: () => revalidar(form, campo) })
}

const LINHA =
  'flex min-h-14 cursor-pointer items-center gap-4 border-b border-linha px-2 py-3 text-lg ' +
  'transition-colors hover:bg-campo has-checked:bg-agua has-checked:font-semibold'

function Opcao({
  form,
  campo,
  id,
  rotulo,
}: {
  form: Formulario
  campo: CampoDeEscolha
  id: string
  rotulo: string
}) {
  return (
    <label className={LINHA}>
      <input
        type="radio"
        value={id}
        className="size-6 shrink-0 cursor-pointer accent-petroleo"
        {...form.register(campo, { onChange: () => form.clearErrors(campo) })}
      />
      <span>{rotulo}</span>
    </label>
  )
}

function Erro({ id, texto }: { id: string; texto?: string }) {
  return texto ? (
    <p id={id} role="alert" className="mt-3 text-base font-semibold text-erro">
      {texto}
    </p>
  ) : null
}

/** Pergunta de escolha única. No tema, os módulos e os complementares vêm em duas listas. */
export function PassoDeEscolha({
  form,
  campo,
  idDoTitulo,
}: {
  form: Formulario
  campo: CampoDeEscolha
  idDoTitulo: string
}) {
  const erro = form.formState.errors[campo]?.message
  const idErro = `erro-${campo}`
  const temaEscolhido = useWatch({ control: form.control, name: 'tema_id' })
  const grupos =
    campo === 'tema_id'
      ? [
          { titulo: 'Módulos', itens: TEMAS.filter((t) => t.tipo === 'modulo') },
          {
            titulo: 'Temas complementares',
            itens: [
              ...TEMAS.filter((t) => t.tipo === 'complementar'),
              ...OPCOES_POR_CAMPO.tema_id.filter((o) => o.id === TEMA_OUTRO),
            ],
          },
        ]
      : [{ titulo: null, itens: OPCOES_POR_CAMPO[campo] }]

  return (
    <div>
      <div
        role="radiogroup"
        aria-labelledby={idDoTitulo}
        aria-describedby={erro ? idErro : undefined}
        aria-invalid={erro ? true : undefined}
        className="flex flex-col gap-6"
      >
        {grupos.map((g) => (
          <div key={g.titulo ?? 'unico'}>
            {g.titulo ? (
              <p className="mb-1 text-base font-semibold text-texto-2">{g.titulo}</p>
            ) : null}
            <div className="border-t border-linha">
              {g.itens.map((o) => (
                <Opcao key={o.id} form={form} campo={campo} id={o.id} rotulo={o.rotulo} />
              ))}
            </div>
          </div>
        ))}
      </div>
      <Erro id={idErro} texto={erro} />
      {campo === 'tema_id' && temaEscolhido === TEMA_OUTRO ? (
        <div className="mt-6">
          <Input
            rotulo="Qual assunto? (opcional)"
            maxLength={TEMA_OUTRO_MAXIMO}
            autoComplete="off"
            ajuda={comAvisoDeTextoLivre()}
            erro={form.formState.errors.tema_outro?.message}
            {...registrar(form, 'tema_outro')}
          />
        </div>
      ) : null}
    </div>
  )
}

/** Dificuldade: texto livre de até 500 caracteres, com o exemplo do pacote como dica. */
export function PassoDeTexto({
  form,
  idDoTitulo,
  exemplo,
}: {
  form: Formulario
  idDoTitulo: string
  exemplo: string
}) {
  const erro = form.formState.errors.dificuldade?.message
  const texto = useWatch({ control: form.control, name: 'dificuldade' })
  return (
    <div>
      <p id={ID_AVISO_DIFICULDADE} className="mb-2 text-base text-texto-2">
        {AVISO_TEXTO_LIVRE}
      </p>
      <textarea
        rows={6}
        maxLength={DIFICULDADE_MAXIMA}
        aria-labelledby={idDoTitulo}
        aria-describedby={`${ID_AVISO_DIFICULDADE} dica-dificuldade${erro ? ' erro-dificuldade' : ''}`}
        aria-invalid={erro ? true : undefined}
        placeholder={exemplo}
        className={cn(classesDoControle, 'min-h-40 resize-y py-3 text-lg')}
        {...form.register('dificuldade', { onChange: () => form.clearErrors('dificuldade') })}
      />
      <p id="dica-dificuldade" className="mt-2 text-sm text-texto-2">
        {Array.from(texto ?? '').length} de {DIFICULDADE_MAXIMA} caracteres
      </p>
      <Erro id="erro-dificuldade" texto={erro} />
    </div>
  )
}

/** Dados de contato, aceite de privacidade e o campo isca (honeypot, invisível para pessoas). */
export function PassoDeContato({ form }: { form: Formulario }) {
  const e = form.formState.errors
  const { field: campoUf } = useController({ control: form.control, name: 'uf' })
  const { field: campoCidade } = useController({ control: form.control, name: 'cidade' })
  return (
    <div className="flex flex-col gap-5">
      <Input
        rotulo="Nome completo"
        required
        autoComplete="name"
        maxLength={120}
        erro={e.nome?.message}
        {...registrar(form, 'nome')}
      />
      <Controller
        control={form.control}
        name="whatsapp"
        render={({ field }) => (
          <Input
            rotulo="WhatsApp"
            required
            type="tel"
            inputMode="tel"
            autoComplete="tel-national"
            placeholder="(00) 00000-0000"
            erro={e.whatsapp?.message}
            name={field.name}
            ref={field.ref}
            onBlur={field.onBlur}
            value={field.value}
            onChange={(ev) => {
              field.onChange(formatarWhatsApp(ev.target.value))
              revalidar(form, 'whatsapp')
            }}
          />
        )}
      />
      <Input
        rotulo="E-mail"
        required
        type="email"
        inputMode="email"
        autoComplete="email"
        maxLength={254}
        erro={e.email?.message}
        {...registrar(form, 'email')}
      />
      <CamposMunicipio
        obrigatorio
        uf={campoUf.value}
        cidade={campoCidade.value}
        refUf={campoUf.ref}
        refCidade={campoCidade.ref}
        onBlurUf={campoUf.onBlur}
        onBlurCidade={campoCidade.onBlur}
        erros={{ uf: e.uf?.message, cidade: e.cidade?.message }}
        onChange={(local) => {
          form.setValue('uf', local.uf, { shouldDirty: true })
          form.setValue('cidade', local.cidade, { shouldDirty: true })
          revalidar(form, 'uf')
          revalidar(form, 'cidade')
        }}
      />
      <Checkbox
        rotulo={
          <>
            Li e aceito a <LinkLegal para={ROTAS.privacidade}>política de privacidade</LinkLegal>.
          </>
        }
        erro={e.aceite_privacidade?.message}
        {...registrar(form, 'aceite_privacidade')}
      />
      <Checkbox
        rotulo={DECLARACAO_MAIORIDADE}
        erro={e.declaracao_maioridade?.message}
        {...registrar(form, 'declaracao_maioridade')}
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
            {...form.register('site_empresa')}
          />
        </label>
      </div>
    </div>
  )
}
