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
  sortFn_text,
  tableFeatures,
  useTable,
} from '@tanstack/react-table'
import type { ColumnDef } from '@tanstack/react-table'
import type { Role, UserSummary } from '@septima/shared'
import { MoreHorizontalIcon } from 'lucide-react'
import AccountAvatar from '#/components/console/AccountAvatar.tsx'
import { TableHeadCell, TableHeadRow, TableRangeFooter } from '#/components/console/TableChrome.tsx'
import { Badge } from '#/components/ui/badge.tsx'
import { Button } from '#/components/ui/button.tsx'
import { Checkbox } from '#/components/ui/checkbox.tsx'
import { Frame } from '#/components/ui/frame.tsx'
import { Menu, MenuItem, MenuPopup, MenuTrigger } from '#/components/ui/menu.tsx'
import { Table, TableBody, TableCell, TableRow } from '#/components/ui/table.tsx'
import { roleLabel, roleNames, shortDate } from '#/lib/console-copy.ts'

/**
 * Las cuentas del equipo, con el diseño del particle `p-table-4` de coss:
 * tarjeta de filas, cabecera que ordena y pie con el tramo y la página.
 *
 * La selección de filas existe para borrar varias de una vez; el botón vive en
 * el pie, al lado del tramo, y solo aparece cuando hay algo seleccionado.
 */

type UserRow = {
  id: string
  name: string
  email: string
  role: string | null
  banned: boolean
  createdAt: string
}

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
    text: sortFn_text,
  },
})

