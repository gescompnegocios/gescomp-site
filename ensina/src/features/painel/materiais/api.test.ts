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
  LIMITES_DO_ZIP,
  TIPOS_DE_MATERIAL,
  validarMaterial,
  zipDoOfficeSeguro,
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
  assert.equal(TIPOS_DE_MATERIAL.size, 6)
  // ZIP puro não é aceito (decisão de 01/12): só PDF, imagens e Office.
  assert.match(validarMaterial(arquivo(10, 'application/zip'), 'Aula') ?? '', /Tipo não permitido/i)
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
    ['../aula.docx.js', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'],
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
    false,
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

test('falha de conexão no aviso mantém o material salvo e informa envio não confirmado', async () => {
  const resultado = await testarRegistroDeMaterial({ status: 0, code: '' }, 'confirmado', true)
  assert.deepEqual(resultado, { removeu: false, conferiu: true, avisou: false, erro: null })
})

async function testarRegistroDeMaterial(
  falha: { status: number; code: string },
  recuperado: string | null,
  falhaNoAviso = false,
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
        if (falhaNoAviso) throw new TypeError('Falha de conexão')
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
    const retorno = await enviarMaterial(cliente, {
      contratacaoId: 'contrato-ficticio',
      encontroId: null,
      titulo: 'Roteiro',
      arquivo: new File([Buffer.from('%PDF-1.7\n')], 'roteiro.pdf', { type: 'application/pdf' }),
      avisarAluno: true,
    })
    resultado.avisou = retorno.emailEnviado === true
  } catch (e) {
    resultado.erro = e instanceof Error ? e.message : String(e)
  } finally {
    globalThis.XMLHttpRequest = anterior
  }
  return resultado
}

// Monta um ZIP mínimo só com o que a inspeção lê: assinatura inicial, índice e fim do índice.
function zipFalso(
  entradas: { nome: string; compactado: number; real: number }[],
  total = entradas.length,
) {
  const nomes = entradas.map((e) => Buffer.from(e.nome))
  const dados = 4 + entradas.reduce((s, e) => s + e.compactado, 0)
  const indice = Buffer.concat(
    entradas.map((e, i) => {
      const h = Buffer.alloc(46)
      h.writeUInt32LE(0x02014b50, 0)
      h.writeUInt32LE(e.compactado, 20)
      h.writeUInt32LE(e.real, 24)
      h.writeUInt16LE(nomes[i].length, 28)
      return Buffer.concat([h, nomes[i]])
    }),
  )
  const fim = Buffer.alloc(22)
  fim.writeUInt32LE(0x06054b50, 0)
  fim.writeUInt16LE(total, 10)
  fim.writeUInt32LE(indice.length, 12)
  fim.writeUInt32LE(dados, 16)
  const corpo = Buffer.alloc(dados)
  corpo.writeUInt32LE(0x04034b50, 0)
  return new File([Buffer.concat([corpo, indice, fim])], 'aula.docx', {
    type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  })
}

test('Office normal passa; bomba de compactação, caminho para fora e índice falso são recusados', async () => {
  const tipos = { nome: '[Content_Types].xml', compactado: 300, real: 1200 }
  const doc = { nome: 'word/document.xml', compactado: 2000, real: 9000 }
  assert.equal(await conferirConteudoDoMaterial(zipFalso([tipos, doc])), true)

  // 2 KB que viram 1 GB: taxa muito acima de 100:1
  const bomba = { nome: 'word/document.xml', compactado: 2048, real: 1024 * 1024 * 1024 }
  assert.equal(await conferirConteudoDoMaterial(zipFalso([tipos, bomba])), false)
  // Abaixo da taxa, mas acima de 100 MB descompactados no total
  const grande = { nome: 'a.xml', compactado: 1_100_000, real: 60 * 1024 * 1024 }
  assert.equal(
    await zipDoOfficeSeguro(zipFalso([tipos, grande, { ...grande, nome: 'b.xml' }])),
    false,
  )
  // Entradas demais
  const muitas = Array.from({ length: LIMITES_DO_ZIP.entradas }, (_, i) => ({
    nome: `f${i}`,
    compactado: 1,
    real: 1,
  }))
  assert.equal(await zipDoOfficeSeguro(zipFalso([tipos, ...muitas])), false)
  // Caminho que sai da pasta, absoluto ou com barra invertida
  const barraInvertida = String.fromCharCode(92)
  for (const nome of ['../../fora.xml', '/etc/x', ['word', '..', 'x'].join(barraInvertida)])
    assert.equal(
      await zipDoOfficeSeguro(zipFalso([tipos, { nome, compactado: 10, real: 10 }])),
      false,
      nome,
    )
  // ZIP64 (tamanho escondido), sem [Content_Types].xml ou índice que diz ter mais entradas do que tem
  assert.equal(await zipDoOfficeSeguro(zipFalso([tipos, { ...doc, real: 0xffffffff }])), false)
  assert.equal(await zipDoOfficeSeguro(zipFalso([doc])), false)
  assert.equal(await zipDoOfficeSeguro(zipFalso([tipos, doc], 5)), false)
  // Índice que declara um nome maior do que o próprio índice: recusa sem lançar erro.
  const truncado = zipFalso([tipos, doc])
  const bytes = new Uint8Array(await truncado.arrayBuffer())
  const visao = new DataView(bytes.buffer)
  const fimDoIndice = bytes.length - 22
  const inicioDoIndice = visao.getUint32(fimDoIndice + 16, true)
  visao.setUint16(inicioDoIndice + 28, 60000, true)
  assert.equal(await zipDoOfficeSeguro(new File([bytes], 'x.docx')), false)
  // Sem fim de índice: não é um ZIP de verdade
  assert.equal(
    await zipDoOfficeSeguro(new File([Buffer.from([0x50, 0x4b, 3, 4, 1, 2, 3])], 'x.docx')),
    false,
  )
})
