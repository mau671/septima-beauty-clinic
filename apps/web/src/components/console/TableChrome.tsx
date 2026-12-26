import { ChevronDownIcon, ChevronLeftIcon, ChevronRightIcon, ChevronUpIcon } from 'lucide-react'
import { Button } from '#/components/ui/button.tsx'
import { FrameFooter } from '#/components/ui/frame.tsx'
import { Pagination, PaginationContent, PaginationItem } from '#/components/ui/pagination.tsx'
import {
  Select,
  SelectItem,
  SelectPopup,
  SelectTrigger,
  SelectValue,
} from '#/components/ui/select.tsx'
import { TableHead, TableHeader, TableRow } from '#/components/ui/table.tsx'

/**
 * Las dos piezas que comparten las tablas del panel, sacadas del particle
 * `p-table-4` de coss: la cabecera que ordena y el pie que pagina. Reciben
 * valores ya resueltos y no la tabla, así el mismo código sirve para las dos
 * sin arrastrar un tipo genérico de por medio.
 */

/**
 * Una celda de cabecera. Cuando la columna ordena, el título entero es el
 * blanco: se puede tocar con el dedo y con el teclado, y la flecha dice en qué
 * sentido está ordenada hoy.
 */
export function TableHeadCell({
  canSort,
  sort,
  onToggle,
  width,
  children,
}: {
  canSort: boolean
  sort: false | 'asc' | 'desc'
  onToggle?: (event: unknown) => void
  width?: number
  children: React.ReactNode
}) {
  return (
    <TableHead
      aria-sort={sort === 'asc' ? 'ascending' : sort === 'desc' ? 'descending' : undefined}
      style={width ? { width: `${width}px` } : undefined}
    >
      {canSort ? (
        <div
          className="flex h-full cursor-pointer select-none items-center justify-between gap-2"
          onClick={onToggle}
          onKeyDown={(event) => {
            if (event.key === 'Enter' || event.key === ' ') {
              event.preventDefault()
              onToggle?.(event)
            }
          }}
          role="button"
          tabIndex={0}
        >
          {children}
          {sort === 'asc' ? (
            <ChevronUpIcon aria-hidden="true" className="size-4 shrink-0 opacity-80" />
          ) : null}
          {sort === 'desc' ? (
            <ChevronDownIcon aria-hidden="true" className="size-4 shrink-0 opacity-80" />
          ) : null}
        </div>
      ) : (
        children
      )}
    </TableHead>
  )
}

/** La cabecera de una selección: todo lo de la página, con el estado mezclado. */
export function TableHeadRow({ children }: { children: React.ReactNode }) {
  return (
    <TableHeader>
      <TableRow className="hover:bg-transparent">{children}</TableRow>
    </TableHeader>
  )
}

/**
 * El pie del particle: qué tramo se está viendo, cuántos registros hay en total
 * y los dos botones de página. El texto va en el idioma del panel y no repite
 * el título de arriba.
 */
export function TableRangeFooter({
  noun,
  pageIndex,
  pageSize,
  pageCount,
  rowCount,
  selection,
  onPageChange,
  onPrevious,
  onNext,
}: {
  noun: { one: string; other: string }
  // Lo que la selección de filas deja hacer. Sin selección no se dibuja nada.
  selection?: { label: string; action: React.ReactNode }
  pageIndex: number
  pageSize: number
  pageCount: number
  rowCount: number
  onPageChange: (index: number) => void
  onPrevious: () => void
  onNext: () => void
}) {
  const ranges = Array.from({ length: Math.max(pageCount, 1) }, (_, index) => {
    const start = index * pageSize + 1
    const end = Math.min((index + 1) * pageSize, rowCount)

    return { label: rowCount === 0 ? '0' : `${start}-${end}`, value: index + 1 }
  })

  const nounLabel = rowCount === 1 ? noun.one : noun.other

  return (
    <FrameFooter className="p-2">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 whitespace-nowrap">
          <p className="text-muted-foreground text-sm">Mostrando</p>
          <Select
            items={ranges}
            disabled={rowCount === 0}
            onValueChange={(value) => {
              if (typeof value === 'number') {
                onPageChange(value - 1)
              }
            }}
            value={rowCount === 0 ? 1 : pageIndex + 1}
          >
            <SelectTrigger aria-label="Elegir el tramo" className="w-fit min-w-none" size="sm">
              <SelectValue />
            </SelectTrigger>
            <SelectPopup>
              {ranges.map((range) => (
                <SelectItem key={range.value} value={range.value}>
                  {range.label}
                </SelectItem>
              ))}
            </SelectPopup>
          </Select>
          <p className="text-muted-foreground text-sm">
            de <strong className="font-medium text-foreground tabular-nums">{rowCount}</strong>{' '}
            {nounLabel}
          </p>
          {selection ? (
            <>
              <span aria-hidden="true" className="text-border">
                |
              </span>
              <p className="text-muted-foreground text-sm">{selection.label}</p>
              {selection.action}
            </>
          ) : null}
        </div>

        <Pagination className="justify-end">
          <PaginationContent>
            <PaginationItem>
              <Button
                disabled={rowCount === 0 || pageIndex === 0}
                onClick={onPrevious}
                size="sm"
                variant="outline"
              >
                <ChevronLeftIcon />
                <span className="max-sm:hidden">Anterior</span>
              </Button>
            </PaginationItem>
            <PaginationItem>
              <Button
                disabled={rowCount === 0 || pageIndex >= pageCount - 1}
                onClick={onNext}
                size="sm"
                variant="outline"
              >
                <span className="max-sm:hidden">Siguiente</span>
                <ChevronRightIcon />
              </Button>
            </PaginationItem>
          </PaginationContent>
        </Pagination>
      </div>
    </FrameFooter>
  )
}
