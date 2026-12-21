import { useState } from 'react'
import { Icon } from '#/components/Icon.tsx'
import { Button } from '#/components/ui/button.tsx'
import {
  Sheet,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetPanel,
  SheetPopup,
  SheetTitle,
  SheetTrigger,
} from '#/components/ui/sheet.tsx'
import { useClinic } from '#/lib/clinic.ts'
import { formatPrice } from '#/lib/format.ts'
import { quoteTotal, useQuote } from './quote'
import { QUOTE_NOTE, downloadQuotePdf } from './quote-pdf'
import type { QuoteLine } from './quote'

function formatTotal(total: number): string {
  return total > 0 ? formatPrice(total) : 'Por confirmar'
}

export function QuoteSheet() {
  const quote = useQuote()
  const clinic = useClinic()
  const [open, setOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const total = quoteTotal(quote.lines)

  async function download() {
    setBusy(true)

    try {
      await downloadQuotePdf(quote.lines, clinic)
    } finally {
      setBusy(false)
    }
  }

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger
        render={
          <Button
            size="lg"
            className="w-full rounded-full border-transparent bg-brand-gold-light pr-3 pl-4 text-brand-ink-strong shadow-[0_10px_30px_-18px] shadow-brand-gold/60 hover:bg-brand-beige"
            aria-label={`Mi pedido, ${quote.count} ${quote.count === 1 ? 'artículo' : 'artículos'}`}
          />
        }
      >
        <Icon name="bag" />
        Mi pedido
        {quote.count > 0 ? (
          <span className="ml-auto flex size-6 items-center justify-center rounded-full bg-brand-ink-strong text-white text-xs tabular-nums">
            {quote.count}
          </span>
        ) : null}
      </SheetTrigger>

      <SheetPopup side="right">
        <SheetHeader>
          <SheetTitle>Mi pedido</SheetTitle>
          <SheetDescription>
            Para que sepas cuánto vas a pagar. Descargá el resumen y mostráselo a Séptima en tu
            cita.
          </SheetDescription>
        </SheetHeader>

        <SheetPanel>
          {quote.lines.length === 0 ? (
            <p className="py-10 text-center text-muted-foreground text-sm">
              Todavía no agregaste nada. Usá “Cotizar” en cualquier servicio o producto.
            </p>
          ) : (
            <ul className="divide-y">
              {quote.lines.map((line) => (
                <QuoteRow key={line.id} line={line} />
              ))}
            </ul>
          )}
        </SheetPanel>

        {quote.lines.length > 0 ? (
          <SheetFooter>
            <div className="flex w-full flex-col gap-3">
              <div className="flex items-baseline justify-between">
                <span className="text-muted-foreground text-sm">Total estimado</span>
                <span className="font-semibold text-lg tabular-nums">{formatTotal(total)}</span>
              </div>
              <p className="text-muted-foreground text-xs">{QUOTE_NOTE}</p>
              <div className="flex gap-2">
                <Button variant="ghost" onClick={quote.clear}>
                  Vaciar
                </Button>
                <Button className="flex-1" disabled={busy} onClick={() => void download()}>
                  <Icon name="download" />
                  {busy ? 'Preparando…' : 'Descargar resumen'}
                </Button>
              </div>
            </div>
          </SheetFooter>
        ) : null}
      </SheetPopup>
    </Sheet>
  )
}

function QuoteRow({ line }: { line: QuoteLine }) {
  const quote = useQuote()

  return (
    <li className="flex items-center gap-3 py-4">
      <div className="min-w-0 flex-1">
        <p className="font-medium text-sm">{line.name}</p>
        <p className="text-muted-foreground text-xs">{formatPrice(line.price)}</p>
      </div>
      <div className="flex items-center gap-1">
        <Button
          size="icon-sm"
          variant="outline"
          aria-label={`Quitar uno de ${line.name}`}
          onClick={() => quote.setQuantity(line.id, line.quantity - 1)}
        >
          <Icon name="minus" />
        </Button>
        <span className="w-6 text-center text-sm tabular-nums">{line.quantity}</span>
        <Button
          size="icon-sm"
          variant="outline"
          aria-label={`Agregar uno de ${line.name}`}
          onClick={() => quote.setQuantity(line.id, line.quantity + 1)}
        >
          <Icon name="add" />
        </Button>
      </div>
      <Button
        size="icon-sm"
        variant="ghost"
        aria-label={`Eliminar ${line.name}`}
        onClick={() => quote.remove(line.id)}
      >
        <Icon name="delete" />
      </Button>
    </li>
  )
}
