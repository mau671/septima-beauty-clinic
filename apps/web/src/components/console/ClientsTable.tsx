import type { Client } from '@septima/shared'
import { TableHeadCell, TableHeadRow, TableRangeFooter } from '#/components/console/TableChrome.tsx'
import { Badge } from '#/components/ui/badge.tsx'
import { Button } from '#/components/ui/button.tsx'
import { Frame } from '#/components/ui/frame.tsx'
import { Table, TableBody, TableCell, TableRow } from '#/components/ui/table.tsx'
import { shortDate } from '#/lib/console-copy.ts'
import { CLIENTS_PAGE_SIZE } from '#/lib/console.ts'
import { cn } from '#/lib/utils.ts'

const COLUMNS = [
  { title: 'Clienta', width: 200 },
  { title: 'Teléfono', width: 110 },
  { title: 'Correo', width: 220 },
  { title: 'Consentimiento', width: 130 },
]

export default function ClientsTable({
  clients,
  total,
  page,
  emptyText,
  onOpen,
  onPageChange,
}: {
  clients: Array<Client>
  total: number
  page: number
  emptyText: string
  onOpen: (client: Client) => void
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
          {clients.length > 0 ? (
            clients.map((client) => (
              <TableRow key={client.id}>
                <TableCell>
                  <Button
                    className="max-w-full px-0 hover:text-brand-gold-dark dark:hover:text-brand-gold-light"
                    onClick={() => onOpen(client)}
                    size="sm"
                    variant="link"
                  >
                    <span className="truncate">{client.fullName}</span>
                  </Button>
                </TableCell>
                <TableCell className="tabular-nums">{client.phone ?? '—'}</TableCell>
                <TableCell className="truncate text-muted-foreground">
                  {client.email ?? '—'}
                </TableCell>
                <TableCell className="tabular-nums">
                  <Badge
                    className={cn(
                      'text-brand-ink',
                      client.consentAt ? 'bg-brand-mint' : 'bg-brand-gold-light',
                    )}
                    size="lg"
                  >
                    {client.consentAt ? shortDate(client.consentAt) : 'Sin registrar'}
                  </Badge>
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
        noun={{ one: 'clienta', other: 'clientas' }}
        onNext={() => onPageChange(page + 1)}
        onPageChange={(index) => onPageChange(index + 1)}
        onPrevious={() => onPageChange(page - 1)}
        pageCount={Math.max(Math.ceil(total / CLIENTS_PAGE_SIZE), 1)}
        pageIndex={page - 1}
        pageSize={CLIENTS_PAGE_SIZE}
        rowCount={total}
      />
    </Frame>
  )
}
