import { emailLembrete24h } from '../_shared/emails/index.ts'
import type { IdentidadeLegal } from '../_shared/identidade.ts'
import { enviarEmail } from '../_shared/resend.ts'
import type { DependenciasResend } from '../_shared/resend.ts'

export interface Encontro {
  id: string
  inicio: string
  remarcacoes: number
  aluno_id: string
  contratacao_id: string
  link_reuniao: string | null
}
export interface Dependencias {
  agora: () => Date
  listar: (de: string, ate: string) => Promise<Encontro[]>
  dados: (
    e: Encontro,
  ) => Promise<{ email: string; tema: string; whatsapp: string; link: string | null }>
  aindaPendente: (e: Encontro) => Promise<boolean>
  marcar: (e: Encontro, data: string) => Promise<boolean>
  resend: DependenciasResend
  identidade?: IdentidadeLegal
}

export async function tratarLembretes(
  req: Request,
  segredo: string | undefined,
  obterDependencias: () => Dependencias | PromiseLike<Dependencias>,
): Promise<Response> {
  const recebido = req.headers.get('x-cron-secret') ?? ''
  if (!segredo || !recebido) return new Response('Não autorizado', { status: 401 })
  const hash = async (s: string) =>
    new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)))
  const [a, b] = await Promise.all([hash(recebido), hash(segredo)])
  let diferenca = 0
  for (const [i, byte] of a.entries()) diferenca |= byte ^ (b[i] ?? 0)
  if (diferenca) return new Response('Não autorizado', { status: 401 })
  if (req.method !== 'POST') return new Response('Método não permitido', { status: 405 })
  try {
    const deps = await obterDependencias()
    const agora = deps.agora()
    const encontros = await deps.listar(
      new Date(agora.getTime() + 23 * 3600000).toISOString(),
      new Date(agora.getTime() + 25 * 3600000).toISOString(),
    )
    let falhas = 0
    for (const encontro of encontros) {
      try {
        const dados = await deps.dados(encontro)
        if (!/^\d{10,15}$/.test(dados.whatsapp)) throw new Error('WhatsApp inválido')
        const email = emailLembrete24h({
          tema: dados.tema,
          inicio: encontro.inicio,
          link_reuniao: dados.link,
          link_whatsapp: `https://wa.me/${dados.whatsapp}`,
          identidade: deps.identidade,
        })
        if (!(await deps.aindaPendente(encontro))) continue
        const resultado = await enviarEmail(deps.resend, {
          tipo: 'lembrete_24h',
          para: dados.email,
          assunto: email.assunto,
          html: email.html,
          texto: email.texto,
          refTabela: 'encontros',
          refId: encontro.id,
          chaveIdempotencia: `lembrete-24h/${encontro.id}/${encontro.remarcacoes}`,
        })
        if (!resultado.ok || !(await deps.marcar(encontro, deps.agora().toISOString()))) falhas++
      } catch {
        falhas++
      }
    }
    return Response.json({ encontrados: encontros.length, falhas }, { status: falhas ? 500 : 200 })
  } catch {
    return Response.json({ erro: 'Não foi possível processar os lembretes.' }, { status: 500 })
  }
}
