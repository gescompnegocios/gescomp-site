import { Link } from 'react-router-dom'
import { INSTAGRAM_URL } from '@/config/funil'
import { ROTAS } from '@/config/rotas'
import { SITE_PRINCIPAL_URL } from '@/config/ambiente'
import { LogoEnsina } from '@/components/Marca'
import { useConfiguracaoPublica } from '@/features/contato/useWhatsAppDasMentorias'
import { lerIdentidadePublica } from '@/features/contato/identidade-publica'
import { lerWhatsAppPublico, linkDoWhatsAppDasMentorias } from '@/features/contato/whatsapp-publico'
import './rodape-da-mentoria.css'

export function RodapeDaMentoria({ naVsl = false }: { naVsl?: boolean }) {
  const configuracao = useConfiguracaoPublica().data
  const identidade = lerIdentidadePublica(configuracao)
  const whatsapp = linkDoWhatsAppDasMentorias(lerWhatsAppPublico(configuracao))
  return (
    <footer className="rodape-da-mentoria" id="rodape-mentoria" aria-label="Rodapé da mentoria">
      <div className="wrap">
        <div>
          <a
            className="marca-rodape"
            href={naVsl ? '#topo' : ROTAS.inicio + '#topo'}
            aria-label="GESCOMP Ensina, voltar ao início"
          >
            <LogoEnsina sobreEscuro />
          </a>
          <img
            className="marca-connect"
            src="/img/connect-negocios-transparente.webp"
            alt="Connect Negócios"
            width="360"
            height="184"
            loading="lazy"
            decoding="async"
          />
          {identidade && <p>{identidade.nome}</p>}
          {identidade && (
            <p>
              {identidade.razaoSocial} · CNPJ {identidade.cnpj}
            </p>
          )}
        </div>
        <div>
          {whatsapp && (
            <p>
              <a href={whatsapp}>WhatsApp das mentorias</a>
            </p>
          )}
          <p>
            <a href={INSTAGRAM_URL}>Instagram @gescomp_</a>
          </p>
        </div>
        <div>
          <p>
            <a href={SITE_PRINCIPAL_URL}>Site da GESCOMP</a>
          </p>
          <p>Gabriela do Nascimento Vieira · CRC-SE 009186</p>
        </div>
      </div>
      <nav className="wrap links-legais" aria-label="Links legais">
        <Link to={ROTAS.regras}>Regras da mentoria</Link>
        <Link to={ROTAS.privacidade}>Privacidade</Link>
      </nav>
    </footer>
  )
}
