import { criarClienteAdmin, lerAmbiente } from '../_shared/supabaseAdmin.ts'
import { hashDoToken, iguaisEmTempoConstante } from '../_shared/token-convite.ts'
import { derivarConvite, drenarFila, origemPrivada, type ItemFila } from './fila.ts'

declare const Deno: {
  serve(tratador: (req: Request) => Response | Promise<Response>): void
  env: { get(nome: string): string | undefined }
}

const uuid = /^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/
const responder = (estado: string, status = 200) =>
  Response.json({ estado }, { status, headers:{ 'Cache-Control':'no-store' } })

Deno.serve(async req => {
  const amb = lerAmbiente()
  const site = origemPrivada(amb.supabaseUrl,Deno.env.get('CHECKOUT_HML_SITE_URL'),Deno.env.get('CHECKOUT_HML_ENABLED'))
  const segredo = Deno.env.get('CHECKOUT_HML_INVITE_SECRET')
  if (!site || !segredo || segredo.length < 32 || !amb.serviceRoleKey) return responder('indisponivel',404)
  if (req.method !== 'POST') return responder('metodo',405)

  const modo = new URL(req.url).searchParams.get('modo')
  if (modo !== 'simular' && modo !== 'drenar') return responder('indisponivel',404)
  const credencial = Deno.env.get(modo === 'drenar' ? 'CHECKOUT_HML_WORKER_TOKEN' : 'CHECKOUT_HML_SIMULATOR_TOKEN')
  const auth = req.headers.get('Authorization') ?? ''
  if (!credencial || credencial.length < 32 || auth.length > 256 ||
      !iguaisEmTempoConstante(auth,`Bearer ${credencial}`)) return responder('indisponivel',404)

  try {
    const cliente = criarClienteAdmin(amb)
    const rpc = async (nome: string, args: Record<string,unknown> = {}) => {
      const { data, error } = await cliente.rpc(nome,args)
      if (error) throw new Error('erro interno na operação de homologação')
      return data
    }
    if (modo === 'drenar') {
      return responder(await drenarFila({
        reservar:async () => (await rpc('checkout_hml_reservar'))?.[0] as ItemFila ?? null,
        fixar:async (item,p_hash) => await rpc('checkout_hml_fixar_payload',{p_pedido:item.pedido,p_lease:item.lease,p_hash}) === true,
        finalizar:async (item,p_estado,provedor) => await rpc('checkout_hml_finalizar',{
          p_pedido:item.pedido,p_lease:item.lease,p_estado,p_provedor:provedor ?? null,
        }) === true,
      },amb.resend,fetch,site,segredo))
    }

    const leitor = req.body?.getReader()
    if (!leitor) return responder('invalido',400)
    let tamanho = 0
    let bruto = ''
    const decoder = new TextDecoder()
    while (true) {
      const { done, value } = await leitor.read()
      if (done) break
      tamanho += value.byteLength
      if (tamanho > 4096) {
        await leitor.cancel()
        return responder('invalido',413)
      }
      bruto += decoder.decode(value,{stream:true})
    }
    const dados = JSON.parse(bruto+decoder.decode())
    if (!dados || typeof dados !== 'object' || Array.isArray(dados) ||
        typeof dados.id !== 'string' || !uuid.test(dados.id) ||
        !Number.isSafeInteger(dados.centavos) || dados.centavos <= 0 || dados.centavos > 2147483647) return responder('invalido',400)
    if (dados.acao === 'cotar' && [1,2,4].includes(dados.encontros)) {
      const ok = await rpc('checkout_hml_cotar',{
        p_id:dados.id,p_encontros:dados.encontros,p_centavos:dados.centavos,p_origem:dados.origem ?? {},
      })
      return responder(ok ? 'cotado' : 'cotacao_invalida',ok ? 200 : 409)
    }
    if (dados.acao === 'resultado' && ['pendente','recusado','confirmado'].includes(dados.estado)) {
      const estado = await rpc('checkout_hml_confirmar',{
        p_id:dados.id,p_centavos:dados.centavos,p_estado:dados.estado,
        p_hash:await hashDoToken(await derivarConvite(dados.id,segredo)),
      })
      return responder(estado,estado === 'invalido' || estado === 'revisao' ? 409 : 200)
    }
    return responder('invalido',400)
  } catch (erro) {
    return erro instanceof SyntaxError ? responder('invalido',400) : responder('erro_temporario',503)
  }
})
