import { useMemo } from 'react'
import {
  columnSizingFeature,
  columnVisibilityFeature,
  createPaginatedRowModel,
  createSortedRowModel,
  flexRender,
  rowPaginationFeature,
  rowSelectionFeature,
  rowSortingFeature,
  sortFn_alphanumeric,
  sortFn_basic,
  sortFn_text,
  tableFeatures,
  useTable,
} from '@tanstack/react-table'
import type { ColumnDef } from '@tanstack/react-table'
import type { Role } from '@septima/shared'
import { MoreHorizontalIcon } from 'lucide-react'
import { TableHeadCell, TableHeadRow, TableRangeFooter } from '#/components/console/TableChrome.tsx'
import { Badge } from '#/components/ui/badge.tsx'
import { Button } from '#/components/ui/button.tsx'
import { Checkbox } from '#/components/ui/checkbox.tsx'
import { Frame } from '#/components/ui/frame.tsx'
import { Menu, MenuItem, MenuPopup, MenuTrigger } from '#/components/ui/menu.tsx'
import { Table, TableBody, TableCell, TableRow } from '#/components/ui/table.tsx'
import { permissionCount } from '#/lib/console-copy.ts'

/**
 * Los roles del sistema: qué puede hacer cada uno y quién los edita. Mismo
 * diseño que la tabla de cuentas, el del particle `p-table-4` de coss.
 */

const PAGE_SIZE = 10

const features = tableFeatures({
  columnSizingFeature,
  columnVisibilityFeature,
  rowPaginationFeature,
  paginatedRowModel: createPaginatedRowModel(),
  rowSelectionFeature,
  rowSortingFeature,
  sortedRowModel: createSortedRowModel(),
  sortFns: {
    alphanumeric: sortFn_alphanumeric,
    basic: sortFn_basic,
    text: sortFn_text,
  },
})

