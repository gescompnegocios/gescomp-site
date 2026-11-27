import { NOME_DO_APP, SITE_PRINCIPAL_URL, SITE_URL } from '@/config/ambiente'
import {
  ABERTURA,
  SOBRE,
  descricaoDoFormato,
  type FormatoDeMentoria,
} from '@/config/pagina-inicial'
import { ROTAS } from '@/config/rotas'

/**
 * Dados estruturados (JSON-LD) da página inicial: um curso online com os formatos disponíveis e a
 * instrutora. TUDO vem dos mesmos textos que aparecem na tela (nada à parte), e não há avaliações
 * nem notas. Se o texto visível mudar, este bloco muda junto.
 */
function montar(formatos: readonly FormatoDeMentoria[]) {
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
    offers: formatos.map((formato) => ({
      '@type': 'Offer',
      name: formato.nome,
      description: descricaoDoFormato(formato),
      price: String(formato.valor),
      priceCurrency: 'BRL',
      url: `${SITE_URL}${ROTAS.funil}`,
    })),
  }
}

export function DadosEstruturados({ formatos }: { formatos: readonly FormatoDeMentoria[] }) {
  // "<" vira < para o texto nunca fechar a tag <script> por engano.
  const json = JSON.stringify(montar(formatos)).replace(/</g, '\\u003c')
  return <script type="application/ld+json">{json}</script>
}
