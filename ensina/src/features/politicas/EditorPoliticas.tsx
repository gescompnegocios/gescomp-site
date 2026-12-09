import { useEffect, useState } from 'react'
import { PaginaLegal } from '@/components/PaginaLegal'
import { PRIVACIDADE, REGRAS, type DocumentoLegal, type SecaoDeTexto } from '@/config/textos'
import { PRIVACIDADE_INSTITUCIONAL } from '@/config/privacidade-institucional'
import { obterSupabase, supabaseConfigurado } from '@/lib/supabase'
import { documentoValido } from './validacao'
import type { SlugPolitica } from './DocumentoPublicado'

type Versao = { id: number; conteudo: DocumentoLegal; publicado_em: string; resumo: string }
const documentos = {
  privacidade: PRIVACIDADE,
  regras: REGRAS,
  'privacidade-institucional': PRIVACIDADE_INSTITUCIONAL,
}
const rotulos = {
  privacidade: 'Privacidade da mentoria',
  regras: 'Regras da mentoria',
  'privacidade-institucional': 'Privacidade do site institucional',
}
const caixa =
  'mt-1 block w-full rounded-lg border border-linha bg-chao p-3 text-texto focus-visible:outline-2 focus-visible:outline-petroleo'
const acao = 'rounded-lg border border-linha px-4 py-3 font-semibold disabled:opacity-50'
function Linhas({
  nome,
  valor,
  mudar,
}: {
  nome: string
  valor?: readonly string[]
  mudar: (linhas: string[]) => void
}) {
  return (
    <label className="block">
      {nome}
      <textarea
        className={caixa}
        rows={3}
        value={valor?.join('\n') ?? ''}
        onChange={(e) => mudar(e.target.value.split('\n'))}
      />
    </label>
  )
}