export default function RolesTable({
  roles,
  canEdit,
  onEdit,
  onDelete,
  onDeleteSelection,
}: {
  roles: Array<Role>
  canEdit: boolean
  onEdit: (role: Role) => void
  onDelete: (role: Role) => void
  onDeleteSelection: (slugs: Array<string>) => void
}) {
  const columns = useMemo<Array<ColumnDef<typeof features, Role>>>(
    () => [
      {
        id: 'select',
        size: 28,
        enableSorting: false,
        header: ({ table }) => {
          const isAllSelected = table.getIsAllPageRowsSelected()
          const isSomeSelected = table.getIsSomePageRowsSelected()

          return (
            <Checkbox
              aria-label="Seleccionar todos los roles de esta página"
              checked={isAllSelected}
              indeterminate={isSomeSelected && !isAllSelected}
              onCheckedChange={(value) => table.toggleAllPageRowsSelected(!!value)}
            />
          )
        },
        cell: ({ row }) => (
          <Checkbox
            aria-label={`Seleccionar el rol ${row.original.label}`}
            checked={row.getIsSelected()}
            onCheckedChange={(value) => row.toggleSelected(!!value)}
          />
        ),
      },
      {
        accessorKey: 'label',
        header: 'Rol',
        size: 240,
        cell: ({ row }) => (
          <div className="flex items-center gap-2">
            <span className="font-medium">{row.original.label}</span>
            <span className="font-mono text-muted-foreground text-xs">{row.original.slug}</span>
            {row.original.isDefault ? <Badge variant="secondary">Por defecto</Badge> : null}
          </div>
        ),
      },
      {
        accessorKey: 'description',
        header: 'Para qué sirve',
        size: 320,
        enableSorting: false,
        cell: ({ row }) => (
          <div className="truncate text-muted-foreground">
            {row.original.description ?? 'Sin descripción'}
          </div>
        ),
      },
      {
        accessorKey: 'rank',
        header: 'Orden',
        size: 80,
        sortFn: 'basic',
        cell: ({ row }) => (
          <div className="text-muted-foreground tabular-nums">{row.original.rank}</div>
        ),
      },
      {
        id: 'permissions',
        header: 'Permisos',
        size: 100,
        enableSorting: false,
        cell: ({ row }) => (
          <div className="tabular-nums">{permissionCount(row.original)}</div>
        ),
      },
      {
        id: 'actions',
        size: 44,
        enableSorting: false,
        header: '',
        cell: ({ row }) => {
          const role = row.original

          if (!canEdit) {
            return null
          }

          return (
            <Menu>
              <MenuTrigger
                render={
                  <Button
                    aria-label={`Acciones de ${role.label}`}
                    size="icon-sm"
                    variant="ghost"
                  />
                }
              >
                <MoreHorizontalIcon />
              </MenuTrigger>
              <MenuPopup align="end" className="min-w-44">
                <MenuItem onClick={() => onEdit(role)}>Editar rol</MenuItem>
                <MenuItem onClick={() => onDelete(role)} variant="destructive">
                  Eliminar rol
                </MenuItem>
              </MenuPopup>
            </Menu>
          )
        },
      },
    ],
    [canEdit, onEdit, onDelete],
  )

  const table = useTable(
    {
      columns,
      data: roles,
      enableSortingRemoval: false,
      features,
      getRowId: (row) => row.slug,
      initialState: {
        pagination: { pageIndex: 0, pageSize: PAGE_SIZE },
        sorting: [{ desc: false, id: 'rank' }],
      },
    },
    (state) => ({
      pagination: state.pagination,
      rowSelection: state.rowSelection,
      sorting: state.sorting,
    }),
  )

  const selectedSlugs = Object.keys(table.state.rowSelection).filter(
    (slug) => table.state.rowSelection[slug],
  )

  return (
    <Frame className="w-full">
      <Table className="table-fixed" variant="card">
        <TableHeadRow>
          {table.getHeaderGroups()[0]?.headers.map((header) => (
            <TableHeadCell
              canSort={header.column.getCanSort()}
              key={header.id}
              onToggle={header.column.getToggleSortingHandler()}
              sort={header.column.getIsSorted()}
              width={header.column.getSize()}
            >
              {header.isPlaceholder
                ? null
                : flexRender(header.column.columnDef.header, header.getContext())}
            </TableHeadCell>
          ))}
        </TableHeadRow>
        <TableBody>
          {table.getRowModel().rows.length > 0 ? (
            table.getRowModel().rows.map((row) => (
              <TableRow data-state={row.getIsSelected() ? 'selected' : undefined} key={row.id}>
                {row.getVisibleCells().map((cell) => (
                  <TableCell key={cell.id}>
                    {flexRender(cell.column.columnDef.cell, cell.getContext())}
                  </TableCell>
                ))}
              </TableRow>
            ))
          ) : (
            <TableRow>
              <TableCell className="h-24 text-center" colSpan={columns.length}>
                Todavía no hay roles. Usa “Crear rol” para sumar el primero.
              </TableCell>
            </TableRow>
          )}
        </TableBody>
      </Table>
      <TableRangeFooter
        noun={{ one: 'rol', other: 'roles' }}
        onNext={() => table.nextPage()}
        onPageChange={(index) => table.setPageIndex(index)}
        onPrevious={() => table.previousPage()}
        pageCount={Math.max(table.getPageCount(), 1)}
        pageIndex={table.state.pagination.pageIndex}
        pageSize={PAGE_SIZE}
        rowCount={table.getRowCount()}
        selection={
          canEdit && selectedSlugs.length > 0
            ? {
                label: `${selectedSlugs.length} ${selectedSlugs.length === 1 ? 'seleccionado' : 'seleccionados'}`,
                action: (
                  <Button
                    onClick={() => onDeleteSelection(selectedSlugs)}
                    size="xs"
                    variant="destructive-outline"
                  >
                    Eliminar
                  </Button>
                ),
              }
            : undefined
        }
      />
    </Frame>
  )
}
