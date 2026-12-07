/**
 * Formato dos textos legais mostrados em /regras, /privacidade e /cookies.
 *
 * Dentro de qualquer texto: `**negrito**`, `` `código` `` e `[texto do link](destino)`. O destino pode ser
 * um caminho do app (`/privacidade`), `mailto:...` ou `https://...`.
 */

export type TabelaDeTexto = {
  /** Nomes das colunas. A primeira é o título de cada cartão; as outras viram "rótulo: valor". */
  colunas: readonly string[]
  linhas: readonly (readonly string[])[]
}

export type SubsecaoDeTexto = {
  /** Âncora da subseção (sem espaços). */
  id: string
  titulo: string
  paragrafos?: readonly string[]
  itens?: readonly string[]
  /** Parágrafos mostrados depois da lista de `itens`. */
  depois?: readonly string[]
}

export type SecaoDeTexto = SubsecaoDeTexto & {
  /** Tabela mostrada em cartões (boa de ler no celular), depois dos `itens`. */
  tabela?: TabelaDeTexto
  subsecoes?: readonly SubsecaoDeTexto[]
  /** Se preenchido, a seção mostra "A definir com a GESCOMP" com esta explicação. */
  aDefinir?: string
}

export type DocumentoLegal = {
  titulo: string
  /** Descrição para buscadores (meta description). */
  descricao: string
  /**
   * Versão mostrada na página. É a MESMA gravada com o aceite: vem de `VERSOES_LEGAIS`
   * (`supabase/functions/_shared/versoes-legais.ts`), nunca digitada à mão aqui.
   */
  versao: string
  /** Data da versão, no formato dd/mm/aaaa (também vem de `VERSOES_LEGAIS`). */
  atualizadoEm: string
  situacao: 'minuta' | 'final'
  /** Aviso de minuta mostrado no topo enquanto `situacao` for 'minuta'. */
  avisoDeMinuta: string
  introducao: readonly string[]
  secoes: readonly SecaoDeTexto[]
  /** Referências (normas citadas), no fim da página. */
  referencias?: readonly string[]
}
