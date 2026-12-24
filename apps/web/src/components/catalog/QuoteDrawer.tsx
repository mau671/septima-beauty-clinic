import { useState } from 'react'
import { Icon } from '#/components/Icon.tsx'
import { Button } from '#/components/ui/button.tsx'
import {
  Drawer,
  DrawerClose,
  DrawerFooter,
  DrawerHeader,
  DrawerPanel,
  DrawerPopup,
  DrawerTitle,
  DrawerTrigger,
} from '#/components/ui/drawer.tsx'
import { useClinic } from '#/lib/clinic.ts'
import { cn } from '#/lib/utils.ts'
import { formatPrice } from '#/lib/format.ts'
import { quoteTotal, useQuote } from './quote'
import { downloadQuotePdf } from './quote-pdf'
import type { QuoteLine } from './quote'

// Con un solo ítem sin precio el total no se puede dar: mostrarlo sería mentir.
function formatTotal(lines: Array<QuoteLine>): string {
  const unknown = lines.some((line) => line.price === null)

  return unknown ? 'A confirmar' : formatPrice(quoteTotal(lines))
}

/**
 * El pedido flota sobre el catálogo en vez de empujarlo: es un panel de coss
 * (Drawer en variante inset, la que la librería recomienda para paneles
 * laterales) y no un Sheet.
 */
export function QuoteDrawer() {
  const quote = useQuote()
  const clinic = useClinic()
  const [open, setOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const empty = quote.lines.length === 0

  async function download() {
    setBusy(true)

    try {
      await downloadQuotePdf(quote.lines, clinic)
    } finally {
      setBusy(false)
    }
  }

  return (
    <Drawer open={open} onOpenChange={setOpen} position="right">
      <DrawerTrigger
        render={
          <Button
            size="lg"
            className="w-full rounded-full border-transparent bg-brand-gold-light pr-3 pl-4 text-brand-ink-strong shadow-[0_10px_30px_-18px] shadow-brand-gold/60 hover:bg-brand-beige"
            aria-label={`Tu pedido, ${quote.count} ${quote.count === 1 ? 'artículo' : 'artículos'}`}
          />
        }
      >
        <Icon name="bag" />
        Tu pedido
        {quote.count > 0 ? (
          <span className="ml-auto flex size-6 items-center justify-center rounded-full bg-brand-ink-strong text-white text-xs tabular-nums">
            {quote.count}
          </span>
        ) : null}
      </DrawerTrigger>

      {/* Vacío, el panel se encoge al contenido en vez de dejar un hueco, y el
          título se centra para que la tarjeta chica no quede desbalanceada. */}
      <DrawerPopup variant="inset" className={empty ? 'h-auto self-center' : undefined}>
        <DrawerHeader className={cn('relative', empty && 'items-center text-center')}>
          <DrawerTitle>Tu pedido</DrawerTitle>
          <DrawerClose
            aria-label="Cerrar"
            render={
              <Button
                size="icon-sm"
                variant="ghost"
                className="absolute end-3 top-3 rounded-full"
              />
            }
          >
            <Icon name="close" />
          </DrawerClose>
        </DrawerHeader>

        <DrawerPanel>
          {empty ? (
            <div className="flex flex-col items-center gap-2 py-12 text-center">
              <Icon name="bag" className="size-6 text-muted-foreground/60" />
              <p className="max-w-[15rem] text-pretty text-muted-foreground text-sm">
                Todavía no agregaste nada. Usá el + de cada servicio o producto.
              </p>
            </div>
          ) : (
            <>
              <ul className="divide-y">
                {quote.lines.map((line) => (
                  <QuoteRow key={line.id} line={line} />
                ))}
              </ul>
              <div className="mt-2 flex justify-end">
                <Button size="sm" variant="ghost" onClick={quote.clear}>
                  Vaciar pedido
                </Button>
              </div>
            </>
          )}
        </DrawerPanel>

        {quote.lines.length > 0 ? (
          <DrawerFooter>
            <div className="flex w-full flex-col gap-3">
              <div className="flex items-baseline justify-between">
                <span className="text-muted-foreground text-sm">Total</span>
                <span className="font-semibold text-lg tabular-nums">
                  {formatTotal(quote.lines)}
                </span>
              </div>
              <Button className="w-full" disabled={busy} onClick={() => void download()}>
                <Icon name="download" />
                {busy ? 'Preparando…' : 'Descargar cotización'}
              </Button>
            </div>
          </DrawerFooter>
        ) : null}
      </DrawerPopup>
    </Drawer>
  )
}

function QuoteRow({ line }: { line: QuoteLine }) {
  const quote = useQuote()
  const max = line.maxQuantity ?? 1

  return (
    <li className="flex items-center gap-3 py-4">
      <div className="min-w-0 flex-1">
        <p className="font-medium text-sm">{line.name}</p>
        {line.price === null ? null : (
          <p className="text-muted-foreground text-xs">{formatPrice(line.price)}</p>
        )}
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
          disabled={line.quantity >= max}
          onClick={() => quote.setQuantity(line.id, line.quantity + 1)}
        >
          <Icon name="add" />
        </Button>
      </div>
      <Button
        size="icon-sm"
        variant="ghost"
        aria-label={`Quitar ${line.name} del pedido`}
        onClick={() => quote.remove(line.id)}
      >
        <Icon name="delete" />
      </Button>
    </li>
  )
}
