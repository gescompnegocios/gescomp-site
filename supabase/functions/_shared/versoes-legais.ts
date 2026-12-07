/**
 * Fonte única das versões vigentes dos textos legais (T-050, T-057).
 * - `versao` e `sha256` são gravados em `public.consentimentos` quando alguém aceita o texto.
 * - `versao` e `atualizadoEm` também são o que a página mostra ("Versão X · atualizada em dd/mm/aaaa"):
 *   `ensina/src/config/textos*.ts` importa este arquivo, então o que se vê é o que fica gravado.
 * O texto vive em `ensina/src/config/textos*.ts`; `sha256` é o SHA-256 (hex) de `JSON.stringify(DOCUMENTO)`.
 * `versoes-legais.test.ts` recalcula o hash e FALHA se o texto mudar sem esta tabela mudar:
 * ao alterar um texto, troque `versao`, `atualizadoEm` e `sha256` aqui (o teste mostra o hash novo).
 *
 * `cookies` existe só para a página /cookies e para a versão da escolha guardada no navegador
 * (`ensina/src/lib/consentimento-cookies.ts`); a escolha de cookies NÃO é enviada ao servidor.
 *
 * Este arquivo não importa nada: o navegador e a Edge Function usam a mesma cópia.
 */
export type TipoVersionado = 'privacidade' | 'regras' | 'cookies' | 'maior_de_idade'

export const VERSOES_LEGAIS: Record<
  TipoVersionado,
  { versao: string; sha256: string; atualizadoEm: string }
> = {
  privacidade: {
    versao: '0.4-minuta',
    atualizadoEm: '07/12/2026',
    sha256: '96af3ff844579fea7488d3b8ffd0cc530b291ce52fe38a0d9060df5d6bc20f4a',
  },
  regras: {
    versao: '0.4-minuta',
    atualizadoEm: '07/12/2026',
    sha256: '9161958e049ec182b589aaf7f60eb220b9af69f153041264d3b9d29540e0a694',
  },
  cookies: {
    versao: '0.4-minuta',
    atualizadoEm: '07/12/2026',
    sha256: '5566c262e6e6ea47cea8af7b8409522f118b0cb7bf0078bf0a7c876a9fd1a75f',
  },
  maior_de_idade: {
    versao: 'v1-2026-12-07',
    atualizadoEm: '07/12/2026',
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
