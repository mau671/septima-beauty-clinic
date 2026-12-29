import { Hono } from 'hono'
import { desc, eq } from 'drizzle-orm'
import type { SQL } from 'drizzle-orm'
import { createDb, review } from '@septima/db'
import { REVIEW_STATUS, reviewCreateSchema, reviewModerateSchema } from '@septima/shared'
import { parseBody, parsePagination } from '../../lib/request'
import { requirePermission } from '../../middleware/session'
import { can } from '../../permissions'
import type { AppEnv } from '../../env'

/** `?status=` aceptado solo si es un estado conocido. */
function parseReviewStatus(value: string | undefined) {
  return REVIEW_STATUS.find((status) => status === value)
}

/** Lo que ve quien no modera: el correo de la autora no se publica. */
function withoutEmail({ authorEmail: _authorEmail, ...row }: typeof review.$inferSelect) {
  return row
}

/**
 * Reseñas. Leer es público: la landing muestra solo las aprobadas. Escribir
 * requiere sesión, y moderar es de la propietaria y las colaboradoras. La
 * misma ruta cambia de contenido según el rol.
 */
export const reviews = new Hono<AppEnv>()

reviews.get('/', async (c) => {
  const db = createDb(c.env.DB)
  const { limit, offset } = parsePagination(c)
  const moderates = can(c.get('authz'), c.get('session')?.user.role, { review: ['moderate'] })
  const requested = parseReviewStatus(c.req.query('status'))

  let filter: SQL | undefined

  if (moderates) {
    filter = requested ? eq(review.status, requested) : undefined
  } else {
    filter = eq(review.status, 'approved')
  }

  const rows = await db
    .select()
    .from(review)
    .where(filter)
    .orderBy(desc(review.createdAt))
    .limit(limit)
    .offset(offset)

  return c.json({ data: moderates ? rows : rows.map(withoutEmail), limit, offset })
})

reviews.get('/:id', async (c) => {
  const db = createDb(c.env.DB)
  const moderates = can(c.get('authz'), c.get('session')?.user.role, { review: ['moderate'] })

  const [row] = await db
    .select()
    .from(review)
    .where(eq(review.id, c.req.param('id')))
    .limit(1)

  if (!row || (!moderates && row.status !== 'approved')) {
    return c.json({ error: 'not_found' }, 404)
  }

  return c.json({ data: moderates ? row : withoutEmail(row) })
})

reviews.post('/', requirePermission({ review: ['submit'] }), async (c) => {
  const body = await parseBody(c, reviewCreateSchema)

  if (!body.ok) {
    return body.response
  }

  const db = createDb(c.env.DB)
  const [created] = await db
    .insert(review)
    .values({
      id: crypto.randomUUID(),
      ...body.data,
      // Nace pendiente: la moderación decide si se publica.
      publishedAt: null,
    })
    .returning()

  return c.json({ data: created }, 201)
})

reviews.patch('/:id', requirePermission({ review: ['moderate'] }), async (c) => {
  const body = await parseBody(c, reviewModerateSchema)

  if (!body.ok) {
    return body.response
  }

  const db = createDb(c.env.DB)
  const [updated] = await db
    .update(review)
    .set({
      status: body.data.status,
      updatedAt: new Date(),
      publishedAt: body.data.status === 'approved' ? new Date() : null,
    })
    .where(eq(review.id, c.req.param('id')))
    .returning()

  if (!updated) {
    return c.json({ error: 'not_found' }, 404)
  }

  return c.json({ data: updated })
})

reviews.delete('/:id', requirePermission({ review: ['delete'] }), async (c) => {
  const db = createDb(c.env.DB)

  const [deleted] = await db
    .delete(review)
    .where(eq(review.id, c.req.param('id')))
    .returning()

  if (!deleted) {
    return c.json({ error: 'not_found' }, 404)
  }

  return c.body(null, 204)
})
