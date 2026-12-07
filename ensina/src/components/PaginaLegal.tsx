import { PRIVACIDADE, type DocumentoLegal } from '@/config/textos'
import type { SubsecaoDeTexto, TabelaDeTexto } from '@/config/textos-tipos'
import { rotuloDaVersao } from '@/config/versao-legal'
import { useConfiguracaoPublica } from '@/features/contato/useWhatsAppDasMentorias'
import { lerIdentidadePublica } from '@/features/contato/identidade-publica'
import { TextoInline } from './TextoInline'

/** Tabela em cartões: lê bem no celular (sem rolagem lateral) e mantém o rótulo de cada valor. */
function TabelaEmCartoes({ tabela }: { tabela: TabelaDeTexto }) {
  const [titulo = '', ...rotulos] = tabela.colunas
  return (
    <ul className="space-y-3" aria-label={titulo}>
      {tabela.linhas.map(([cabeca = '', ...valores]) => (
        <li key={cabeca} className="rounded-botao border border-linha bg-superficie p-4">
          <p className="font-semibold">
            <TextoInline texto={cabeca} />
          </p>
          <dl className="mt-2 space-y-2 text-base">
            {rotulos.map((rotulo, i) => (
              <div key={rotulo}>
                <dt className="font-semibold text-texto-2">{rotulo}</dt>
                <dd>
                  <TextoInline texto={valores[i] ?? ''} />
                </dd>
              </div>
            ))}
          </dl>
        </li>
      ))}
    </ul>
  )
}

function Corpo({ bloco }: { bloco: SubsecaoDeTexto & { tabela?: TabelaDeTexto } }) {
  return (
    <>
      {bloco.paragrafos?.map((p) => (
        <p key={p}>
          <TextoInline texto={p} />
        </p>
      ))}
      {bloco.itens ? (
        <ul className="list-disc space-y-2 pl-6 marker:text-petroleo-vibrante">
          {bloco.itens.map((item) => (
            <li key={item}>
              <TextoInline texto={item} />
            </li>
          ))}
        </ul>
      ) : null}
      {bloco.tabela ? <TabelaEmCartoes tabela={bloco.tabela} /> : null}
      {bloco.depois?.map((p) => (
        <p key={p}>
          <TextoInline texto={p} />
        </p>
      ))}
    </>
  )
}

/** Página de texto legal (regras, privacidade, cookies), com leitura confortável e títulos ancorados. */
export function PaginaLegal({ documento }: { documento: DocumentoLegal }) {
  const identidade = lerIdentidadePublica(useConfiguracaoPublica().data)
  return (
    <article className="max-w-prose">
      <h1 className="text-h1">{documento.titulo}</h1>
      <p className="mt-3 text-base font-semibold text-texto-2" data-versao-do-texto>
        {rotuloDaVersao(documento)}
      </p>

      {documento.situacao === 'minuta' ? (
        <p className="mt-6 border-l-4 border-ambar py-1 pl-4 text-texto-2">
          <strong className="text-texto">Minuta provisória.</strong>{' '}
          <TextoInline texto={documento.avisoDeMinuta} />
        </p>
      ) : null}

      <div className="mt-8 space-y-4 text-lg">
        {documento.introducao.map((p) => (
          <p key={p}>
            <TextoInline texto={p} />
          </p>
        ))}
      </div>

      {documento.secoes.map((secao) => {
        // Com a identidade pública da empresa disponível, ela substitui o 1º parágrafo da seção "Quem somos".
        const comIdentidade = documento === PRIVACIDADE && secao.id === 'quem-somos' && identidade
        return (
          <section
            key={secao.id}
            aria-labelledby={`secao-${secao.id}`}
            className="mt-10 border-t border-linha pt-8"
          >
            <h2 id={`secao-${secao.id}`} className="text-h3">
              {secao.titulo}
            </h2>
            <div className="mt-4 space-y-4 text-lg">
              {comIdentidade ? (
                <p>
                  A responsável pelo tratamento dos seus dados (controladora) é a{' '}
                  <strong>{identidade.razaoSocial}</strong> ({identidade.nome}), CNPJ {identidade.cnpj}.
                </p>
              ) : null}
              <Corpo
                bloco={comIdentidade ? { ...secao, paragrafos: secao.paragrafos?.slice(1) } : secao}
              />
              {secao.subsecoes?.map((sub) => (
                <section key={sub.id} aria-labelledby={`secao-${sub.id}`} className="space-y-4 pt-2">
                  <h3 id={`secao-${sub.id}`} className="text-lg font-semibold">
                    {sub.titulo}
                  </h3>
                  <Corpo bloco={sub} />
                </section>
              ))}
              {secao.aDefinir ? (
                <p className="border-l-4 border-ambar py-1 pl-4">
                  <strong>A definir com a GESCOMP.</strong>{' '}
                  <span className="text-texto-2">{secao.aDefinir}</span>
                </p>
              ) : null}
            </div>
          </section>
        )
      })}

      {documento.referencias ? (
        <section aria-labelledby="secao-referencias" className="mt-10 border-t border-linha pt-8">
          <h2 id="secao-referencias" className="text-h3">
            Referências
          </h2>
          <ul className="mt-4 space-y-3 break-words text-base text-texto-2">
            {documento.referencias.map((r) => (
              <li key={r}>
                <TextoInline texto={r} />
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </article>
  )
}
