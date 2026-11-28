import { Link } from 'react-router-dom'
import { CHAMADA_FINAL } from '@/config/pagina-inicial'
import { ROTAS } from '@/config/rotas'
import { BotaoDoFunil } from './BotaoDoFunil'
import { Secao } from './Secao'

/** 10. Chamada final: o botão do funil e o caminho de quem já é aluno. */
export function ChamadaFinal() {
  return (
    <Secao id="chamada-final" tom="escuro">
      <div className="grid gap-x-16 gap-y-8 lg:grid-cols-12 lg:items-end">
        <h2
          id="chamada-final-titulo"
          className="font-titulo text-[clamp(2.25rem,6vw,4.25rem)] leading-[1.04] font-extrabold tracking-tight text-white lg:col-span-7"
        >
          {CHAMADA_FINAL.titulo}
        </h2>
        <div className="flex flex-col items-start gap-4 lg:col-span-5 lg:items-end">
          <BotaoDoFunil>{CHAMADA_FINAL.botao}</BotaoDoFunil>
          <Link
            to={ROTAS.entrar}
            reloadDocument
            className="inline-flex min-h-12 items-center text-white underline underline-offset-4 hover:text-ambar focus-visible:outline-white"
          >
            {CHAMADA_FINAL.jaSouAluno}
          </Link>
        </div>
      </div>
    </Secao>
  )
}
