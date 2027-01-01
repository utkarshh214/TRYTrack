import { cva, type VariantProps } from 'class-variance-authority'
import { cn } from '@/lib/utils'
import type { ComponentProps } from 'react'

const styles = cva('inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold', {
  variants: { tone: { green:'bg-[#def5ee] text-[#00634f]', amber:'bg-[#fff1d4] text-[#8a4a08]' } },
  defaultVariants: { tone:'green' }
})

export function Badge({tone, className, ...props}: ComponentProps<'span'> & VariantProps<typeof styles>) {
  return <span className={cn(styles({tone}),className)} {...props} />
}