export default function UsersTable({
  users,
  roles,
  currentUserId,
  canChangeRole,
  canDelete,
  onChangeRole,
  onDelete,
  onDeleteSelection,
}: {
  users: Array<UserSummary>
  roles: Array<Role>
  currentUserId: string
  canChangeRole: boolean
  canDelete: boolean
  onChangeRole: (user: UserSummary) => void
  onDelete: (user: UserSummary) => void
  onDeleteSelection: (ids: Array<string>) => void
}) {
  const rows = useMemo<Array<UserRow>>(
    () =>
      users.map((user) => ({
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role ?? null,
        banned: user.banned === true,
        createdAt: user.createdAt,
      })),
    [users],
  )

  const columns = useMemo<Array<ColumnDef<typeof features, UserRow>>>(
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
              aria-label="Seleccionar todas las cuentas de esta página"
              checked={isAllSelected}
              indeterminate={isSomeSelected && !isAllSelected}
              onCheckedChange={(value) => table.toggleAllPageRowsSelected(!!value)}
            />
          )
        },
        cell: ({ row }) =>
          row.original.id === currentUserId ? null : (
            <Checkbox
              aria-label={`Seleccionar ${row.original.name}`}
              checked={row.getIsSelected()}
              onCheckedChange={(value) => row.toggleSelected(!!value)}
            />
          ),
      },
      {
        accessorKey: 'name',
        header: 'Cuenta',
        size: 260,
        cell: ({ row }) => (
          <div className="flex items-center gap-2">
            <AccountAvatar name={row.original.name} size={24} />
            <span className="font-medium">{row.original.name}</span>
            {row.original.banned ? <Badge variant="error">Suspendida</Badge> : null}
          </div>
        ),
      },
      {
        accessorKey: 'email',
        header: 'Correo',
        size: 240,
        cell: ({ row }) => (
          <div className="font-mono text-muted-foreground">{row.original.email}</div>
        ),
      },
      {
        accessorKey: 'role',
        header: 'Roles',
        size: 220,
        cell: ({ row }) => <RoleBadges role={row.original.role} roles={roles} />,
      },
      {
        accessorKey: 'createdAt',
        header: 'Alta',
        size: 120,
        cell: ({ row }) => (
          <div className="text-muted-foreground tabular-nums">
            {shortDate(row.original.createdAt)}
          </div>
        ),
      },
      {
        id: 'actions',
        size: 44,
        enableSorting: false,
        header: '',
        cell: ({ row }) => {
          const user = users.find((candidate) => candidate.id === row.original.id)

          if (!user || (!canChangeRole && !canDelete)) {
            return null
          }

          const isSelf = user.id === currentUserId

          return (
            <Menu>
              <MenuTrigger
                render={
                  <Button
                    aria-label={`Acciones de ${user.name}`}
                    size="icon-sm"
                    variant="ghost"
                  />
                }
              >
                <MoreHorizontalIcon />
              </MenuTrigger>
              <MenuPopup align="end" className="min-w-44">
                {canChangeRole ? (
                  <MenuItem onClick={() => onChangeRole(user)}>Cambiar rol</MenuItem>
                ) : null}
                {canDelete ? (
                  <MenuItem disabled={isSelf} onClick={() => onDelete(user)} variant="destructive">
                    Eliminar cuenta
                  </MenuItem>
                ) : null}
              </MenuPopup>
            </Menu>
          )
        },
      },
    ],
    [roles, users, currentUserId, canChangeRole, canDelete, onChangeRole, onDelete],
  )

  const table = useTable(
    {
      columns,
      data: rows,
      enableSortingRemoval: false,
      features,
      getRowId: (row) => row.id,
      initialState: {
        pagination: { pageIndex: 0, pageSize: PAGE_SIZE },
        sorting: [{ desc: false, id: 'name' }],
      },
    },
    (state) => ({
      pagination: state.pagination,
      rowSelection: state.rowSelection,
      sorting: state.sorting,
    }),
  )

  // La cuenta de la sesión no se puede borrar, así que no entra en la selección
  // aunque el encabezado marque toda la página.
  const selectedIds = Object.keys(table.state.rowSelection).filter(
    (id) => table.state.rowSelection[id] && id !== currentUserId,
  )

  return (
    <Frame className="w-full">
      <Table className="table-fixed" variant="card">
        <TableHeadRow>
          {table.getHeaderGroups()[0]?.headers.map((header) => {
            const sort = header.column.getIsSorted()

            return (
              <TableHeadCell
                canSort={header.column.getCanSort()}
                key={header.id}
                onToggle={header.column.getToggleSortingHandler()}
                sort={sort}
                width={header.column.getSize()}
              >
                {header.isPlaceholder
                  ? null
                  : flexRender(header.column.columnDef.header, header.getContext())}
              </TableHeadCell>
            )
          })}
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
                Todavía no hay cuentas. Usa “Crear cuenta” para sumar la primera.
              </TableCell>
            </TableRow>
          )}
        </TableBody>
      </Table>
      <TableRangeFooter
        noun={{ one: 'cuenta', other: 'cuentas' }}
        onNext={() => table.nextPage()}
        onPageChange={(index) => table.setPageIndex(index)}
        onPrevious={() => table.previousPage()}
        pageCount={Math.max(table.getPageCount(), 1)}
        pageIndex={table.state.pagination.pageIndex}
        pageSize={PAGE_SIZE}
        rowCount={table.getRowCount()}
        selection={
          canDelete && selectedIds.length > 0
            ? {
                label: `${selectedIds.length} ${selectedIds.length === 1 ? 'seleccionada' : 'seleccionadas'}`,
                action: (
                  <Button
                    onClick={() => onDeleteSelection(selectedIds)}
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

/** Los roles de una cuenta, con el nombre del catálogo y no el identificador. */
function RoleBadges({ role, roles }: { role: string | null; roles: Array<Role> }) {
  const names = roleNames(role)

  if (names.length === 0) {
    return <span className="text-muted-foreground">Sin rol</span>
  }

  return (
    <div className="flex flex-wrap items-center gap-1">
      {names.map((name) => (
        <Badge key={name} variant="outline">
          {roleLabel(roles, name)}
        </Badge>
      ))}
    </div>
  )
}
