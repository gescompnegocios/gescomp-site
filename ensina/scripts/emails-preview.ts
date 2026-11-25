/**
 * Pré-visualização dos e-mails (E1 a E10) com dados FICTÍCIOS: `npm run emails:preview`.
 * Gera, em `ensina/.preview/` (fora do Git), um .html e um .txt por modelo, os .ics de exemplo
 * e um `index.html` com a lista. Abra `.preview/index.html` no navegador.
 * Não envia e-mail, não usa rede e não lê nenhuma chave.
 */
import { mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { escaparHtml } from '../../supabase/functions/_shared/texto.ts'
import { montarExemplos } from '../../supabase/functions/_shared/emails/exemplos.ts'

const pasta = fileURLToPath(new URL('../.preview/', import.meta.url))
rmSync(pasta, { recursive: true, force: true })
mkdirSync(pasta, { recursive: true })

const linhas: string[] = []
for (const ex of montarExemplos()) {
  const base = `E${ex.codigo.slice(1).padStart(2, '0')}-${ex.nome}`
  writeFileSync(join(pasta, `${base}.html`), ex.email.html, 'utf8')
  writeFileSync(join(pasta, `${base}.txt`), ex.email.texto, 'utf8')
  const extras = ex.anexos.map((a) => {
    const nome = `${base}-${a.nome}`
    // O .ics mantém CRLF; é gravado exatamente como seria anexado.
    writeFileSync(join(pasta, nome), a.conteudo, 'utf8')
    return ` · <a href="${escaparHtml(nome)}">${escaparHtml(a.nome)}</a>`
  })
  linhas.push(
    `<li><strong>${escaparHtml(ex.codigo)}</strong> ${escaparHtml(ex.email.assunto)}<br>` +
      `<a href="${escaparHtml(base)}.html">HTML</a> · <a href="${escaparHtml(base)}.txt">texto</a>${extras.join('')}</li>`,
  )
}

writeFileSync(
  join(pasta, 'index.html'),
  `<!DOCTYPE html><html lang="pt-BR"><head><meta charset="utf-8"><title>Pré-visualização dos e-mails</title></head>` +
    `<body style="font-family:Arial,sans-serif;max-width:720px;margin:24px auto;line-height:1.6">` +
    `<h1>E-mails da GESCOMP Ensina (dados fictícios)</h1><ul>${linhas.join('')}</ul></body></html>`,
  'utf8',
)
console.log(
  `Pré-visualização gerada em ${pasta} (${linhas.length} modelos). Abra index.html no navegador.`,
)
