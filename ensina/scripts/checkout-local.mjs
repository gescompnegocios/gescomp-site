import { MOMENTOS_MENTORIA, TEMAS_ABERTOS_MENTORIA } from '../src/config/mentoria-quiz.ts'
import { gerarToken } from '../../supabase/functions/_shared/token-convite.ts'
import { MODULOS } from '../src/config/modulos.ts'
import { criarAcessoLocal } from './acesso-aditivo-local.mjs'
import { criarCatalogoDeTemasLocal } from './temas-locais.mjs'
import { createHash, randomUUID } from 'node:crypto'
import { DatabaseSync } from 'node:sqlite'

const temas = new Set([...MODULOS.map(tema => tema.titulo), ...TEMAS_ABERTOS_MENTORIA])
const loja = 'gescomp-ensina-simulacao'
const utms = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term']
const estados = new Set(['pendente', 'confirmado', 'falhou'])
const hash = (value) => createHash('sha256').update(value).digest('hex')
const expiraEm = 48 * 60 * 60 * 1000
export const emailFicticio = (value) => typeof value === 'string' &&
  /^[a-z0-9._+-]{1,64}@[a-z0-9.-]+\.test$/i.test(value) && value.length <= 160
const textoSeguro = (value) => typeof value === 'string' &&
  /^[\p{L}\p{N} ._~+:-]{1,120}$/u.test(value) &&
  !/\d(?:[ .-]*\d){7}/.test(value)

export function capturaOrigem(formulario) {
  const origem = {}
  for (const chave of utms) {
    const value = formulario.get(chave)?.trim()
    if (textoSeguro(value)) origem[chave] = value
  }
  return origem
}

