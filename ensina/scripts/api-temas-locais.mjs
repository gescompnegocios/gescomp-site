import { SLUG_DE_TEMA } from '../src/config/catalogo-de-temas.ts'

export const ROTA_ADMIN_TEMAS = '/compra/painel/api/temas'
const limite = 4096
const erros = {
  invalido: [422, 'Confira o nome, a descrição e o tipo do tema.'],
  duplicado: [
    409,
    'Já existe um tema com esse nome. Busque na lista, inclusive entre os desativados.',
  ],
  nao_encontrado: [404, 'Tema não encontrado. Atualize a lista e tente novamente.'],
}

async function lerJson(req) {
  if (
    !req.headers['content-type']
      ?.split(';')[0]
      .trim()
      .match(/^application\/json$/i)
  )
    return null
  if (Number(req.headers['content-length']) > limite) return null
  const partes = []
  let total = 0
  for await (const parte of req) {
    total += parte.length
    if (total > limite) return null
    partes.push(parte)
  }
  try {
    return JSON.parse(Buffer.concat(partes).toString('utf8'))
  } catch {
    return null
  }
}

export function criarApiDeTemasLocal({
  catalogo,
  json,
  autorizado,
  conferirSenha,
  cookieDeSessao,
  formulario,
}) {
  return async (req, res, pathname) => {
    if (pathname === ROTA_ADMIN_TEMAS + '/entrar' && req.method === 'POST') {
      if (!conferirSenha((await formulario(req))?.get('senha')))
        return json(res, { erro: 'Senha do painel local incorreta.' }, 403)
      return json(res, { temas: catalogo.listar() }, 200, cookieDeSessao())
    }
    if (!autorizado(req)) return json(res, { erro: 'Confirme o acesso ao painel local.' }, 401)
    if (pathname === ROTA_ADMIN_TEMAS && req.method === 'GET')
      return json(res, { temas: catalogo.listar() })
    if (req.method !== 'POST') return json(res, { erro: 'Operação indisponível.' }, 405)
    const criando = pathname === ROTA_ADMIN_TEMAS
    const slug = pathname.slice(ROTA_ADMIN_TEMAS.length + 1)
    if (!criando && (slug.length > 85 || !SLUG_DE_TEMA.test(slug)))
      return json(res, { erro: 'Tema não encontrado.' }, 404)
    const dados = await lerJson(req)
    const alterandoAtivo =
      dados &&
      typeof dados === 'object' &&
      !Array.isArray(dados) &&
      Object.keys(dados).length === 1 &&
      'ativo' in dados
    const resultado = criando
      ? catalogo.criar(dados)
      : alterandoAtivo
        ? catalogo.definirAtivo(slug, dados.ativo)
        : catalogo.editar(slug, dados)
    if (resultado.erro) {
      const [status, mensagem] = erros[resultado.erro] ?? [500, 'Não foi possível salvar o tema.']
      return json(res, { erro: mensagem }, status)
    }
    return json(res, { tema: resultado.tema }, criando ? 201 : 200)
  }
}
