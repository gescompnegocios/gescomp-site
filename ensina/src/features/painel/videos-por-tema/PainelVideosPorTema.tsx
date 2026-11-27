import { useState, type FormEvent } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { obterSupabase, supabaseConfigurado } from '@/lib/supabase'
import { AGENDA_SIMULADA } from '../agenda/cliente'
import { videoParaSalvar } from './video-por-tema'

type Tema = { slug: string; titulo: string; video_url: string | null; ativo: boolean }
let simulados: Tema[] = [{ slug: 'tema-exemplo', titulo: 'Tema de exemplo', video_url: null, ativo: true }]
const chave = ['videos-por-tema'] as const

async function listar(): Promise<Tema[]> {
  if (AGENDA_SIMULADA) {
    if (new URLSearchParams(window.location.search).get('simular') === 'erro') throw new Error('Falha simulada.')
    return new URLSearchParams(window.location.search).get('simular') === 'vazio' ? [] : simulados
  }
  if (!supabaseConfigurado) throw new Error('O banco ainda não está configurado.')
  const { data, error } = await obterSupabase().from('temas').select('slug,titulo,video_url,ativo').order('titulo')
  if (error) throw new Error('Não foi possível carregar os temas.')
  return data as Tema[]
}

async function salvar(slug: string, texto: string): Promise<void> {
  const video_url = videoParaSalvar(texto, window.location.origin)
  if (AGENDA_SIMULADA) {
    if (!simulados.some((tema) => tema.slug === slug)) throw new Error('Tema não encontrado; nenhuma alteração foi salva.')
    simulados = simulados.map((tema) => tema.slug === slug ? { ...tema, video_url } : tema)
    return
  }
  if (!supabaseConfigurado) throw new Error('O banco ainda não está configurado.')
  const { data, error } = await obterSupabase().from('temas').update({ video_url }).eq('slug', slug).select('slug')
  if (error) throw new Error('Não foi possível salvar o vídeo.')
  if (!data?.length) throw new Error('Tema não encontrado ou sem permissão; nenhuma alteração foi salva.')
}

function Editor({ tema }: { tema: Tema }) {
  const [valor, setValor] = useState(tema.video_url ?? '')
  const cliente = useQueryClient()
  const mutacao = useMutation({
    mutationFn: () => salvar(tema.slug, valor),
    onSuccess: () => cliente.invalidateQueries({ queryKey: chave }),
  })
  function enviar(evento: FormEvent) {
    evento.preventDefault()
    mutacao.mutate()
  }
  return (
    <form onSubmit={enviar} noValidate className="space-y-3 border-b border-linha pb-5 last:border-b-0">
      <Input
        type="url"
        rotulo={tema.ativo ? tema.titulo : `${tema.titulo} (inativo)`}
        value={valor}
        disabled={mutacao.isPending}
        onChange={(evento) => {
          setValor(evento.target.value)
          if (mutacao.isError || mutacao.isSuccess) mutacao.reset()
        }}
      />
      <Button
        type="submit"
        variante="contorno"
        carregando={mutacao.isPending}
        disabled={valor.trim() === (tema.video_url ?? '')}
      >
        Salvar vídeo
      </Button>
      {mutacao.isError ? <p role="alert" className="text-sm text-erro">{mutacao.error.message}</p> : null}
      {mutacao.isSuccess ? <p role="status" className="text-sm text-texto-2">Vídeo salvo.</p> : null}
    </form>
  )
}

export function PainelVideosPorTema() {
  const temas = useQuery({ queryKey: chave, queryFn: listar })
  if (temas.isPending) return <p role="status">Carregando temas...</p>
  if (temas.isError) return <p role="alert">{temas.error.message}</p>
  if (!temas.data.length) return <p>Nenhum tema encontrado.</p>
  return <div className="space-y-5">{temas.data.map((tema) => <Editor key={tema.slug} tema={tema} />)}</div>
}
