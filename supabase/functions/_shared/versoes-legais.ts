/**
 * Fonte única das versões vigentes dos textos legais gravadas em `public.consentimentos` (T-050).
 * O texto vive em `ensina/src/config/textos.ts`; `sha256` é o SHA-256 (hex) de `JSON.stringify(DOCUMENTO)`.
 * `versoes-legais.test.ts` recalcula o hash e FALHA se o texto mudar sem esta tabela mudar:
 * ao alterar um texto, troque `versao` e `sha256` aqui (o teste mostra o hash novo).
 *
 * Só existem as versões dos textos que o produto já tem. `cookies` (banner) é aceito pela tabela,
 * mas só entra aqui quando houver texto próprio.
 */
export type TipoVersionado = 'privacidade' | 'regras' | 'maior_de_idade'

export const VERSOES_LEGAIS: Record<TipoVersionado, { versao: string; sha256: string }> = {
  privacidade: {
    versao: 'minuta-2026-12-07',
    sha256: 'bbc0c45b2345032143edb6fc4185f050f3896c82523df41831597ec68f0bb572',
  },
  regras: {
    versao: 'minuta-2026-11-19',
    sha256: 'a688227370f2bf98b02bc01eba530077634a0c11132f6e9651a7f0a9b94eb55e',
  },
  maior_de_idade: {
    versao: 'v1-2026-12-07',
    sha256: '171f1b027a199f49bb54171e716642ddd8b3b4911fb841132913c875081e203f',
  },
}

export interface ConsentimentoAceito {
  tipo: TipoVersionado
  versao: string
  texto_sha256: string
}

/** Itens `aceito` (versão vigente) para os tipos dados. */
export function consentimentosAceitos(tipos: readonly TipoVersionado[]): ConsentimentoAceito[] {
  return tipos.map((tipo) => ({
    tipo,
    versao: VERSOES_LEGAIS[tipo].versao,
    texto_sha256: VERSOES_LEGAIS[tipo].sha256,
  }))
}
