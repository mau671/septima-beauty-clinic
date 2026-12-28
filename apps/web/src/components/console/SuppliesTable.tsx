import type { Supplier, Supply } from '@septima/shared'
import { TableHeadCell, TableHeadRow, TableRangeFooter } from '#/components/console/TableChrome.tsx'
import { Badge } from '#/components/ui/badge.tsx'
import { Button } from '#/components/ui/button.tsx'
import { Frame } from '#/components/ui/frame.tsx'
import { Table, TableBody, TableCell, TableRow } from '#/components/ui/table.tsx'
import { formatQuantity } from '#/lib/console-copy.ts'
import { SUPPLIES_PAGE_SIZE } from '#/lib/console.ts'
import { cn } from '#/lib/utils.ts'

const COLUMNS = [
  { title: 'Insumo', width: 180 },
  { title: 'Proveedor', width: 130 },
  { title: 'Existencia', width: 110 },
  { title: 'Stock mínimo', width: 110 },
  { title: 'Estado', width: 110 },
]

function supplyStatus({ active, stock, minStock }: Supply) {
  if (!active) {
    return { label: 'Inactivo', color: 'bg-brand-beige' }
  }

  return stock <= minStock
    ? { label: 'Stock bajo', color: 'bg-brand-gold-light' }
    : { label: 'Suficiente', color: 'bg-brand-mint' }
}

export default function SuppliesTable({
  supplies,
  suppliers,
  total,
  page,
  emptyText,
  onOpen,
  onPageChange,
}: {
  supplies: Array<Supply>
  suppliers: Array<Supplier>
  total: number
  page: number
  emptyText: string
  onOpen: (supply: Supply) => void
  onPageChange: (page: number) => void
}) {
  const supplierNames = new Map(suppliers.map(({ id, name }) => [id, name]))

  return (
    <Frame className="w-full bg-brand-beige/40">
      <Table className="table-fixed" variant="card">
        <TableHeadRow>
          {COLUMNS.map((column) => (
            <TableHeadCell canSort={false} key={column.title} sort={false} width={column.width}>
              {column.title}
            </TableHeadCell>
          ))}
        </TableHeadRow>
        <TableBody>
          {supplies.map((supply) => {
            const status = supplyStatus(supply)

            return (
              <TableRow key={supply.id}>
                <TableCell>
                  <Button
                    className="max-w-full px-0 hover:text-brand-gold-dark dark:hover:text-brand-gold-light"
                    onClick={() => onOpen(supply)}
                    size="sm"
                    variant="link"
                  >
                    <span className="truncate">{supply.name}</span>
                  </Button>
                  {supply.brand ? (
                    <p className="truncate text-muted-foreground text-xs">{supply.brand}</p>
                  ) : null}
                </TableCell>
                <TableCell className="truncate text-muted-foreground">
                  {supplierNames.get(supply.supplierId ?? '') ?? 'Sin proveedor'}
                </TableCell>
                <TableCell className="truncate tabular-nums">
                  {formatQuantity(supply.stock, supply.unit)}
                </TableCell>
                <TableCell className="truncate text-muted-foreground tabular-nums">
                  {formatQuantity(supply.minStock, supply.unit)}
                </TableCell>
                <TableCell>
                  <Badge className={cn('text-brand-ink', status.color)} size="lg">
                    {status.label}
                  </Badge>
                </TableCell>
              </TableRow>
            )
          })}
          {supplies.length === 0 ? (
            <TableRow>
              <TableCell className="h-24 text-center" colSpan={COLUMNS.length}>
                {emptyText}
              </TableCell>
            </TableRow>
          ) : null}
        </TableBody>
      </Table>
      <TableRangeFooter
        noun={{ one: 'insumo', other: 'insumos' }}
        onNext={() => onPageChange(page + 1)}
        onPageChange={(index) => onPageChange(index + 1)}
        onPrevious={() => onPageChange(page - 1)}
        pageCount={Math.max(Math.ceil(total / SUPPLIES_PAGE_SIZE), 1)}
        pageIndex={page - 1}
        pageSize={SUPPLIES_PAGE_SIZE}
        rowCount={total}
      />
    </Frame>
  )
}
