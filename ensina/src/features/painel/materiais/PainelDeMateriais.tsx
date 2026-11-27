import { useState, type DragEvent, type FormEvent } from 'react'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { obterSupabase } from '@/lib/supabase'
import type { Contratacao, Encontro, Material } from '../alunos/tipos'
import { baixarMaterial, enviarMaterial, excluirMaterial } from './api'

interface Props {
  alunoId: string
  materiais: Material[]
  contratacoes: Contratacao[]
  encontros: Encontro[]
  encontroInicialId?: string
  desativado?: boolean
  aoAlterar: () => Promise<unknown>
}

export function PainelDeMateriais({
  alunoId,
  materiais,
  contratacoes,
  encontros,
  encontroInicialId,
  desativado = false,
  aoAlterar,
}: Props) {
  const [contratacaoEscolhida, setContratacaoId] = useState(contratacoes[0]?.id ?? '')
  const contratacaoId = contratacoes.some((c) => c.id === contratacaoEscolhida)
    ? contratacaoEscolhida
    : (contratacoes[0]?.id ?? '')
  const [arquivo, setArquivo] = useState<File | null>(null)
  const [arrastando, setArrastando] = useState(false)
  const [enviando, setEnviando] = useState(false)
  const [progresso, setProgresso] = useState<number | null>(null)
  const [erro, setErro] = useState('')
  const [aviso, setAviso] = useState('')

  async function enviar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (!arquivo || !contratacaoId) return
    const formulario = e.currentTarget
    const dados = new FormData(formulario)
    setErro('')
    setAviso('')
    setEnviando(true)
    try {
      const resultado = await enviarMaterial(
        obterSupabase(),
        {
          contratacaoId,
          encontroId: String(dados.get('encontro_id') || '') || null,
          titulo: String(dados.get('titulo') || ''),
          arquivo,
          avisarAluno: dados.get('avisar_aluno') === 'on',
        },
        setProgresso,
      )
      setArquivo(null)
      formulario.reset()
      setAviso(
        resultado.emailEnviado === false
          ? 'Material enviado, mas o aviso por e-mail não foi confirmado.'
          : resultado.emailEnviado === true
            ? 'Material enviado e aviso por e-mail solicitado.'
            : 'Material enviado.',
      )
      await aoAlterar()
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Não foi possível enviar o material.')
    } finally {
      setEnviando(false)
    }
  }

  function escolher(event: DragEvent<HTMLLabelElement>) {
    event.preventDefault()
    setArrastando(false)
    setArquivo(event.dataTransfer.files[0] ?? null)
  }

  async function baixar(material: Material) {
    setErro('')
    try {
      const destino = await baixarMaterial(
        obterSupabase(),
        material.arquivo_path,
        material.nome_arquivo,
      )
      window.open(destino, '_blank', 'noopener,noreferrer')
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Não foi possível baixar o material.')
    }
  }

  async function excluir(material: Material) {
    if (!window.confirm(`Excluir “${material.titulo}” e o arquivo do Storage?`)) return
    setErro('')
    try {
      await excluirMaterial(obterSupabase(), material.id, material.arquivo_path)
      setAviso('Material excluído.')
      await aoAlterar()
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Não foi possível excluir o material.')
      await aoAlterar()
    }
  }

  return (
    <section
      className="rounded-xl border border-linha p-5"
      aria-labelledby={`materiais-${alunoId}`}
    >
      <h2 id={`materiais-${alunoId}`} className="text-h3">
        Materiais
      </h2>
      {desativado ? (
        <p className="mt-3 text-sm text-texto-2">O envio exige o painel conectado ao Supabase.</p>
      ) : (
        <form className="mt-4 grid gap-3" onSubmit={(e) => void enviar(e)}>
          <label className="grid gap-1 text-sm font-medium">
            Contratação
            <select
              name="contratacao_id"
              required
              value={contratacaoId}
              onChange={(e) => setContratacaoId(e.target.value)}
              className="min-h-11 rounded-md border border-borda-campo bg-superficie px-3"
            >
              {contratacoes.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.tema_outro || c.tema_slug || 'Mentoria'} · {c.id.slice(0, 8)}
                </option>
              ))}
            </select>
          </label>
          <label className="grid gap-1 text-sm font-medium">
            Encontro relacionado (opcional)
            <select
              name="encontro_id"
              defaultValue={
                encontros.some(
                  (encontro) =>
                    encontro.id === encontroInicialId && encontro.contratacao_id === contratacaoId,
                )
                  ? encontroInicialId
                  : ''
              }
              className="min-h-11 rounded-md border border-borda-campo bg-superficie px-3"
            >
              <option value="">Sem encontro específico</option>
              {encontros
                .filter((e) => e.contratacao_id === contratacaoId)
                .map((e) => (
                  <option key={e.id} value={e.id}>
                    Encontro {e.numero} ·{' '}
                    {new Intl.DateTimeFormat('pt-BR', { dateStyle: 'medium' }).format(
                      new Date(e.inicio),
                    )}
                  </option>
                ))}
            </select>
          </label>
          <Input name="titulo" rotulo="Título do material" required maxLength={160} />
          <label
            onDragOver={(e) => {
              e.preventDefault()
              setArrastando(true)
            }}
            onDragLeave={() => setArrastando(false)}
            onDrop={escolher}
            className={`grid cursor-pointer gap-2 rounded-lg border-2 border-dashed p-4 text-sm ${arrastando ? 'border-petroleo bg-superficie' : 'border-linha'}`}
          >
            <span>
              {arquivo
                ? `${arquivo.name} · ${(arquivo.size / 1024 / 1024).toFixed(1)} MB`
                : 'Arraste um arquivo ou escolha no dispositivo (máximo 20 MB).'}
            </span>
            <input
              type="file"
              className="sr-only"
              accept=".pdf,.docx,.xlsx,.pptx,.png,.jpg,.jpeg,.zip"
              onChange={(e) => setArquivo(e.target.files?.[0] ?? null)}
              aria-label="Escolher arquivo do material"
            />
          </label>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" name="avisar_aluno" defaultChecked /> Avisar o aluno por e-mail
          </label>
          {enviando && (
            <progress
              value={progresso ?? undefined}
              max={100}
              className="h-2 w-full accent-petroleo"
              aria-label="Enviando material"
            />
          )}
          <Button type="submit" disabled={!arquivo || !contratacaoId} carregando={enviando}>
            Enviar material
          </Button>
        </form>
      )}
      {erro && (
        <p role="alert" className="mt-3 text-sm text-erro">
          {erro}
        </p>
      )}
      {aviso && (
        <p role="status" className="mt-3 text-sm text-sucesso">
          {aviso}
        </p>
      )}
      <ul className="mt-4 divide-y divide-linha">
        {materiais.map((m) => (
          <li key={m.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
            <div>
              <p className="font-medium">{m.titulo}</p>
              <p className="text-xs text-texto-2">
                {m.nome_arquivo} ·{' '}
                {new Intl.DateTimeFormat('pt-BR', { dateStyle: 'medium' }).format(
                  new Date(m.criado_em),
                )}
              </p>
            </div>
            <Button variante="contorno" onClick={() => void baixar(m)}>
              Baixar
            </Button>
            {!desativado && (
              <Button variante="texto" onClick={() => void excluir(m)}>
                Excluir
              </Button>
            )}
          </li>
        ))}
      </ul>
      {!materiais.length && <p className="mt-3 text-sm text-texto-2">Nenhum material enviado.</p>}
    </section>
  )
}
