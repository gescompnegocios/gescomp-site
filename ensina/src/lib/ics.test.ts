/**
 * Testes da cópia do frontend de `ics.ts` (botão "Salvar na agenda" e link do Google Agenda).
 * A suíte completa fica em `supabase/functions/_shared/ics.test.ts`, que também confere que
 * as duas cópias do arquivo são idênticas.
 */
import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { criarIcs, enderecoDeDadosIcs, linkGoogleAgenda, NOME_ARQUIVO_ICS } from './ics.ts'

const encontro = {
  id: '00000000-0000-4000-8000-000000000001',
  tema: 'Tema de teste',
  inicio: '2026-11-25T19:00:00-03:00',
  remarcacoes: 1,
  linkReuniao: 'https://zoom.example.com/j/0000000000',
  geradoEm: '2026-11-20T12:00:00Z',
}

describe('ics do frontend', () => {
  it('gera o arquivo com UID fixo, SEQUENCE, horário de Brasília em UTC e 90 minutos', () => {
    const linhas = criarIcs(encontro).split('\r\n')
    assert.ok(
      linhas.includes('UID:encontro-00000000-0000-4000-8000-000000000001@gescompnegocios.com.br'),
    )
    assert.ok(linhas.includes('SEQUENCE:1'))
    assert.ok(linhas.includes('DTSTART:20261125T220000Z'))
    assert.ok(linhas.includes('DTEND:20261125T233000Z'))
    assert.equal(NOME_ARQUIVO_ICS, 'encontro.ics')
  })

  it('link do Google Agenda com datas em UTC e fuso de Brasília', () => {
    const url = new URL(linkGoogleAgenda(encontro))
    assert.equal(url.searchParams.get('dates'), '20261125T220000Z/20261125T233000Z')
    assert.equal(url.searchParams.get('ctz'), 'America/Sao_Paulo')
  })

  it('endereço data: para baixar o arquivo', () => {
    assert.ok(
      enderecoDeDadosIcs(criarIcs(encontro)).startsWith(
        'data:text/calendar;charset=utf-8,BEGIN%3AVCALENDAR',
      ),
    )
  })
})
