export type Deps = {
  origem: string
  aluno: (jwt: string) => Promise<{ id: string; email: string } | null>
  podeTentar: (id: string) => Promise<boolean>
  confirmarSenha: (id: string, email: string, senha: string) => Promise<boolean>
  excluir: (id: string, email: string) => Promise<string>
}
async function ler(req: Request) {
  if (!req.body) return null
  const leitor = req.body.getReader()
  let total = 0
  const dec = new TextDecoder('utf-8', { fatal: true })
  let texto = ''
  try {
    while (true) {
      const { done, value } = await leitor.read()
      if (done) break
      total += value.byteLength
      if (total > 2048) {
        void leitor.cancel().catch(() => {})
        return null
      }
      texto += dec.decode(value, { stream: true })
    }
    return JSON.parse(texto + dec.decode())
  } catch {
    return null
  }
}

export async function tratarExclusao(req: Request, deps: Deps): Promise<Response> {
  const h = new Headers({
    'Cache-Control': 'no-store', Vary: 'Origin',
    'X-Content-Type-Options': 'nosniff', 'Content-Type': 'application/json; charset=utf-8',
  })
  const json = (status: number, chave: string) => new Response(JSON.stringify({ estado: chave }), { status, headers: h })
  if (!deps.origem || req.headers.get('Origin') !== deps.origem) return json(403, 'origem')
  h.set('Access-Control-Allow-Origin', deps.origem)
  h.set('Access-Control-Allow-Methods', 'POST, OPTIONS')
  h.set('Access-Control-Allow-Headers', 'authorization, apikey, x-client-info, content-type')
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: h })
  if (req.method !== 'POST') return json(405, 'metodo')
  if (req.headers.get('content-type')?.split(';')[0]?.trim().toLowerCase() !== 'application/json')
    return json(415, 'formato')
  const jwt = /^Bearer ([^\s]+)$/i.exec(req.headers.get('authorization') ?? '')?.[1]
  if (!jwt) return json(401, 'sessao')
  try {
    const aluno = await deps.aluno(jwt)
    if (!aluno) return json(403, 'acesso')
    const corpo = await ler(req)
    if (!corpo || corpo.confirmar !== true ||
      typeof corpo.senha !== 'string' || corpo.senha.length < 1 || corpo.senha.length > 256 ||
      Object.keys(corpo).length !== 2) return json(400, 'confirmacao')
    if (!await deps.podeTentar(aluno.id)) return json(429, 'limite')
    if (!await deps.confirmarSenha(aluno.id, aluno.email, corpo.senha)) return json(403, 'senha')
    const estado = await deps.excluir(aluno.id, aluno.email)
    if (estado === 'excluida' || estado === 'em_analise') return json(200, estado)
    return json(409, estado === 'creditos' ? 'creditos' : 'acesso')
  } catch {
    return json(503, 'indisponivel')
  }
}
