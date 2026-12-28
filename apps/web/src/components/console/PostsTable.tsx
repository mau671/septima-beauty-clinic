import type { Post } from '@septima/shared'
import { TableHeadCell, TableHeadRow, TableRangeFooter } from '#/components/console/TableChrome.tsx'
import { Badge } from '#/components/ui/badge.tsx'
import { Button } from '#/components/ui/button.tsx'
import { Frame } from '#/components/ui/frame.tsx'
import { Table, TableBody, TableCell, TableRow } from '#/components/ui/table.tsx'
import { POST_KIND_LABELS, POST_STATUS } from '#/lib/console-copy.ts'
import { POSTS_PAGE_SIZE } from '#/lib/console.ts'
import { formatDay } from '#/lib/format.ts'
import { cn } from '#/lib/utils.ts'

const COLUMNS = [
  { title: 'Título', width: 190 },
  { title: 'Tipo', width: 150 },
  { title: 'Estado', width: 110 },
  { title: 'Vigencia', width: 190 },
]

function periodLabel({ kind, startsOn, endsOn }: Post) {
  if (kind === 'faq') {
    return '—'
  }

  if (startsOn && endsOn) {
    return `${formatDay(startsOn)} al ${formatDay(endsOn)}`
  }

  if (startsOn) {
    return `Desde el ${formatDay(startsOn)}`
  }

  return endsOn ? `Hasta el ${formatDay(endsOn)}` : 'Sin límite'
}

export default function PostsTable({
  posts,
  total,
  page,
  onOpen,
  onPageChange,
}: {
  posts: Array<Post>
  total: number
  page: number
  onOpen: (post: Post) => void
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
          {posts.map((post) => (
            <TableRow key={post.id}>
              <TableCell>
                <Button
                  className="max-w-full px-0 hover:text-brand-gold-dark dark:hover:text-brand-gold-light"
                  onClick={() => onOpen(post)}
                  size="sm"
                  variant="link"
                >
                  <span className="truncate">{post.title}</span>
                </Button>
              </TableCell>
              <TableCell className="truncate">{POST_KIND_LABELS[post.kind]}</TableCell>
              <TableCell>
                <Badge className={cn('text-brand-ink', POST_STATUS[post.status].color)} size="lg">
                  {POST_STATUS[post.status].label}
                </Badge>
              </TableCell>
              <TableCell className="truncate text-muted-foreground">{periodLabel(post)}</TableCell>
            </TableRow>
          ))}
          {posts.length === 0 ? (
            <TableRow>
              <TableCell className="h-24 text-center" colSpan={COLUMNS.length}>
                No hay publicaciones que mostrar.
              </TableCell>
            </TableRow>
          ) : null}
        </TableBody>
      </Table>
      <TableRangeFooter
        noun={{ one: 'elemento', other: 'elementos' }}
        onNext={() => onPageChange(page + 1)}
        onPageChange={(index) => onPageChange(index + 1)}
        onPrevious={() => onPageChange(page - 1)}
        pageCount={Math.max(Math.ceil(total / POSTS_PAGE_SIZE), 1)}
        pageIndex={page - 1}
        pageSize={POSTS_PAGE_SIZE}
        rowCount={total}
      />
    </Frame>
  )
}
