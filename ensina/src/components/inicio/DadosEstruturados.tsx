import { NOME_DO_APP, SITE_PRINCIPAL_URL, SITE_URL } from '@/config/ambiente'
import { ABERTURA, FORMATOS, SOBRE, descricaoDoFormato } from '@/config/pagina-inicial'
import { ROTAS } from '@/config/rotas'

/**
 * Dados estruturados (JSON-LD) da página inicial: um curso online com os três formatos e a
 * instrutora. TUDO vem dos mesmos textos que aparecem na tela (nada à parte), e não há avaliações
 * nem notas. Se o texto visível mudar, este bloco muda junto.
 */
function montar() {
  const instrutora = {
    '@type': 'Person',
    name: SOBRE.nome,
    jobTitle: SOBRE.cargo,
    hasCredential: {
      '@type': 'EducationalOccupationalCredential',
      credentialCategory: 'Registro profissional',
      name: SOBRE.registro,
    },
  }
  return {
    '@context': 'https://schema.org',
    '@type': 'Course',
    name: 'Mentoria contábil individual',
    description: ABERTURA.subtitulo,
    inLanguage: 'pt-BR',
    url: `${SITE_URL}/`,
    provider: {
      '@type': 'EducationalOrganization',
      name: NOME_DO_APP,
      url: `${SITE_URL}/`,
      parentOrganization: { '@type': 'Organization', name: 'GESCOMP', url: SITE_PRINCIPAL_URL },
    },
    instructor: instrutora,
    hasCourseInstance: {
      '@type': 'CourseInstance',
      courseMode: 'online',
      instructor: instrutora,
    },
    offers: FORMATOS.map((formato) => ({
      '@type': 'Offer',
      name: formato.nome,
      description: descricaoDoFormato(formato),
      price: String(formato.valor),
      priceCurrency: 'BRL',
      url: `${SITE_URL}${ROTAS.funil}`,
    })),
  }
}

export function DadosEstruturados() {
  // "<" vira < para o texto nunca fechar a tag <script> por engano.
  const json = JSON.stringify(montar()).replace(/</g, '\\u003c')
  return <script type="application/ld+json">{json}</script>
}
