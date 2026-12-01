import { useState, type DragEvent, type FormEvent } from 'react'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { Checkbox } from '@/components/ui/Checkbox'
import { Select } from '@/components/ui/Select'
import { useAvisos } from '@/components/ui/toast-contexto'
import { formatarData } from '@/lib/datas'
import { rotuloDaOpcao } from '../interessados/ficha'
import { TEMAS } from '@/config/funil'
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
  const { mostrar } = useAvisos()

  async function enviar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (!arquivo || !contratacaoId || enviando) return
    const formulario = e.currentTarget
    const dados = new FormData(formulario)
    setErro('')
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
      mostrar({
        tipo: resultado.emailEnviado === false ? 'info' : 'sucesso',
        titulo:
          resultado.emailEnviado === false
            ? 'Material enviado, mas o aviso por e-mail não foi confirmado.'
            : resultado.emailEnviado === true
              ? 'Material enviado e aviso por e-mail solicitado.'
              : 'Material enviado.',
      })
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
      mostrar({ tipo: 'sucesso', titulo: 'Material excluído.' })
      await aoAlterar()
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Não foi possível excluir o material.')
      await aoAlterar()
    }
  }

  return (
    <section
      className="min-w-0 rounded-card border border-linha bg-superficie p-4 sm:p-5"
      aria-labelledby={`materiais-${alunoId}`}
    >
      <h2 id={`materiais-${alunoId}`} className="text-h3">
        Materiais
      </h2>
      {desativado ? (
        <p className="mt-3 text-sm text-texto-2">
          O envio de materiais não está disponível na demonstração.
        </p>
      ) : (
        <form className="mt-4 grid gap-3" onSubmit={(e) => void enviar(e)}>
          <Select
            rotulo="Contratação"
            name="contratacao_id"
            required
            value={contratacaoId}
            onChange={(e) => setContratacaoId(e.target.value)}
          >
            {contratacoes.map((c) => (
              <option key={c.id} value={c.id}>
                {c.tema_outro || rotuloDaOpcao(TEMAS, c.tema_slug) || 'Mentoria'} ·{' '}
                {c.id.slice(0, 8)}
              </option>
            ))}
          </Select>
          <Select
            rotulo="Encontro relacionado (opcional)"
            name="encontro_id"
            defaultValue={
              encontros.some(
                (encontro) =>
                  encontro.id === encontroInicialId && encontro.contratacao_id === contratacaoId,
              )
                ? encontroInicialId
                : ''
            }
          >
            <option value="">Sem encontro específico</option>
            {encontros
              .filter((e) => e.contratacao_id === contratacaoId)
              .map((e) => (
                <option key={e.id} value={e.id}>
                  Encontro {e.numero} · {formatarData(e.inicio)}
                </option>
              ))}
          </Select>
          <Input name="titulo" rotulo="Título do material" required maxLength={160} />
          <label
            onDragOver={(e) => {
              e.preventDefault()
              setArrastando(true)
            }}
            onDragLeave={() => setArrastando(false)}
            onDrop={escolher}
            className={`grid min-w-0 cursor-pointer gap-2 rounded-card border-2 border-dashed p-4 text-sm focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-petroleo ${arrastando ? 'border-petroleo bg-superficie' : 'border-linha'}`}
          >
            <span className="min-w-0 break-all">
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
          <Checkbox name="avisar_aluno" rotulo="Avisar o aluno por e-mail" defaultChecked />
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
        <p
          role="alert"
          className="mt-3 rounded-botao border-l-4 border-erro bg-erro-fundo p-3 text-sm text-erro"
        >
          {erro}
        </p>
      )}
      <ul className="mt-4 divide-y divide-linha">
        {materiais.map((m) => (
          <li key={m.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-3">
            <div className="min-w-0 flex-1 basis-40">
              <p className="font-semibold break-words">{m.titulo}</p>
              <p className="text-sm break-all text-texto-2">
                {m.nome_arquivo} · {formatarData(m.criado_em)}
              </p>
            </div>
            <div className="ml-auto flex flex-wrap items-center gap-1">
              <Button
                variante="contorno"
                onClick={() => void baixar(m)}
                aria-label={`Baixar ${m.titulo}`}
              >
                Baixar
              </Button>
              {!desativado && (
                <Button
                  variante="texto"
                  onClick={() => void excluir(m)}
                  aria-label={`Excluir ${m.titulo}`}
                >
                  Excluir
                </Button>
              )}
            </div>
          </li>
        ))}
      </ul>
      {!materiais.length && <p className="mt-4 text-sm text-texto-2">Nenhum material enviado.</p>}
    </section>
  )
}