export function EditorPoliticas() {
  const [slug, setSlug] = useState<SlugPolitica>('privacidade')
  const [doc, setDoc] = useState<DocumentoLegal>(documentos.privacidade)
  const [base, setBase] = useState(doc)
  const [revisao, setRevisao] = useState(0)
  const [historico, setHistorico] = useState<Versao[]>([])
  const [aviso, setAviso] = useState('')
  const [gravando, setGravando] = useState(false)
  const [pronto, setPronto] = useState(false)
  const [previa, setPrevia] = useState(false)
  const [resumo, setResumo] = useState('')
  const [geracao, setGeracao] = useState(0)
  const modificado = JSON.stringify(doc) !== JSON.stringify(base)
  useEffect(() => {
    let ativo = true
    async function carregar() {
      if (!supabaseConfigurado) throw Error()
      const { data, error } = await obterSupabase().rpc('politica_admin', { p_slug: slug })
      if (!ativo) return
      if (error || !data || !Array.isArray(data.historico)) throw Error()
      const r = data.rascunho
      if (r && !documentoValido(r.conteudo)) throw Error()
      const salvo = r?.conteudo ?? documentos[slug]
      setDoc(salvo)
      setBase(salvo)
      setRevisao(r?.revisao ?? 0)
      setHistorico(data.historico.filter((v: Versao) => documentoValido(v.conteudo)))
      setPronto(true)
    }
    void carregar().catch(() => {
      if (ativo)
        setAviso(
          'Não foi possível abrir o editor. Confira a conexão e o acesso de administradora e tente carregar novamente.',
        )
    })
    return () => {
      ativo = false
    }
  }, [slug, geracao])
  function recarregar(destino: SlugPolitica) {
    if (modificado && !window.confirm('Descartar as alterações que ainda não foram salvas?')) return
    setPronto(false)
    setPrevia(false)
    setResumo('')
    setAviso('')
    setSlug(destino)
    setGeracao((v) => v + 1)
  }
  async function salvar() {
    if (!documentoValido(doc)) {
      setAviso(
        'Confira o título, a descrição, a introdução e o conteúdo de cada seção. Para finalizar, resolva todos os pontos a definir.',
      )
      return
    }
    setGravando(true)
    try {
      const { data, error } = await obterSupabase().rpc('politica_salvar', {
        p_slug: slug,
        p_conteudo: doc,
        p_revisao: revisao,
      })
      if (error) throw error
      setRevisao(data)
      setBase(doc)
      setAviso('Rascunho salvo. Os visitantes continuam vendo a versão anterior.')
    } catch {
      setAviso(
        'Não foi possível salvar. Se outra sessão alterou o documento, copie suas mudanças e recarregue.',
      )
    } finally {
      setGravando(false)
    }
  }
  async function publicar() {
    if (!window.confirm('Publicar a versão salva para os visitantes deste site?')) return
    setGravando(true)
    try {
      const { error } = await obterSupabase().rpc('politica_publicar', {
        p_slug: slug,
        p_revisao: revisao,
        p_resumo: resumo.trim(),
      })
      if (error) throw error
      setPronto(false)
      setResumo('')
      setGeracao((v) => v + 1)
      setAviso('Versão publicada.')
    } catch {
      setAviso(
        'A publicação não foi confirmada. Recarregue para consultar o histórico antes de tentar de novo.',
      )
    } finally {
      setGravando(false)
    }
  }
  function secao(i: number, campos: Partial<SecaoDeTexto>) {
    setDoc({ ...doc, secoes: doc.secoes.map((s, n) => (n === i ? { ...s, ...campos } : s)) })
  }
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <header>
        <h1 className="text-h1">Políticas e regras</h1>
        <p className="mt-2 text-texto-2">
          Salve o texto, confira a prévia e publique quando a revisão jurídica estiver aprovada.
        </p>
      </header>
      <label className="block">
        Documento
        <select
          className={caixa}
          disabled={gravando}
          aria-label="Documento"
          value={slug}
          onChange={(e) => recarregar(e.target.value as SlugPolitica)}
        >
          {Object.entries(rotulos).map(([k, v]) => (
            <option key={k} value={k}>
              {v}
            </option>
          ))}
        </select>
      </label>
      <p role="status" aria-live="polite">
        {aviso || (!pronto ? 'Carregando documento…' : '')}
      </p>
      <button
        type="button"
        disabled={gravando}
        className="underline"
        onClick={() => recarregar(slug)}
      >
        Recarregar documento
      </button>
      {pronto && (
        <>
          <fieldset disabled={gravando} className="space-y-5">
            <label className="block">
              Título
              <input
                className={caixa}
                value={doc.titulo}
                onChange={(e) => setDoc({ ...doc, titulo: e.target.value })}
              />
            </label>
            <label className="block">
              Descrição curta
              <input
                className={caixa}
                value={doc.descricao}
                onChange={(e) => setDoc({ ...doc, descricao: e.target.value })}
              />
            </label>
            <label className="block">
              Situação do texto
              <select
                className={caixa}
                value={doc.situacao}
                onChange={(e) =>
                  setDoc({ ...doc, situacao: e.target.value as DocumentoLegal['situacao'] })
                }
              >
                <option value="minuta">Minuta em revisão</option>
                <option value="final">Texto final aprovado</option>
              </select>
            </label>
            {doc.situacao === 'minuta' && (
              <label className="block">
                Aviso da minuta
                <input
                  className={caixa}
                  value={doc.avisoDeMinuta}
                  onChange={(e) => setDoc({ ...doc, avisoDeMinuta: e.target.value })}
                />
              </label>
            )}
            <Linhas
              nome="Introdução (um parágrafo por linha)"
              valor={doc.introducao}
              mudar={(introducao) => setDoc({ ...doc, introducao })}
            />
            {doc.secoes.map((s, i) => (
              <details key={s.id} className="rounded-lg border border-linha p-4">
                <summary className="cursor-pointer font-semibold">
                  {s.titulo || 'Nova seção'}
                </summary>
                <div className="mt-4 space-y-3">
                  <label className="block">
                    Título da seção
                    <input
                      className={caixa}
                      value={s.titulo}
                      onChange={(e) => secao(i, { titulo: e.target.value })}
                    />
                  </label>
                  {(['paragrafos', 'itens', 'depois'] as const).map((k) => (
                    <Linhas
                      key={k}
                      nome={
                        {
                          paragrafos: 'Parágrafos',
                          itens: 'Itens de lista',
                          depois: 'Parágrafos após a lista',
                        }[k]
                      }
                      valor={s[k]}
                      mudar={(linhas) => secao(i, { [k]: linhas })}
                    />
                  ))}
                  <label className="block">
                    Ponto a definir (opcional)
                    <input
                      className={caixa}
                      value={s.aDefinir ?? ''}
                      onChange={(e) => secao(i, { aDefinir: e.target.value })}
                    />
                  </label>
                  <button
                    type="button"
                    className="underline"
                    onClick={() => {
                      if (window.confirm('Retirar esta seção do rascunho?'))
                        setDoc({ ...doc, secoes: doc.secoes.filter((_, n) => n !== i) })
                    }}
                  >
                    Retirar seção
                  </button>
                </div>
              </details>
            ))}
            <button
              type="button"
              className={acao}
              onClick={() =>
                setDoc({
                  ...doc,
                  secoes: [
                    ...doc.secoes,
                    { id: 'secao-' + crypto.randomUUID(), titulo: 'Nova seção', paragrafos: [] },
                  ],
                })
              }
            >
              Adicionar seção
            </button>
            <div className="flex flex-wrap gap-3">
              <button className={acao} onClick={salvar}>
                Salvar rascunho
              </button>
              <button className={acao} aria-expanded={previa} onClick={() => setPrevia(!previa)}>
                {previa ? 'Fechar prévia' : 'Ver prévia'}
              </button>
            </div>
            {previa && (
              <section className="rounded-lg border border-linha p-4">
                <h2 className="text-h3">Prévia do rascunho</h2>
                <PaginaLegal documento={doc} />
              </section>
            )}
            <label className="block">
              O que mudou nesta versão?
              <input
                maxLength={300}
                className={caixa}
                value={resumo}
                onChange={(e) => setResumo(e.target.value)}
              />
            </label>
            <button
              className={acao + ' bg-petroleo-escuro text-white'}
              disabled={!resumo.trim() || modificado || revisao === 0}
              onClick={publicar}
            >
              Publicar versão salva
            </button>
          </fieldset>
          <section>
            <h2 className="text-h3">Histórico de publicações</h2>
            {historico.length === 0 ? (
              <p>Nenhuma versão publicada pelo painel.</p>
            ) : (
              <ul className="divide-y divide-linha">
                {historico.map((v) => (
                  <li className="py-3" key={v.id}>
                    <strong>Versão {v.id}</strong> ·{' '}
                    {new Date(v.publicado_em).toLocaleString('pt-BR')}
                    <p>{v.resumo}</p>
                    <button
                      type="button"
                      disabled={gravando}
                      className="underline"
                      onClick={() => {
                        if (
                          !modificado ||
                          window.confirm('Substituir o texto em edição pela versão escolhida?')
                        ) {
                          setDoc(v.conteudo)
                          setAviso(
                            'Versão carregada para edição. Salve o rascunho antes de publicar.',
                          )
                        }
                      }}
                    >
                      Restaurar como rascunho
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </>
      )}
    </div>
  )
}
