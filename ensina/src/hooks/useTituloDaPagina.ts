import { useEffect } from 'react'
import { NOME_DO_APP } from '@/config/ambiente'

/** Atualiza o título da aba (importante para leitores de tela e histórico). */
export function useTituloDaPagina(titulo?: string): void {
  useEffect(() => {
    document.title = titulo ? `${titulo} · ${NOME_DO_APP}` : NOME_DO_APP
  }, [titulo])
}