export function criarCheckoutLocal(arquivo = ':memory:') {
  const db = new DatabaseSync(arquivo)
  db.exec(`
    PRAGMA foreign_keys=ON;
    CREATE TABLE IF NOT EXISTS catalogo (
      encontros INTEGER PRIMARY KEY, nome TEXT NOT NULL, centavos INTEGER NOT NULL, ativo INTEGER NOT NULL
    );
    INSERT OR IGNORE INTO catalogo VALUES
      (1,'Mentoria individual',15000,1),
      (2,'Treinamento específico',27000,1),
      (4,'Pacote de mentoria',50000,1);
    CREATE TABLE IF NOT EXISTS pedidos (
      id TEXT PRIMARY KEY, nome TEXT NOT NULL, centavos INTEGER NOT NULL,
      titular TEXT NOT NULL, origem TEXT NOT NULL, estado TEXT NOT NULL DEFAULT 'pendente'
    );
    CREATE TABLE IF NOT EXISTS pagamentos_simulados (
      id TEXT PRIMARY KEY REFERENCES pedidos(id), titular TEXT NOT NULL, centavos INTEGER NOT NULL,
      estado TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS conversoes (
      pedido TEXT PRIMARY KEY REFERENCES pedidos(id), ocorrido_em TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );
    CREATE TABLE IF NOT EXISTS compradores_teste (
      pedido TEXT PRIMARY KEY REFERENCES pedidos(id), email TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS recibos_teste (
      pedido TEXT PRIMARY KEY REFERENCES pedidos(id), hash TEXT UNIQUE NOT NULL, expira INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS emails_teste (
      pedido TEXT PRIMARY KEY REFERENCES pedidos(id), destinatario TEXT NOT NULL, formato TEXT NOT NULL,
      centavos INTEGER NOT NULL, caminho TEXT NOT NULL
    );
    CREATE VIEW IF NOT EXISTS emails_de_acesso_teste AS
      SELECT *, '/compra/entrar' AS login FROM emails_teste;
    CREATE TABLE IF NOT EXISTS quiz_compra_teste (
      pedido TEXT PRIMARY KEY REFERENCES pedidos(id), nome TEXT NOT NULL, whatsapp TEXT NOT NULL, momento TEXT NOT NULL, tema TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS horarios_confirmados (
      pedido TEXT PRIMARY KEY REFERENCES conversoes(pedido), horario TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS midia_teste (id INTEGER PRIMARY KEY CHECK(id=1), tipo TEXT NOT NULL, bytes BLOB NOT NULL);
    CREATE TABLE IF NOT EXISTS midia_teste_info (
      id INTEGER PRIMARY KEY CHECK(id=1) REFERENCES midia_teste(id) ON DELETE CASCADE,
      nome TEXT NOT NULL, revisao TEXT NOT NULL
    );
  `)
  const temasDoAgendamento = criarCatalogoDeTemasLocal(db)
  const buscar = db.prepare('SELECT * FROM pedidos WHERE id=?')
  const conferir = db.prepare('SELECT * FROM pagamentos_simulados WHERE id=?')
  const atualizar = db.prepare('UPDATE pedidos SET estado=? WHERE id=?')
  const conversao = db.prepare('INSERT OR IGNORE INTO conversoes(pedido) VALUES(?)')
  function criarRecibo(pedido) {
    const comprador = db.prepare('SELECT email FROM compradores_teste WHERE pedido=?').get(pedido.id)
    if (!comprador) return
    const token = gerarToken()
    db.prepare('INSERT INTO recibos_teste VALUES(?,?,?)').run(pedido.id, hash(token), Date.now() + expiraEm)
    db.prepare('INSERT INTO emails_teste VALUES(?,?,?,?,?)')
      .run(pedido.id, comprador.email, pedido.nome, pedido.centavos, '/compra/recibo/' + token)
  }
  const precificar = (codigo) => /^[1-9]\d?$/.test(codigo ?? '') && db.prepare(
    'SELECT nome,centavos FROM catalogo WHERE ativo=1 AND centavos>0 AND encontros=?',
  ).get(Number(codigo))

  return {
    catalogo: () => db.prepare('SELECT encontros,nome,centavos FROM catalogo WHERE ativo=1 ORDER BY encontros').all(),
    acesso: criarAcessoLocal(db),
    temas: temasDoAgendamento,
    precificar,
    iniciar(formulario) {
      const codigo = formulario.get('formato')
      const formato = precificar(codigo)
      const email = formulario.get('email')?.trim().toLowerCase()
      const nome = formulario.get('nome')?.trim()
      const momento = formulario.get('momento')
      const tema = formulario.get('tema')
      const whatsapp = formulario.get('whatsapp')
      if (!formato || !emailFicticio(email) || !textoSeguro(nome) || !temas.has(tema) ||
          !MOMENTOS_MENTORIA.includes(momento) ||
          whatsapp !== '11900000000') return null
      const id = randomUUID()
      db.exec('BEGIN IMMEDIATE')
      try {
        db.prepare('INSERT INTO pedidos(id,nome,centavos,titular,origem) VALUES(?,?,?,?,?)')
          .run(id, formato.nome, formato.centavos, loja, JSON.stringify(capturaOrigem(formulario)))
        db.prepare('INSERT INTO compradores_teste VALUES(?,?)').run(id, email)
        db.prepare('INSERT INTO quiz_compra_teste VALUES(?,?,?,?,?)').run(id,nome,whatsapp,momento,tema)
        db.exec('COMMIT')
      } catch (erro) {
        db.exec('ROLLBACK')
        throw erro
      }
      return buscar.get(id)
    },
    buscar: (id) => buscar.get(id),
    conviteDeTeste: (id) => db.prepare('SELECT caminho FROM emails_teste WHERE pedido=?').get(id)?.caminho,
    simular(id, estado) {
      const pedido = buscar.get(id)
      if (!pedido || !estados.has(estado)) return false
      db.prepare(`INSERT INTO pagamentos_simulados(id,titular,centavos,estado) VALUES(?,?,?,?)
        ON CONFLICT(id) DO UPDATE SET estado=excluded.estado
        WHERE pagamentos_simulados.estado<>'confirmado'`)
        .run(id, loja, pedido.centavos, estado)
      return true
    },
    confirmar(id,{reciboLocal = true} = {}) {
      db.exec('BEGIN IMMEDIATE')
      try {
        const pedido = buscar.get(id)
        const pagamento = conferir.get(id)
        if (pedido && pedido.estado !== 'confirmado' && pagamento &&
          pagamento.id === pedido.id && pagamento.titular === pedido.titular &&
          pagamento.centavos === pedido.centavos && estados.has(pagamento.estado)) {
          atualizar.run(pagamento.estado, id)
          if (pagamento.estado === 'confirmado') {
            conversao.run(id)
            if (reciboLocal) criarRecibo(pedido)
          }
        }
        db.exec('COMMIT')
        return buscar.get(id)
      } catch (erro) {
        db.exec('ROLLBACK')
        throw erro
      }
    },
    sincronizarCatalogo(formatos) {
      if (!Array.isArray(formatos) || !formatos.length || formatos.some(f =>
        ![1,2,4].includes(f?.encontros) || typeof f.nome !== 'string' || !f.nome ||
        !Number.isSafeInteger(Math.round(Number(f.valor)*100)) || Number(f.valor)<=0) ||
        new Set(formatos.map(f=>f.encontros)).size !== formatos.length) {
        throw new Error('Catálogo HML inválido.')
      }
      db.exec('BEGIN IMMEDIATE')
      try {
        db.exec('UPDATE catalogo SET ativo=0')
        const gravar = db.prepare('INSERT INTO catalogo(encontros,nome,centavos,ativo) VALUES(?,?,?,1) ON CONFLICT(encontros) DO UPDATE SET nome=excluded.nome,centavos=excluded.centavos,ativo=1')
        for (const f of formatos) gravar.run(f.encontros,f.nome,Math.round(Number(f.valor)*100))
        db.exec('COMMIT')
      } catch (erro) {
        db.exec('ROLLBACK')
        throw erro
      }
    },
    editarPreco(codigo, centavos) {
      return /^[1-9]\d?$/.test(codigo ?? '') && /^\d{1,8}$/.test(centavos ?? '') && Number(centavos)>0 &&
        Boolean(db.prepare('UPDATE catalogo SET centavos=? WHERE encontros=?').run(Number(centavos),Number(codigo)).changes)
    },
    registrarHorario(id, horario) {
      if (buscar.get(id)?.estado !== 'confirmado' || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(horario ?? '') ||
          !Number.isFinite(Date.parse(horario))) return false
      db.prepare('INSERT OR IGNORE INTO horarios_confirmados VALUES(?,?)').run(id,horario)
      return true
    },
    video: () => db.prepare('SELECT 1 FROM midia_teste WHERE id=1').get() ? '/compra/midia' : null,
    infoDaMidia: () => db.prepare(
      'SELECT m.tipo, length(m.bytes) AS tamanho, i.nome, i.revisao ' +
      'FROM midia_teste m LEFT JOIN midia_teste_info i USING(id) WHERE m.id=1',
    ).get() ?? null,
    salvarMidia(tipo, bytes, nome = tipo === 'video/webm' ? 'vsl.webm' : 'vsl.mp4') {
      // Atualiza mídia e descrição juntas. Se a segunda gravação falhar, o vídeo anterior continua.
      db.exec('BEGIN IMMEDIATE')
      try {
        db.prepare('INSERT INTO midia_teste VALUES(1,?,?) ON CONFLICT(id) DO UPDATE SET tipo=excluded.tipo,bytes=excluded.bytes')
          .run(tipo, bytes)
        db.prepare('INSERT INTO midia_teste_info VALUES(1,?,?) ON CONFLICT(id) DO UPDATE SET nome=excluded.nome,revisao=excluded.revisao')
          .run(nome, randomUUID())
        db.exec('COMMIT')
      } catch (erro) {
        db.exec('ROLLBACK')
        throw erro
      }
    },
    midia: () => db.prepare('SELECT tipo,bytes FROM midia_teste WHERE id=1').get(),
    relatorio(gasto = null) {
      const vendas = db.prepare('SELECT id,origem FROM pedidos JOIN conversoes ON conversoes.pedido=pedidos.id').all()
      const atribuidas = vendas.filter(({ origem }) => Object.keys(JSON.parse(origem)).length).length
      const horarios = db.prepare('SELECT count(*) AS n FROM horarios_confirmados').get().n
      return {pagos:vendas.length, atribuidos:atribuidas, horarios,
        custoPorVendaAtribuida: atribuidas && gasto !== null ? gasto / atribuidas : null,
        percentualComHorario: vendas.length ? 100 * horarios / vendas.length : null}
    },
    fechar: () => db.close(),
  }
}
