import assert from 'node:assert/strict'
import test from 'node:test'
import {
  baixarMaterial,
  excluirMaterial,
  enviarMaterial,
  TAMANHO_MAXIMO_MATERIAL,
  TIPOS_DE_MATERIAL,
  validarMaterial,
} from './api.ts'

const arquivo = (size: number, type: string) => ({ size, type, name: 'roteiro.pdf' }) as File

test('valida título, arquivo vazio, limite de 20 MB e MIME permitido', () => {
  assert.match(validarMaterial(arquivo(1, 'application/pdf'), ' ') ?? '', /título/i)
  assert.match(validarMaterial(arquivo(0, 'application/pdf'), 'Aula') ?? '', /vazio/i)
  assert.match(
    validarMaterial(arquivo(TAMANHO_MAXIMO_MATERIAL + 1, 'application/pdf'), 'Aula') ?? '',
    /20 MB/i,
  )
  assert.match(validarMaterial(arquivo(1, 'text/html'), 'Aula') ?? '', /Tipo não permitido/i)
  assert.equal(validarMaterial(arquivo(15 * 1024 * 1024, 'application/pdf'), 'Aula'), null)
  assert.equal(TIPOS_DE_MATERIAL.size, 7)
})

test('upload fictício de 15 MB cria path privado, mede progresso, assina download e não envia E9 desmarcado', async () => {
  const chamadas: string[] = []
  const cliente = {
    storage: {
      from: () => ({
        createSignedUploadUrl: async (path: string) => {
          chamadas.push(`criar:${path}`)
          return { data: { signedUrl: 'https://storage.test/upload' }, error: null }
        },
        createSignedUrl: async (path: string, segundos: number) => {
          chamadas.push(`assinado:${path}:${segundos}`)
          return { data: { signedUrl: 'https://storage.test/signed' }, error: null }
        },
        remove: async () => ({ data: [], error: null }),
      }),
    },
    from: () => ({
      insert: () => ({
        select: () => ({
          single: async () => ({ data: { id: 'material-ficticio' }, error: null }),
        }),
      }),
    }),
    functions: {
      invoke: async () => {
        chamadas.push('E9')
        return { data: { ok: true }, error: null }
      },
    },
  } as unknown as import('@supabase/supabase-js').SupabaseClient
  const anterior = globalThis.XMLHttpRequest
  class XhrFalso {
    upload: { onprogress: ((evento: ProgressEvent) => void) | null } = { onprogress: null }
    status = 201
    onload: (() => void) | null = null
    onerror: (() => void) | null = null
    open(metodo: string, url: string) {
      chamadas.push(`xhr:${metodo}:${url}`)
    }
    setRequestHeader() {}
    send(body: File) {
      chamadas.push(`bytes:${body.size}`)
      this.upload.onprogress?.({
        lengthComputable: true,
        loaded: body.size,
        total: body.size,
      } as ProgressEvent)
      this.onload?.()
    }
  }
  globalThis.XMLHttpRequest = XhrFalso as unknown as typeof XMLHttpRequest
  try {
    const percentuais: (number | null)[] = []
    const resultado = await enviarMaterial(
      cliente,
      {
        contratacaoId: 'contrato-ficticio',
        encontroId: null,
        titulo: 'Roteiro',
        arquivo: arquivo(15 * 1024 * 1024, 'application/pdf'),
        avisarAluno: false,
      },
      (p) => percentuais.push(p),
    )
    const caminho = chamadas.find((c) => c.startsWith('criar:'))?.slice('criar:'.length) ?? ''
    assert.equal(resultado.emailEnviado, null)
    assert.match(caminho, /^contratacoes\/contrato-ficticio\/[0-9a-f-]+-roteiro\.pdf$/)
    assert.ok(chamadas.some((c) => c.startsWith('xhr:PUT:https://storage.test/upload')))
    assert.ok(chamadas.includes(`bytes:${15 * 1024 * 1024}`))
    assert.deepEqual(percentuais, [null, 100])
    assert.equal(chamadas.includes('E9'), false)
    assert.equal(
      await baixarMaterial(cliente, caminho, 'roteiro.pdf'),
      'https://storage.test/signed',
    )
    assert.ok(chamadas.includes(`assinado:${caminho}:3600`))
  } finally {
    globalThis.XMLHttpRequest = anterior
  }
})

test('exclusão só remove o registro depois da remoção do arquivo', async () => {
  const chamadas: string[] = []
  const cliente = {
    storage: {
      from: () => ({
        remove: async (paths: string[]) => {
          chamadas.push(`storage:${paths[0]}`)
          return { data: [], error: null }
        },
      }),
    },
    from: (tabela: string) => ({
      delete: () => ({
        eq: (_coluna: string, id: string) => ({
          select: async () => {
            chamadas.push(`registro:${tabela}:${id}`)
            return { data: [{ id }], error: null }
          },
        }),
      }),
    }),
  } as unknown as import('@supabase/supabase-js').SupabaseClient

  await excluirMaterial(cliente, 'material-ficticio', 'contratacoes/contrato-ficticio/arquivo.pdf')
  assert.deepEqual(chamadas, [
    'storage:contratacoes/contrato-ficticio/arquivo.pdf',
    'registro:materiais:material-ficticio',
  ])
})

test('falha ao apagar arquivo preserva o registro para uma nova tentativa', async () => {
  let apagouRegistro = false
  const cliente = {
    storage: {
      from: () => ({ remove: async () => ({ data: null, error: new Error('storage offline') }) }),
    },
    from: () => ({
      delete: () => ({
        eq: () => ({ select: async () => ((apagouRegistro = true), { data: [], error: null }) }),
      }),
    }),
  } as unknown as import('@supabase/supabase-js').SupabaseClient

  await assert.rejects(
    excluirMaterial(cliente, 'material-ficticio', 'contratacoes/id/arquivo.pdf'),
    /arquivo não pôde ser apagado/i,
  )
  assert.equal(apagouRegistro, false)
})
