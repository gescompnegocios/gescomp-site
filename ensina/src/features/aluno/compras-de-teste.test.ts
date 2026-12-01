import assert from 'node:assert/strict'
import { test } from 'node:test'
import { CHAVE_DOS_ENCONTROS_SIMULADOS } from '../painel/agenda/encontros-simulados.ts'
import { CHAVE_DOS_ALUNOS_SIMULADOS } from '../painel/alunos/chave-simulada.ts'
import { gerarAlunosSimulados } from '../painel/alunos/dados-simulados.ts'
import { saldoDeEncontros } from './saldo.ts'
import {
  CHAVE_REEMBOLSOS,
  confirmarDevolucaoFicticia,
  lerReembolsos,
  noPrazoParaSolicitar,
  solicitarReembolso,
} from './compras-de-teste.ts'

const pedidoEm = new Date('2026-12-01T12:00:00Z')
function fixture() {
  const alunos = gerarAlunosSimulados()
  const aluno = alunos[0]!
  const antiga = {
    ...aluno.contratacoes[0]!,
    id: 'compra-antiga',
    forma_pagamento: 'teste',
    pago_em: '2026-11-01',
  }
  const recente = {
    ...antiga,
    id: 'compra-recente',
    encontros_total: 2,
    valor: 270,
    pago_em: '2026-11-24',
  }
  aluno.contratacoes = [antiga, recente]
  const outra = alunos[1]!
  outra.contratacoes = [{ ...recente }]
  const mapa = new Map([[CHAVE_DOS_ALUNOS_SIMULADOS, JSON.stringify(alunos)]])
  const local = {
    getItem: (k: string) => mapa.get(k) ?? null,
    setItem: (k: string, v: string) => {
      mapa.set(k, v)
    },
    removeItem: (k: string) => {
      mapa.delete(k)
    },
  }
  return {
    id: aluno.id,
    outra: outra.id,
    local,
    antiga,
    recente,
    alunos,
    dados: () => JSON.parse(local.getItem(CHAVE_DOS_ALUNOS_SIMULADOS)!) as typeof alunos,
  }
}

test('o prazo é o da solicitação e usa o dia de Brasília (inclui o 7º dia)', () => {
  assert.ok(noPrazoParaSolicitar('2026-11-24', '2026-12-02T02:59:59Z'))
  assert.ok(!noPrazoParaSolicitar('2026-11-24', '2026-12-02T03:00:00Z'))
  assert.ok(!noPrazoParaSolicitar('2026-02-31', pedidoEm))
  assert.ok(!noPrazoParaSolicitar('2026-12-02', pedidoEm))
})

test('1 antigo + 2 recentes: só pede a recente, sem alterar saldo e sem duplicar; confirmação cancela só a compra correta', () => {
  const f = fixture()
  assert.equal(saldoDeEncontros(f.dados()[0]!.contratacoes, []).disponiveis, 3)
  assert.throws(() => solicitarReembolso(f.local, f.id, f.antiga.id, pedidoEm), /GESCOMP/)
  assert.throws(() => solicitarReembolso(f.local, f.id, 'inexistente', pedidoEm), /localizamos/)
  const solicitados = solicitarReembolso(f.local, f.id, f.recente.id, pedidoEm)
  assert.equal(solicitados[0]?.status, 'solicitado')
  assert.equal(saldoDeEncontros(f.dados()[0]!.contratacoes, []).disponiveis, 3)
  assert.equal(solicitarReembolso(f.local, f.id, f.recente.id, pedidoEm).length, 1)
  assert.throws(
    () => confirmarDevolucaoFicticia(f.local, f.outra, f.recente.id, pedidoEm),
    /não encontrada/i,
  )
  const resultado = confirmarDevolucaoFicticia(
    f.local,
    f.id,
    f.recente.id,
    new Date('2026-12-29T12:00:00Z'),
  )
  assert.equal(resultado[0]?.status, 'devolvido')
  assert.deepEqual(f.dados()[0]?.contratacoes, [f.antiga, { ...f.recente, status: 'cancelada' }])
  assert.deepEqual(f.dados()[1]?.contratacoes, [f.recente])
  assert.equal(saldoDeEncontros(f.dados()[0]!.contratacoes, []).disponiveis, 1)
  assert.deepEqual(confirmarDevolucaoFicticia(f.local, f.id, f.recente.id), resultado)
})

test('agenda ou uso tornam o caso manual e preservam o pacote; reavalia se a agenda mudou após solicitar', () => {
  for (const status of ['agendado', 'realizado', 'falta']) {
    const f = fixture()
    const agenda = JSON.stringify([{ id: 'agendado', contratacao: f.recente.id, status }])
    f.local.setItem(CHAVE_DOS_ENCONTROS_SIMULADOS, agenda)
    assert.equal(solicitarReembolso(f.local, f.id, f.recente.id, pedidoEm)[0]?.status, 'em_revisao')
    assert.equal(
      confirmarDevolucaoFicticia(f.local, f.id, f.recente.id, pedidoEm)[0]?.status,
      'em_revisao',
    )
    assert.deepEqual(f.dados()[0]?.contratacoes, [f.antiga, f.recente])
    assert.equal(f.local.getItem(CHAVE_DOS_ENCONTROS_SIMULADOS), agenda)
  }
  const f = fixture()
  solicitarReembolso(f.local, f.id, f.recente.id, pedidoEm)
  f.alunos[0]!.encontros = [
    {
      id: 'e1',
      contratacao_id: f.recente.id,
      numero: 1,
      inicio: '',
      fim: '',
      status: 'realizado',
      link_reuniao: null,
    },
  ]
  f.local.setItem(CHAVE_DOS_ALUNOS_SIMULADOS, JSON.stringify(f.alunos))
  assert.equal(
    confirmarDevolucaoFicticia(f.local, f.id, f.recente.id, pedidoEm)[0]?.status,
    'em_revisao',
  )
  assert.deepEqual(f.dados()[0], f.alunos[0])
})

test('sem gravar a confirmação, não dá baixa no saldo e deixa a solicitação registrada', () => {
  const f = fixture()
  solicitarReembolso(f.local, f.id, f.recente.id, pedidoEm)
  const falha = {
    ...f.local,
    setItem: (k: string, v: string) => {
      if (k === CHAVE_REEMBOLSOS) throw new Error('Armazenamento indisponível')
      f.local.setItem(k, v)
    },
  }
  assert.throws(
    () => confirmarDevolucaoFicticia(falha, f.id, f.recente.id, pedidoEm),
    /Armazenamento/,
  )
  assert.equal(lerReembolsos(f.local)[0]?.status, 'solicitado')
  assert.deepEqual(f.dados()[0]?.contratacoes, [f.antiga, f.recente])
})
