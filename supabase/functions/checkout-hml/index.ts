import { simularHml } from './simulador.ts'
import { criarClienteAdmin, lerAmbiente } from '../_shared/supabaseAdmin.ts'
import { iguaisEmTempoConstante } from '../_shared/token-convite.ts'
import { drenarFila, origemPrivada, type ItemFila } from './fila.ts'

declare const Deno: {
  serve(tratador: (req: Request) => Response | Promise<Response>): void
  env: { get(nome: string): string | undefined }
}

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
    const resposta = await simularHml(JSON.parse(bruto+decoder.decode()),{
      rpc,
      catalogo:async () => {
        const { data, error } = await cliente.from('formatos')
          .select('encontros,nome,valor').in('encontros',[1,2,4]).eq('ativo',true).gt('valor',0).order('encontros')
        if (error) throw new Error('catálogo indisponível')
        return data
      },
    },segredo)
    const { status, ...corpo } = resposta
    return Response.json(corpo,{status,headers:{'Cache-Control':'no-store'}})
  } catch (erro) {
    return erro instanceof SyntaxError ? responder('invalido',400) : responder('erro_temporario',503)
  }
})
