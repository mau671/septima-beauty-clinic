/** Cómo se ve cada pieza, igual en el editor y en el sitio. Los títulos crecen con su texto. */
export const RICH_TEXT_CLASS = {
  p: 'my-1.5 first:mt-0 last:mb-0',
  h2: 'mt-5 mb-2 font-heading font-semibold text-[1.28em] tracking-tight first:mt-0',
  h3: 'mt-4 mb-1.5 font-medium text-[1.14em] first:mt-0',
  blockquote:
    'my-2 border-brand-gold border-s-2 ps-4 text-muted-foreground italic first:mt-0 last:mb-0',
  a: 'text-brand-gold underline underline-offset-2 hover:text-brand-gold-dark',
  bold: 'font-semibold',
  code: 'rounded-sm bg-muted px-1 py-0.5 font-mono text-[0.85em]',
}

export const RICH_TEXT_COLOR_CLASS: Record<string, string> = {
  gold: 'text-brand-gold dark:text-brand-gold-light',
  muted: 'text-muted-foreground',
  destructive: 'text-destructive',
}
