import type { AppointmentRow, PaymentRow } from '@septima/shared'
import { TableHeadCell, TableHeadRow, TableRangeFooter } from '#/components/console/TableChrome.tsx'
import { Button } from '#/components/ui/button.tsx'
import { Frame } from '#/components/ui/frame.tsx'
import { Table, TableBody, TableCell, TableRow } from '#/components/ui/table.tsx'
import { shortDate } from '#/lib/console-copy.ts'
import { formatPrice } from '#/lib/format.ts'
import { PAYMENT_METHOD_LABELS, lineLabel } from '#/lib/payments.ts'
import { cn } from '#/lib/utils.ts'

const COLUMNS = [
  { title: 'Fecha', width: 110 },
  { title: 'Medio de pago', width: 150 },
  { title: 'Detalle', width: 340 },
  { title: 'Registró', width: 140 },
  { title: 'Total', width: 110 },
  { title: 'Acciones', width: 120 },
]

/**
 * Los cobros del periodo, del más nuevo al más viejo, con sus líneas a la vista.
 * Un cobro anulado se apaga pero sigue en su lugar: el historial no se poda, y
 * el motivo queda escrito en la misma fila.
 */
export default function PaymentsTable({
  payments,
  appointments,
  total,
  page,
  pageSize,
  emptyText,
  canVoid,
  onVoid,
  onPageChange,
}: {
  payments: ReadonlyArray<PaymentRow>
  appointments: ReadonlyMap<string, AppointmentRow>
  total: number
  page: number
  pageSize: number
  emptyText: string
  canVoid: boolean
  onVoid: (payment: PaymentRow) => void
  onPageChange: (page: number) => void
}) {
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
          {payments.length > 0 ? (
            payments.map((payment) => (
              <TableRow className={cn(payment.voidedAt && 'opacity-60')} key={payment.id}>
                <TableCell className="align-top tabular-nums">
                  {shortDate(payment.paidAt)}
                </TableCell>
                <TableCell className="align-top">
                  <span className="block">{PAYMENT_METHOD_LABELS[payment.method]}</span>
                  {payment.reference ? (
                    <span className="block truncate text-muted-foreground text-sm">
                      {payment.reference}
                    </span>
                  ) : null}
                </TableCell>
                <TableCell className="align-top">
                  <ul className="grid list-none gap-1 p-0">
                    {payment.lines.map((line) => (
                      <li className="flex items-baseline justify-between gap-3" key={line.id}>
                        <span className="min-w-0 truncate">{lineLabel(line, appointments)}</span>
                        <span className="shrink-0 text-muted-foreground tabular-nums">
                          {formatPrice(line.amountCents / 100)}
                        </span>
                      </li>
                    ))}
                  </ul>
                  {payment.notes ? (
                    <p className="mt-2 text-muted-foreground text-sm">{payment.notes}</p>
                  ) : null}
                  {payment.voidedAt ? (
                    <p className="mt-2 text-sm">
                      Anulado el {shortDate(payment.voidedAt)}
                      {payment.voidedReason ? `: ${payment.voidedReason}` : ''}
                    </p>
                  ) : null}
                </TableCell>
                <TableCell className="align-top">
                  <span className="block truncate text-muted-foreground">
                    {payment.takenByName}
                  </span>
                </TableCell>
                <TableCell
                  className={cn(
                    'align-top font-medium tabular-nums',
                    payment.voidedAt && 'line-through',
                  )}
                >
                  {formatPrice(payment.totalCents / 100)}
                </TableCell>
                <TableCell className="align-top text-end">
                  {canVoid && !payment.voidedAt ? (
                    <Button onClick={() => onVoid(payment)} size="sm" type="button" variant="ghost">
                      Anular cobro
                    </Button>
                  ) : null}
                </TableCell>
              </TableRow>
            ))
          ) : (
            <TableRow>
              <TableCell className="h-24 text-center" colSpan={COLUMNS.length}>
                {emptyText}
              </TableCell>
            </TableRow>
          )}
        </TableBody>
      </Table>
      <TableRangeFooter
        noun={{ one: 'cobro', other: 'cobros' }}
        onNext={() => onPageChange(page + 1)}
        onPageChange={(index) => onPageChange(index + 1)}
        onPrevious={() => onPageChange(page - 1)}
        pageCount={Math.max(Math.ceil(total / pageSize), 1)}
        pageIndex={page - 1}
        pageSize={pageSize}
        rowCount={total}
      />
    </Frame>
  )
}
