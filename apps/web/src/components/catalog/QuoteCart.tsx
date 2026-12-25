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
import {
  NumberField,
  NumberFieldDecrement,
  NumberFieldGroup,
  NumberFieldIncrement,
  NumberFieldInput,
} from '#/components/ui/number-field.tsx'
import { useClinic } from '#/lib/clinic.ts'
import { formatPrice } from '#/lib/format.ts'
import { quoteTotal, useQuote } from './quote'
import { downloadQuotePdf } from './quote-pdf'
import type { QuoteLine } from './quote'

// Con un solo ítem sin precio el total no se puede dar: mostrarlo sería mentir.
function formatTotal(lines: Array<QuoteLine>): string {
  const unknown = lines.some((line) => line.price === null)

  return unknown ? 'A confirmar' : formatPrice(quoteTotal(lines))
}

function countLabel(count: number): string {
  return `Tu pedido, ${count} ${count === 1 ? 'artículo' : 'artículos'}`
}

/**
 * El pedido del catálogo. En escritorio es una tarjeta fija a la derecha de la
 * lista: se ve mientras se sigue mirando el catálogo, sin panel que abrir ni
 * cerrar. En pantallas angostas no cabe una tercera columna, así que el pedido
 * se guarda detrás de un botón flotante y sube desde abajo.
 */
export function QuoteCart() {
  const quote = useQuote()
  const [open, setOpen] = useState(false)
  const empty = quote.lines.length === 0

  return (
    <Drawer onOpenChange={setOpen} open={open} position="bottom">
      {/* El disparador lo esconde el ancho de la pantalla, no el JavaScript: así
          el botón ya viene en el HTML y no aparece de golpe cuando hidrata. Se
          aparta de la barra de gestos y del borde. */}
      <DrawerTrigger
        render={
          <Button
            className="fixed end-4 bottom-[calc(--spacing(4)+env(safe-area-inset-bottom,0px))] z-40 size-14 rounded-full border-transparent bg-brand-gold-light text-brand-ink-strong shadow-[0_10px_30px_-18px] shadow-brand-gold/60 hover:bg-brand-beige sm:size-14 xl:hidden"
            size="icon-xl"
            aria-label={countLabel(quote.count)}
          />
        }
      >
        <Icon name="bag" className="size-6" />
        {quote.count > 0 ? (
          <span className="absolute -end-1 -top-1 flex size-5 items-center justify-center rounded-full bg-brand-ink-strong text-[0.65rem] text-white tabular-nums">
            {quote.count}
          </span>
        ) : null}
      </DrawerTrigger>

      <DrawerPopup position="bottom" showBar>
        <DrawerHeader className="relative">
          <DrawerTitle>Tu pedido</DrawerTitle>
          <DrawerClose
            aria-label="Cerrar"
            render={
              <Button size="icon-sm" variant="ghost" className="absolute end-3 top-3 rounded-full" />
            }
          >
            <Icon name="close" />
          </DrawerClose>
        </DrawerHeader>

        <DrawerPanel>
          {empty ? (
            <div className="flex flex-col items-center gap-2 py-10 text-center">
              <Icon name="bag" className="size-6 text-muted-foreground/60" />
              <p className="max-w-[15rem] text-pretty text-muted-foreground text-sm">
                Todavía no agregaste nada. Usa el + de cada servicio o producto.
              </p>
            </div>
          ) : (
            <>
              <QuoteRows />
              <div className="flex justify-end">
                <Button size="sm" variant="ghost" onClick={quote.clear}>
                  Vaciar pedido
                </Button>
              </div>
            </>
          )}
        </DrawerPanel>

        {empty ? null : (
          <DrawerFooter>
            <div className="flex w-full flex-col gap-3">
              <QuoteTotal />
              <DownloadButton className="w-full" />
            </div>
          </DrawerFooter>
        )}
      </DrawerPopup>
    </Drawer>
  )
}

/**
 * La columna del pedido en escritorio: ocupa el alto de la ventana, con la
 * línea que la separa de la lista y sin tarjeta alrededor. Vacía no se dibuja,
 * para no dejar una caja vacía al lado del catálogo.
 */
export function QuotePanel() {
  const quote = useQuote()

  // La columna se reserva aunque esté vacía: si apareciera con el primer ítem,
  // la lista cambiaría de ancho de golpe.
  if (quote.lines.length === 0) {
    return <div aria-hidden="true" className="hidden xl:block" />
  }

  return (
    <section
      aria-labelledby="quote-title"
      className="hidden xl:sticky xl:top-24 xl:flex xl:min-h-[26rem] xl:max-h-[calc(100dvh-7rem)] xl:flex-col xl:gap-5 xl:self-start xl:border-border xl:border-s xl:ps-6"
    >
      <div className="flex items-center justify-between gap-2">
        <h2 className="font-medium" id="quote-title">
          Tu pedido
        </h2>
        <Button size="xs" variant="ghost" onClick={quote.clear}>
          Vaciar pedido
        </Button>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto">
        <QuoteRows />
      </div>

      <div className="flex flex-col gap-3 border-t pt-4">
        <QuoteTotal />
        <DownloadButton className="w-full" />
      </div>
    </section>
  )
}

function QuoteRows() {
  const quote = useQuote()

  return (
    <ul className="divide-y divide-border/70">
      {quote.lines.map((line) => (
        <QuoteRow key={line.id} line={line} />
      ))}
    </ul>
  )
}

function QuoteTotal() {
  const quote = useQuote()

  return (
    <div className="flex items-baseline justify-between">
      <span className="text-muted-foreground text-sm">Total</span>
      <span className="font-semibold text-lg tabular-nums">{formatTotal(quote.lines)}</span>
    </div>
  )
}

function DownloadButton({ className }: { className?: string }) {
  const quote = useQuote()
  const clinic = useClinic()
  const [busy, setBusy] = useState(false)

  async function download() {
    setBusy(true)

    try {
      await downloadQuotePdf(quote.lines, clinic)
    } finally {
      setBusy(false)
    }
  }

  return (
    <Button className={className} disabled={busy} onClick={() => void download()}>
      <Icon name="download" />
      {busy ? 'Preparando…' : 'Descargar cotización'}
    </Button>
  )
}

// El nombre ocupa su propio renglón y abajo van el precio y la cantidad: así el
// nombre no se parte por los controles. Bajar a cero saca el ítem del pedido.
function QuoteRow({ line }: { line: QuoteLine }) {
  const quote = useQuote()
  const max = line.maxQuantity ?? 1

  return (
    <li className="flex flex-col gap-1.5 py-3">
      <p className="text-pretty font-medium text-sm">{line.name}</p>
      <div className="flex items-center justify-between gap-3">
        <span className="text-sm tabular-nums">
          {line.price === null ? 'A confirmar' : formatPrice(line.price)}
        </span>
        <NumberField
          className="w-28"
          max={max}
          min={0}
          size="sm"
          value={line.quantity}
          onValueChange={(value) => {
            if (value !== null) {
              quote.setQuantity(line.id, value)
            }
          }}
        >
          <NumberFieldGroup>
            <NumberFieldDecrement aria-label={`Quitar uno de ${line.name}`} />
            <NumberFieldInput aria-label={`Cantidad de ${line.name}`} />
            <NumberFieldIncrement aria-label={`Agregar uno de ${line.name}`} />
          </NumberFieldGroup>
        </NumberField>
      </div>
    </li>
  )
}
