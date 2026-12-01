import { readFileSync } from 'node:fs'
import { fileURLToPath, URL } from 'node:url'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv } from 'vite'
import { gerarCabecalhos } from './scripts/cloudflare-headers.ts'
import { verificarChaveSupabaseBuild } from './src/lib/verificar-chave-supabase-build.ts'

export default defineConfig(({ mode }) => ({
  define: { __GESCOMP_PREVIA_PRIVADA__: 'false' },
  plugins: [
    verificarChaveSupabaseBuild(),
    react(),
    tailwindcss(),
    {
      name: 'ensina-cloudflare-headers',
      apply: 'build',
      generateBundle() {
        const arquivo = new URL('./scripts/cloudflare-headers.template', import.meta.url)
        const ambiente = loadEnv(mode, process.cwd(), 'VITE_SUPABASE_URL')
        this.emitFile({
          type: 'asset',
          fileName: '_headers',
          source: gerarCabecalhos(readFileSync(arquivo, 'utf8'), ambiente.VITE_SUPABASE_URL),
        })
      },
    },
    {
      // Com a demonstração desligada, os import() dela somem do código, mas os arquivos ainda seriam
      // gerados. Descarta todo pedaço que nenhum outro arquivo do pacote referencia.
      name: 'ensina-descartar-codigo-orfao',
      apply: 'build',
      enforce: 'post',
      generateBundle(_, pacote) {
        for (let descartou = true; descartou;) {
          descartou = false
          const textos = Object.values(pacote).map((p) =>
            p.type === 'chunk' ? p.code : String(p.source),
          )
          for (const [nome, pedaco] of Object.entries(pacote)) {
            const arquivo = nome.split('/').pop() ?? nome
            if (pedaco.type !== 'chunk' || pedaco.isEntry) continue
            if (textos.some((t) => t !== pedaco.code && t.includes(arquivo))) continue
            delete pacote[nome]
            descartou = true
          }
        }
      },
    },
  ],
  resolve: {
    alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
  },
  server: { host: '127.0.0.1', port: 5173, strictPort: true },
  preview: { host: '127.0.0.1', port: 4173, strictPort: true },
}))
