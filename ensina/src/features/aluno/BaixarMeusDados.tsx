import { Download } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Button } from '@/components/ui/Button'
import { ROTAS } from '@/config/rotas'
import { baixarArquivoDeTexto } from '@/features/painel/interessados/baixar'
import {
  jsonDosMeusDados,
  MENSAGEM_DA_EXPORTACAO_FALHOU,
  nomeDoArquivoDeDados,
  reunirMeusDados,
  type ClienteDoAluno,
} from './meus-dados'

/** "Baixar meus dados" (LGPD): o arquivo é montado aqui, no navegador, com o que a RLS deixa o aluno ler. */
export function BaixarMeusDados({ alunoId }: { alunoId: string }) {
  const [ocupado, setOcupado] = useState(false)
  const [erro, setErro] = useState('')
  async function baixar() {
    if (ocupado) return
    setOcupado(true)
    setErro('')
    try {
      const { obterSupabase } = await import('@/lib/supabase')
      const dados = await reunirMeusDados(obterSupabase() as unknown as ClienteDoAluno, alunoId)
      baixarArquivoDeTexto(nomeDoArquivoDeDados(), jsonDosMeusDados(dados), 'application/json;charset=utf-8')
    } catch {
      setErro(MENSAGEM_DA_EXPORTACAO_FALHOU)
    } finally {
      setOcupado(false)
    }
  }
  return (
    <section className="mt-6 rounded-card border border-linha bg-superficie p-4 sm:p-6" aria-labelledby="seus-dados">
      <h2 id="seus-dados" className="text-h3">
        Baixar meus dados
      </h2>
      <p className="mt-1 text-sm text-texto-2">
        Baixe uma cópia dos seus dados na plataforma (perfil, contratações, encontros, materiais e consentimentos), em
        um arquivo que pode ser levado para outro serviço.
      </p>
      {erro && (
        <p role="alert" className="mt-4 rounded-botao border-l-4 border-erro bg-erro-fundo px-4 py-3 font-semibold text-erro">
          {erro}
        </p>
      )}
      <div className="mt-4">
        <Button variante="contorno" carregando={ocupado} onClick={() => void baixar()} className="w-full sm:w-auto">
          <Download className="size-5 shrink-0" aria-hidden="true" /> Baixar meus dados
        </Button>
      </div>
      <p className="mt-4 text-sm text-texto-2">
        Quer corrigir ou excluir algo, ou saber com quem compartilhamos seus dados?{' '}
        <Link to={ROTAS.seusDireitos}>Faça um pedido</Link>.
      </p>
    </section>
  )
}
