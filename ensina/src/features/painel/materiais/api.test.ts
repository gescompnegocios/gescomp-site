import assert from 'node:assert/strict'
import { Buffer } from 'node:buffer'
import test from 'node:test'
import {
  baixarMaterial,
  conferirConteudoDoMaterial,
  excluirMaterial,
  enviarMaterial,
  PRAZO_DO_LINK_S,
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

test('a extensão precisa combinar com o tipo e o conteúdo precisa ter a assinatura do tipo', async () => {
  const comNome = (name: string, type: string) => ({ size: 10, type, name }) as File
  assert.equal(validarMaterial(comNome('aula.PDF', 'application/pdf'), 'Aula'), null)
  assert.equal(validarMaterial(comNome('foto.jpeg', 'image/jpeg'), 'Aula'), null)
  for (const [nome, tipo] of [
    ['aula.html', 'application/pdf'],
    ['aula.pdf.exe', 'application/pdf'],
    ['aula', 'application/pdf'],
    ['foto.png', 'image/jpeg'],
    ['../aula.zip.js', 'application/zip'],
  ] as const)
    assert.match(validarMaterial(comNome(nome, tipo), 'Aula') ?? '', /extensão/i, nome)

  const arq = (bytes: number[], type: string) => new File([new Uint8Array(bytes)], 'x', { type })
  assert.equal(
    await conferirConteudoDoMaterial(arq([0x25, 0x50, 0x44, 0x46, 0x2d, 1], 'application/pdf')),
    true,
  )
  assert.equal(await conferirConteudoDoMaterial(arq([0xff, 0xd8, 0xff, 0xe0], 'image/jpeg')), true)
  assert.equal(
    await conferirConteudoDoMaterial(arq([0x50, 0x4b, 0x03, 0x04], 'application/zip')),
    true,
  )
  // HTML ou executável com nome e tipo de PDF, ou PNG renomeado para JPG
  assert.equal(
    await conferirConteudoDoMaterial(arq([0x3c, 0x68, 0x74, 0x6d, 0x6c], 'application/pdf')),
    false,
  )
  assert.equal(
    await conferirConteudoDoMaterial(arq([0x4d, 0x5a, 0x90, 0x00], 'application/zip')),
    false,
  )
  assert.equal(
    await conferirConteudoDoMaterial(
      arq([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a], 'image/jpeg'),
    ),
    false,
  )
  assert.equal(await conferirConteudoDoMaterial(arq([1, 2, 3], 'text/html')), false)
})

test('arquivo com conteúdo diferente do tipo é recusado antes de qualquer pedido ao Storage', async () => {
  let chamadas = 0
  const cliente = {
    storage: {
      from: () => ({
        createSignedUploadUrl: async () => {
          chamadas++
          return { data: { signedUrl: 'https://storage.test/upload' }, error: null }
        },
      }),
    },
  } as unknown as import('@supabase/supabase-js').SupabaseClient
  const falso = new File([Buffer.from('<html><script>alert(1)</script></html>')], 'roteiro.pdf', {
    type: 'application/pdf',
  })
  await assert.rejects(
    enviarMaterial(cliente, {
      contratacaoId: 'c1',
      encontroId: null,
      titulo: 'Roteiro',
      arquivo: falso,
      avisarAluno: false,
    }),
    /conteúdo do arquivo/,
  )
  assert.equal(chamadas, 0)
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
        arquivo: new File(
          [Buffer.from('%PDF-1.7\n'), new Uint8Array(15 * 1024 * 1024 - 9)],
          'roteiro.pdf',
          { type: 'application/pdf' },
        ),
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
    assert.ok(chamadas.includes(`assinado:${caminho}:${PRAZO_DO_LINK_S}`))
    assert.ok(PRAZO_DO_LINK_S <= 300, 'o link assinado de download tem prazo curto')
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

test('reconcilia resposta de registro perdida sem apagar o material já salvo', async () => {
  const resultado = await testarRegistroDeMaterial({ status: 0, code: '' }, 'confirmado')
  assert.deepEqual(resultado, { removeu: false, conferiu: true, avisou: true, erro: null })
})

test('preserva o arquivo se não foi possível confirmar se o registro foi salvo', async () => {
  const resultado = await testarRegistroDeMaterial({ status: 503, code: '' }, null)
  assert.equal(resultado.removeu, false)
  assert.equal(resultado.conferiu, true)
  assert.equal(resultado.avisou, false)
  assert.match(resultado.erro ?? '', /confira a ficha antes de tentar novamente/i)
})

test('limpa o arquivo somente quando o banco rejeitou explicitamente o registro', async () => {
  const resultado = await testarRegistroDeMaterial({ status: 400, code: '23503' }, null)
  assert.equal(resultado.removeu, true)
  assert.equal(resultado.conferiu, false)
  assert.equal(resultado.avisou, false)
  assert.match(resultado.erro ?? '', /arquivo tempor.rio foi removido/i)
})

test('conflito de unicidade não apaga material já registrado pelo mesmo caminho', async () => {
  const resultado = await testarRegistroDeMaterial({ status: 409, code: '23505' }, 'confirmado')
  assert.deepEqual(resultado, { removeu: false, conferiu: true, avisou: true, erro: null })
})

async function testarRegistroDeMaterial(
  falha: { status: number; code: string },
  recuperado: string | null,
) {
  const resultado = { removeu: false, conferiu: false, avisou: false, erro: null as string | null }
  let caminho = ''
  const cliente = {
    storage: {
      from: () => ({
        createSignedUploadUrl: async (path: string) => {
          caminho = path
          return { data: { signedUrl: 'https://storage.test/upload' }, error: null }
        },
        remove: async () => {
          resultado.removeu = true
          return { error: null }
        },
      }),
    },
    from: () => ({
      insert: () => ({
        select: () => ({
          single: async () => ({
            data: null,
            error: { code: falha.code },
            status: falha.status,
          }),
        }),
      }),
      select: () => ({
        eq: (coluna: string, valor: string) => ({
          maybeSingle: async () => {
            assert.equal(coluna, 'arquivo_path')
            assert.equal(valor, caminho)
            resultado.conferiu = true
            return { data: recuperado ? { id: recuperado } : null, error: null }
          },
        }),
      }),
    }),
    functions: {
      invoke: async (nome: string, { body }: { body: object }) => {
        assert.equal(nome, 'notificar')
        assert.deepEqual(body, { tipo: 'material_disponivel', id: recuperado })
        resultado.avisou = true
        return { data: { ok: true }, error: null }
      },
    },
  } as unknown as import('@supabase/supabase-js').SupabaseClient
  const anterior = globalThis.XMLHttpRequest
  class XhrFalso {
    upload = { onprogress: null }
    status = 201
    onload: (() => void) | null = null
    open() {}
    setRequestHeader() {}
    send() {
      this.onload?.()
    }
  }
  globalThis.XMLHttpRequest = XhrFalso as unknown as typeof XMLHttpRequest
  try {
    await enviarMaterial(cliente, {
      contratacaoId: 'contrato-ficticio',
      encontroId: null,
      titulo: 'Roteiro',
      arquivo: new File([Buffer.from('%PDF-1.7\n')], 'roteiro.pdf', { type: 'application/pdf' }),
      avisarAluno: true,
    })
  } catch (e) {
    resultado.erro = e instanceof Error ? e.message : String(e)
  } finally {
    globalThis.XMLHttpRequest = anterior
  }
  return resultado
}
