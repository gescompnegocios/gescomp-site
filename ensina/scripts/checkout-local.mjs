import { randomUUID } from 'node:crypto'
import { DatabaseSync } from 'node:sqlite'

const loja = 'gescomp-ensina-simulacao'
const utms = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term']
const estados = new Set(['pendente', 'confirmado', 'falhou'])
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

export function criarCheckoutLocal(arquivo = ':memory:', whatsappDeTeste = '') {
  if (whatsappDeTeste && !/^5500\d{9}$/.test(whatsappDeTeste)) {
    throw new Error('Use somente o destino fictício com DDD 00 na simulação.')
  }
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
  `)
  const buscar = db.prepare('SELECT * FROM pedidos WHERE id=?')
  const conferir = db.prepare('SELECT * FROM pagamentos_simulados WHERE id=?')
  const atualizar = db.prepare('UPDATE pedidos SET estado=? WHERE id=?')
  const conversao = db.prepare('INSERT OR IGNORE INTO conversoes(pedido) VALUES(?)')

  return {
    catalogo: () => db.prepare('SELECT encontros,nome,centavos FROM catalogo WHERE ativo=1 ORDER BY encontros').all(),
    iniciar(formulario) {
      const codigo = formulario.get('formato')
      const formato = /^[1-9]\d?$/.test(codigo ?? '') && db.prepare(
        'SELECT nome,centavos FROM catalogo WHERE ativo=1 AND centavos>0 AND encontros=?',
      ).get(Number(codigo))
      if (!formato) return null
      const id = randomUUID()
      db.prepare('INSERT INTO pedidos(id,nome,centavos,titular,origem) VALUES(?,?,?,?,?)')
        .run(id, formato.nome, formato.centavos, loja, JSON.stringify(capturaOrigem(formulario)))
      return buscar.get(id)
    },
    buscar: (id) => buscar.get(id),
    simular(id, estado) {
      const pedido = buscar.get(id)
      if (!pedido || !estados.has(estado)) return false
      db.prepare(`INSERT INTO pagamentos_simulados(id,titular,centavos,estado) VALUES(?,?,?,?)
        ON CONFLICT(id) DO UPDATE SET estado=excluded.estado
        WHERE pagamentos_simulados.estado<>'confirmado'`)
        .run(id, loja, pedido.centavos, estado)
      return true
    },
    confirmar(id) {
      db.exec('BEGIN IMMEDIATE')
      try {
        const pedido = buscar.get(id)
        const pagamento = conferir.get(id)
        if (pedido && pedido.estado !== 'confirmado' && pagamento &&
          pagamento.id === pedido.id && pagamento.titular === pedido.titular &&
          pagamento.centavos === pedido.centavos && estados.has(pagamento.estado)) {
          atualizar.run(pagamento.estado, id)
          if (pagamento.estado === 'confirmado') conversao.run(id)
        }
        db.exec('COMMIT')
        return buscar.get(id)
      } catch (erro) {
        db.exec('ROLLBACK')
        throw erro
      }
    },
    whatsapp(pedido) {
      if (!whatsappDeTeste || pedido.estado !== 'confirmado') return null
      const mensagem = 'Olá! Quero marcar minha mentoria. Referência ' + pedido.id.slice(0, 8)
      return `https://wa.me/${whatsappDeTeste}?text=${encodeURIComponent(mensagem)}`
    },
    fechar: () => db.close(),
  }
}
