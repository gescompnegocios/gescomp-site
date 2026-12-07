import { formatoDeTokenValido } from '../../supabase/functions/_shared/token-convite.ts'
import { createHash, randomBytes, randomUUID, scryptSync, timingSafeEqual } from 'node:crypto'
import { processarCadastro } from '../../supabase/functions/cadastro-concluir/processar.ts'
import { validarDados } from '../../supabase/functions/cadastro-concluir/validacao.ts'

const digest = token => createHash('sha256').update(token).digest('hex')
const expiraSessao = 60 * 60 * 1000

export function criarAcessoLocal(db) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS alunos_teste (id TEXT PRIMARY KEY, email TEXT UNIQUE, senha TEXT, sal TEXT);
    CREATE TABLE IF NOT EXISTS convites_usados_teste (pedido TEXT PRIMARY KEY, aluno TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS sessoes_aluno_teste (hash TEXT PRIMARY KEY, aluno TEXT NOT NULL, expira INTEGER NOT NULL);
  `)
  const convite = db.prepare(`SELECT recibos_teste.pedido, email, expira, aluno
    FROM recibos_teste JOIN compradores_teste USING(pedido) JOIN pedidos ON pedidos.id=pedido
    LEFT JOIN convites_usados_teste USING(pedido)
    WHERE hash=? AND pedidos.estado='confirmado'`)
  const usuario = db.prepare('SELECT * FROM alunos_teste WHERE email=?')
  const gravar = db.prepare('INSERT OR IGNORE INTO convites_usados_teste VALUES(?,?)')
  function verificar(token) {
    if (!formatoDeTokenValido(token)) return null
    const r = convite.get(digest(token))
    return r && r.expira > Date.now() && !r.aluno ? r : null
  }
  function autenticar(email, senha) {
    const r = usuario.get(email)
    if (!r || typeof senha !== 'string' || Buffer.byteLength(senha) > 72) return null
    const confere = timingSafeEqual(Buffer.from(r.senha, 'hex'), scryptSync(senha,r.sal,64))
    return confere ? r.id : null
  }
  function sessao(aluno) {
    const token = randomBytes(32).toString('hex')
    db.prepare('INSERT INTO sessoes_aluno_teste VALUES(?,?,?)').run(digest(token),aluno,Date.now()+expiraSessao)
    return token
  }
  return {
    verificar,
    async concluir(token, form) {
      const r = verificar(token)
      if (!r) return null
      const dados = validarDados({
        token, nome:form.get('nome'), email:r.email, senha:form.get('senha'),
        whatsapp:'11900000000', aceite_regras:form.get('regras')==='on',
        aceite_privacidade:form.get('privacidade')==='on',
        declaracao_maioridade:form.get('maioridade')==='on',
      })
      if (!dados.ok) return null
      const resultado = await processarCadastro(dados.dados, {
        validar: async () => verificar(token) ? 'valido' : 'usado',
        criarUsuario: async ({email,senha}) => {
          const id = randomUUID()
          const sal = randomBytes(16).toString('hex')
          const valor = scryptSync(senha,sal,64).toString('hex')
          const inserido = db.prepare('INSERT OR IGNORE INTO alunos_teste VALUES(?,?,?,?)').run(id,email,valor,sal)
          return inserido.changes ? {estado:'criado',id} : {estado:'email_existente'}
        },
        gravar: async id => gravar.run(r.pedido,id).changes ? 'concluido' : 'usado',
        consultar: async id => convite.get(digest(token))?.aluno === id ? 'concluido' : 'invalido',
        excluirUsuario: async id => { db.prepare('DELETE FROM alunos_teste WHERE id=?').run(id) },
        notificar: async () => false,
      })
      if (resultado.estado !== 'concluido') return null
      const aluno = autenticar(r.email,dados.dados.senha)
      return aluno ? {pedido:r.pedido, sessao:sessao(aluno)} : null
    },
    entrar(form, token) {
      const email = form.get('email')?.trim().toLowerCase()
      if (!email) return null
      const r = token ? verificar(token) : null
      if (token && r?.email !== email) return null
      const aluno = autenticar(email,form.get('senha'))
      if (!aluno) return null
      if (r && !gravar.run(r.pedido,aluno).changes) return null
      return {pedido:r?.pedido, sessao:sessao(aluno)}
    },
    temAcesso(token, pedido) {
      if (!token || !/^[a-f0-9]{64}$/.test(token)) return false
      return !!db.prepare(`SELECT 1 FROM sessoes_aluno_teste JOIN convites_usados_teste USING(aluno)
        WHERE hash=? AND expira>? AND pedido=?`).get(digest(token),Date.now(),pedido)
    },
    pedidos(token) {
      if (!token || !/^[a-f0-9]{64}$/.test(token)) return []
      return db.prepare(`SELECT pedido FROM sessoes_aluno_teste JOIN convites_usados_teste USING(aluno)
        WHERE hash=? AND expira>?`).all(digest(token),Date.now())
    },
  }
}
