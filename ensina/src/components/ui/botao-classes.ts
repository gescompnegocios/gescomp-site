import { cn } from '@/lib/cn'

export type VarianteDeBotao = 'primario' | 'secundario' | 'contorno' | 'texto' | 'perigo'
export type TamanhoDeBotao = 'normal' | 'grande'

const base =
  'inline-flex min-h-12 items-center justify-center gap-2 rounded-botao px-6 font-semibold ' +
  'leading-tight transition-colors duration-150 select-none no-underline ' +
  'disabled:cursor-not-allowed disabled:opacity-55 aria-disabled:cursor-not-allowed aria-disabled:opacity-55'

const variantes: Record<VarianteDeBotao, string> = {
  // Laranja do site com texto petróleo (contraste 4,7:1). Ver D-003.
  primario: 'bg-laranja text-petroleo-escuro hover:bg-laranja-hover',
  secundario: 'bg-petroleo text-white hover:bg-petroleo-escuro',
  contorno: 'border-2 border-petroleo bg-transparent text-petroleo hover:bg-agua',
  texto: 'px-3 text-petroleo underline underline-offset-4 hover:bg-agua',
  perigo: 'bg-erro text-white hover:brightness-90',
}

const tamanhos: Record<TamanhoDeBotao, string> = {
  normal: 'text-base',
  grande: 'min-h-14 px-8 text-lg',
}

/** Classes do botão, para reaproveitar em links e em outros elementos. */
export function classesDoBotao(
  variante: VarianteDeBotao = 'primario',
  tamanho: TamanhoDeBotao = 'normal',
  extra?: string,
): string {
  return cn(base, variantes[variante], tamanhos[tamanho], extra)
}
