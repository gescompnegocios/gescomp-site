/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_SUPABASE_URL?: string
  readonly VITE_SUPABASE_ANON_KEY?: string
  readonly VITE_SITE_URL?: string
  readonly VITE_SITE_PRINCIPAL_URL?: string
  readonly VITE_META_PIXEL_ID?: string
  readonly VITE_VIDEO_URL?: string
  readonly VITE_FUNIL_SIMULADO?: string
  readonly VITE_EXCLUSAO_CONTA?: string
  readonly VITE_AUTH_SIMULADA?: string
  readonly VITE_PAINEL_SIMULADO?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}

// Definido somente pelo build local da prévia privada.
declare const __GESCOMP_PREVIA_PRIVADA__: boolean
