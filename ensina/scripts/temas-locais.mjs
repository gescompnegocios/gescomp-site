import {
  chaveDoTema,
  lerCadastroDeTema,
  slugDoTitulo,
  temasIniciaisDoCatalogo,
} from '../src/config/catalogo-de-temas.ts'

const linha = (dados) => (dados ? { ...dados, ativo: dados.ativo === 1 } : null)
const colunas = 'slug,titulo,descricao,tipo,ordem,ativo'

/** Catálogo exclusivo de agendamento na prévia. Não altera as opções do quiz de venda. */
export function criarCatalogoDeTemasLocal(db) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS temas_agendamento_teste (
      slug TEXT PRIMARY KEY,
      titulo TEXT NOT NULL,
      titulo_chave TEXT NOT NULL UNIQUE,
      descricao TEXT NOT NULL,
      tipo TEXT NOT NULL CHECK (tipo IN ('modulo','complementar')),
      ordem INTEGER NOT NULL CHECK (ordem > 0),
      ativo INTEGER NOT NULL DEFAULT 1 CHECK (ativo IN (0,1))
    );
  `)
  const ler = db.prepare('SELECT ' + colunas + ' FROM temas_agendamento_teste WHERE slug=?')
  const lerTitulo = db.prepare('SELECT slug FROM temas_agendamento_teste WHERE titulo_chave=?')
  const inserir = db.prepare(`
    INSERT INTO temas_agendamento_teste (slug,titulo,titulo_chave,descricao,tipo,ordem,ativo)
    VALUES (?,?,?,?,?,?,1)
  `)
  const padrao = db.prepare(`
    INSERT OR IGNORE INTO temas_agendamento_teste (slug,titulo,titulo_chave,descricao,tipo,ordem,ativo)
    VALUES (?,?,?,?,?,?,1)
  `)
  const salvar = db.prepare(`
    UPDATE temas_agendamento_teste SET titulo=?,titulo_chave=?,descricao=?,tipo=? WHERE slug=?
  `)
  const definir = db.prepare('UPDATE temas_agendamento_teste SET ativo=? WHERE slug=?')
  const max = db.prepare('SELECT coalesce(max(ordem),0) AS total FROM temas_agendamento_teste')
  const listarTudo = db.prepare(
    'SELECT ' + colunas + ' FROM temas_agendamento_teste ORDER BY ordem,slug',
  )
  const listarAtivos = db.prepare(
    'SELECT ' + colunas + ' FROM temas_agendamento_teste WHERE ativo=1 ORDER BY ordem,slug',
  )

  function gravar(acao) {
    db.exec('BEGIN IMMEDIATE')
    try {
      const retorno = acao()
      db.exec('COMMIT')
      return retorno
    } catch (erro) {
      db.exec('ROLLBACK')
      throw erro
    }
  }

  gravar(() => {
    for (const tema of temasIniciaisDoCatalogo())
      padrao.run(
        tema.slug,
        tema.titulo,
        chaveDoTema(tema.titulo),
        tema.descricao,
        tema.tipo,
        tema.ordem,
      )
  })

  return {
    listar: () => listarTudo.all().map(linha),
    ativos: () => listarAtivos.all().map(linha),
    ativo(slug) {
      if (typeof slug !== 'string') return null
      const tema = linha(ler.get(slug))
      return tema?.ativo ? tema : null
    },
    criar(dados) {
      const cadastro = lerCadastroDeTema(dados)
      if (!cadastro) return { erro: 'invalido' }
      return gravar(() => {
        const { titulo, descricao, tipo } = cadastro,
          chave = chaveDoTema(titulo)
        if (lerTitulo.get(chave)) return { erro: 'duplicado' }
        const base = slugDoTitulo(titulo)
        let slug = base
        // "entrar" é o caminho reservado para autenticar no catálogo.
        for (let posicao = 2; slug === 'entrar' || ler.get(slug); posicao++)
          slug = base + '-' + posicao
        inserir.run(slug, titulo, chave, descricao, tipo, max.get().total + 10)
        return { tema: linha(ler.get(slug)) }
      })
    },
    editar(slug, dados) {
      const cadastro = lerCadastroDeTema(dados)
      if (!cadastro) return { erro: 'invalido' }
      return gravar(() => {
        if (!ler.get(slug)) return { erro: 'nao_encontrado' }
        const { titulo, descricao, tipo } = cadastro,
          chave = chaveDoTema(titulo)
        const existente = lerTitulo.get(chave)
        if (existente && existente.slug !== slug) return { erro: 'duplicado' }
        salvar.run(titulo, chave, descricao, tipo, slug)
        return { tema: linha(ler.get(slug)) }
      })
    },
    definirAtivo(slug, ativo) {
      if (typeof ativo !== 'boolean') return { erro: 'invalido' }
      return gravar(() =>
        definir.run(ativo ? 1 : 0, slug).changes
          ? { tema: linha(ler.get(slug)) }
          : { erro: 'nao_encontrado' },
      )
    },
  }
}
