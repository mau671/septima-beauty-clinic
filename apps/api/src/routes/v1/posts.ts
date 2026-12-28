import { Hono } from 'hono'
import type { Context } from 'hono'
import { and, asc, count, desc, eq, gte, isNull, lte, or, sql } from 'drizzle-orm'
import { createDb, post } from '@septima/db'
import {
  CONTENT_STATUS,
  POST_KINDS,
  postCreateSchema,
  postOrderSchema,
  postUpdateSchema,
  todayInCostaRica,
} from '@septima/shared'
import { detectImageType } from '../../lib/image'
import { parseBody, parseFormWithImage, parsePagination } from '../../lib/request'
import { requirePermission } from '../../middleware/session'
import { can } from '../../permissions'
import type { AppEnv } from '../../env'

/** Noticias y preguntas frecuentes. Sin permiso de lectura solo se ve lo publicado y vigente. */
export const posts = new Hono<AppEnv>()

type Period = { startsOn?: string | null; endsOn?: string | null }

function isValidPeriod({ startsOn, endsOn }: Period) {
  return !startsOn || !endsOn || startsOn <= endsOn
}

function visibleToday() {
  const today = todayInCostaRica()

  return and(
    eq(post.status, 'published'),
    or(isNull(post.startsOn), lte(post.startsOn, today)),
    or(isNull(post.endsOn), gte(post.endsOn, today)),
  )
}

function imagePath(key: string) {
  return `posts/${key}`
}

/** Guarda la imagen y devuelve su nombre, o null si el archivo no se admite. */
async function storeImage(c: Context<AppEnv>, image: File) {
  const contentType = await detectImageType(image)

  if (!contentType) {
    return null
  }

  const key = crypto.randomUUID()
  await c.env.BUCKET.put(imagePath(key), image, { httpMetadata: { contentType } })

  return key
}

posts.get('/', async (c) => {
  const db = createDb(c.env.DB)
  const { limit, offset } = parsePagination(c)
  const kind = POST_KINDS.find((value) => value === c.req.query('kind'))
  const status = CONTENT_STATUS.find((value) => value === c.req.query('status'))
  const canReadAll = can(c.get('authz'), c.get('session')?.user.role, { post: ['read'] })
  const filter = and(
    canReadAll ? undefined : visibleToday(),
    kind ? eq(post.kind, kind) : undefined,
    status ? eq(post.status, status) : undefined,
  )

  const [rows, [{ total }]] = await db.batch([
    db
      .select()
      .from(post)
      .where(filter)
      .orderBy(asc(post.position), desc(post.createdAt), desc(sql`rowid`))
      .limit(limit)
      .offset(offset),
    db.select({ total: count() }).from(post).where(filter),
  ])

  return c.json({ data: rows, total, limit, offset })
})

posts.get('/images/:key', async (c) => {
  const image = await c.env.BUCKET.get(imagePath(c.req.param('key')))

  if (!image) {
    return c.json({ error: 'not_found' }, 404)
  }

  return c.body(image.body, 200, {
    'content-type': image.httpMetadata?.contentType ?? 'application/octet-stream',
    'cache-control': 'public, max-age=31536000, immutable',
    'x-content-type-options': 'nosniff',
  })
})

posts.post('/', requirePermission({ post: ['create'] }), async (c) => {
  const form = await parseFormWithImage(c, postCreateSchema)

  if (!form.ok) {
    return form.response
  }

  const { fields, image } = form.data
  const isNews = fields.kind === 'news'

  if (!isValidPeriod(fields)) {
    return c.json({ error: 'invalid_period' }, 400)
  }

  const imageKey = isNews && image ? await storeImage(c, image) : undefined

  if (imageKey === null) {
    return c.json({ error: 'invalid_image' }, 400)
  }

  const [created] = await createDb(c.env.DB)
    .insert(post)
    .values({
      ...fields,
      id: crypto.randomUUID(),
      imageKey,
      startsOn: isNews ? fields.startsOn : null,
      endsOn: isNews ? fields.endsOn : null,
      position: isNews ? 0 : sql`(select coalesce(max(${post.position}), 0) + 1 from ${post})`,
      publishedAt: fields.status === 'published' ? new Date() : null,
    })
    .returning()

  return c.json({ data: created }, 201)
})

posts.put('/order', requirePermission({ post: ['update'] }), async (c) => {
  const body = await parseBody(c, postOrderSchema)

  if (!body.ok) {
    return body.response
  }

  // La lista viaja como un solo JSON, así todas las posiciones cambian en una sola escritura.
  const order = sql`json_each(${JSON.stringify(body.data.ids)})`

  await createDb(c.env.DB)
    .update(post)
    .set({ position: sql`(select key + 1 from ${order} where value = ${post.id})` })
    .where(and(eq(post.kind, 'faq'), sql`${post.id} in (select value from ${order})`))

  return c.body(null, 204)
})

posts.patch('/:id', requirePermission({ post: ['update'] }), async (c) => {
  const form = await parseFormWithImage(c, postUpdateSchema)

  if (!form.ok) {
    return form.response
  }

  const db = createDb(c.env.DB)
  const byId = eq(post.id, c.req.param('id'))
  const [current] = await db.select().from(post).where(byId).limit(1)

  if (!current) {
    return c.json({ error: 'not_found' }, 404)
  }

  const { fields, image } = form.data
  const { removeImage, startsOn, endsOn, ...changes } = fields
  const period = current.kind === 'news' ? { startsOn, endsOn } : {}

  if (
    !isValidPeriod({
      startsOn: startsOn === undefined ? current.startsOn : startsOn,
      endsOn: endsOn === undefined ? current.endsOn : endsOn,
    })
  ) {
    return c.json({ error: 'invalid_period' }, 400)
  }

  const storedKey = current.kind === 'news' && image ? await storeImage(c, image) : undefined

  if (storedKey === null) {
    return c.json({ error: 'invalid_image' }, 400)
  }

  const imageKey = storedKey ?? (removeImage ? null : undefined)
  const isPublishing = changes.status === 'published' && current.status !== 'published'

  const [updated] = await db
    .update(post)
    .set({
      ...changes,
      ...period,
      imageKey,
      publishedAt: isPublishing ? new Date() : undefined,
      updatedAt: new Date(),
    })
    .where(byId)
    .returning()

  if (current.imageKey && imageKey !== undefined) {
    await c.env.BUCKET.delete(imagePath(current.imageKey))
  }

  return c.json({ data: updated })
})
