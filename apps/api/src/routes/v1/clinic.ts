import { Hono } from 'hono'
import { eq } from 'drizzle-orm'
import { clinic as clinicTable, createDb } from '@septima/db'
import type { Database } from '@septima/db'
import { homeContentSchema, richTextFromPlainText, richTextToPlainText } from '@septima/shared'
import type { HomeContent } from '@septima/shared'
import { serveImage, storeImage } from '../../lib/image'
import { parseBody } from '../../lib/request'
import { requirePermission } from '../../middleware/session'
import type { AppEnv } from '../../env'

/** Los textos y las fotos de la portada. Cualquiera los lee; los cambia quien edita el contenido. */
export const clinic = new Hono<AppEnv>()

const CLINIC_ID = 'clinic'
const IMAGE_FOLDER = 'clinic'

async function findContent(db: Database): Promise<HomeContent | null> {
  const [row] = await db
    .select({
      slogan: clinicTable.slogan,
      mission: clinicTable.mission,
      vision: clinicTable.vision,
      sloganDoc: clinicTable.sloganDoc,
      missionDoc: clinicTable.missionDoc,
      visionDoc: clinicTable.visionDoc,
      heroPhotos: clinicTable.heroPhotos,
    })
    .from(clinicTable)
    .where(eq(clinicTable.id, CLINIC_ID))
    .limit(1)

  if (!row) {
    return null
  }

  // Lo guardado antes de tener formato solo tiene el texto.
  return {
    sloganDoc: row.sloganDoc ?? richTextFromPlainText(row.slogan),
    missionDoc: row.missionDoc ?? richTextFromPlainText(row.mission),
    visionDoc: row.visionDoc ?? richTextFromPlainText(row.vision),
    heroPhotos: row.heroPhotos,
  }
}

clinic.get('/', async (c) => c.json({ data: await findContent(createDb(c.env.DB)) }))

clinic.get('/images/:key', (c) => serveImage(c, IMAGE_FOLDER))

clinic.post('/images', requirePermission({ post: ['update'] }), async (c) => {
  const image = await c.req
    .formData()
    .then((form) => form.get('image'))
    .catch(() => null)
  const imageKey =
    image && typeof image !== 'string' ? await storeImage(c.env.BUCKET, IMAGE_FOLDER, image) : null

  return imageKey ? c.json({ data: { imageKey } }, 201) : c.json({ error: 'invalid_image' }, 400)
})

clinic.put('/', requirePermission({ post: ['update'] }), async (c) => {
  const session = c.get('session')
  const body = await parseBody(c, homeContentSchema)

  if (!body.ok) {
    return body.response
  }

  if (!session) {
    return c.json({ error: 'unauthorized' }, 401)
  }

  const db = createDb(c.env.DB)
  const previousKeys = (await findContent(db))?.heroPhotos.map((photo) => photo.imageKey) ?? []
  const keys = body.data.heroPhotos.map((photo) => photo.imageKey)
  const added = await Promise.all(
    keys
      .filter((key) => !previousKeys.includes(key))
      .map((key) => c.env.BUCKET.head(`${IMAGE_FOLDER}/${key}`)),
  )

  if (added.includes(null)) {
    return c.json({ error: 'unknown_image' }, 400)
  }

  const values = {
    ...body.data,
    slogan: richTextToPlainText(body.data.sloganDoc),
    mission: richTextToPlainText(body.data.missionDoc),
    vision: richTextToPlainText(body.data.visionDoc),
    userName: session.user.name,
    updatedAt: new Date(),
  }

  await db
    .insert(clinicTable)
    .values({ id: CLINIC_ID, ...values })
    .onConflictDoUpdate({ target: clinicTable.id, set: values })

  const removed = previousKeys.filter((key) => !keys.includes(key))

  if (removed.length > 0) {
    await c.env.BUCKET.delete(removed.map((key) => `${IMAGE_FOLDER}/${key}`))
  }

  return c.json({ data: body.data })
})
