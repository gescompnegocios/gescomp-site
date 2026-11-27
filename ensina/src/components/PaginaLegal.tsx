import { PRIVACIDADE, type DocumentoLegal } from '@/config/textos'
import { useConfiguracaoPublica } from '@/features/contato/useWhatsAppDasMentorias'
import { lerIdentidadePublica } from '@/features/contato/identidade-publica'
import { TextoInline } from './TextoInline'

/** Página de texto legal (regras, privacidade), com leitura confortável e títulos ancorados. */
export function PaginaLegal({ documento }: { documento: DocumentoLegal }) {
  const identidade = lerIdentidadePublica(useConfiguracaoPublica().data)
  return (
    <article className="max-w-prose">
      <h1 className="text-h1">{documento.titulo}</h1>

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

      {documento.secoes.map((secao) => (
        <section
          key={secao.id}
          aria-labelledby={`secao-${secao.id}`}
          className="mt-10 border-t border-linha pt-8"
        >
          <h2 id={`secao-${secao.id}`} className="text-h3">
            {secao.titulo}
          </h2>
          <div className="mt-4 space-y-4 text-lg">
            {secao.paragrafos?.map((p, indice) => (
              <p key={p}>
                {documento === PRIVACIDADE && secao.id === 'quem-somos' && indice === 0 ? (
                  <>
                    A responsável pelo tratamento dos seus dados (controladora) é a{' '}
                    <strong>{identidade.razaoSocial}</strong> ({identidade.nome}), CNPJ{' '}
                    {identidade.cnpj}
                    {identidade.crc ? `, ${identidade.crc}` : null}.
                  </>
                ) : (
                  <TextoInline texto={p} />
                )}
              </p>
            ))}
            {secao.itens ? (
              <ul className="list-disc space-y-2 pl-6 marker:text-petroleo-vibrante">
                {secao.itens.map((item) => (
                  <li key={item}>
                    <TextoInline texto={item} />
                  </li>
                ))}
              </ul>
            ) : null}
            {secao.depois?.map((p) => (
              <p key={p}>
                <TextoInline texto={p} />
              </p>
            ))}
            {secao.aDefinir ? (
              <p className="border-l-4 border-ambar py-1 pl-4">
                <strong>A definir com a GESCOMP.</strong>{' '}
                <span className="text-texto-2">{secao.aDefinir}</span>
              </p>
            ) : null}
          </div>
        </section>
      ))}

      <p className="mt-12 border-t border-linha pt-6 text-texto-2">
        Última atualização: {documento.atualizadoEm}
        {documento.situacao === 'minuta' ? ' (minuta)' : ''}.
      </p>
    </article>
  )
}
