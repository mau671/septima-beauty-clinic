import type { Context } from 'hono'
import { MAX_POST_IMAGE_BYTES } from '@septima/shared'
import type { POST_IMAGE_TYPES } from '@septima/shared'
import type { AppEnv } from '../env'

type ImageType = (typeof POST_IMAGE_TYPES)[number]

const SIGNATURES: Array<{ type: ImageType; pattern: RegExp }> = [
  { type: 'image/jpeg', pattern: /^\u00FF\u00D8\u00FF/ },
  { type: 'image/png', pattern: /^\u0089PNG\r\n/ },
  { type: 'image/webp', pattern: /^RIFF[\s\S]{4}WEBP/ },
]

/** El tipo real de una imagen, o null si no se admite. */
async function detectImageType(file: File): Promise<ImageType | null> {
  if (file.size > MAX_POST_IMAGE_BYTES) {
    return null
  }

  // Se miran los primeros bytes porque el nombre y el tipo declarado se pueden falsear.
  const header = String.fromCharCode(...new Uint8Array(await file.slice(0, 12).arrayBuffer()))

  return SIGNATURES.find(({ pattern }) => pattern.test(header))?.type ?? null
}

/** Guarda la imagen en su carpeta y devuelve su nombre, o null si el archivo no se admite. */
export async function storeImage(bucket: R2Bucket, folder: string, image: File) {
  const contentType = await detectImageType(image)

  if (!contentType) {
    return null
  }

  const key = crypto.randomUUID()
  await bucket.put(`${folder}/${key}`, image, { httpMetadata: { contentType } })

  return key
}

export async function serveImage(c: Context<AppEnv>, folder: string) {
  const image = await c.env.BUCKET.get(`${folder}/${c.req.param('key')}`)

  if (!image) {
    return c.json({ error: 'not_found' }, 404)
  }

  return c.body(image.body, 200, {
    'content-type': image.httpMetadata?.contentType ?? 'application/octet-stream',
    'cache-control': 'public, max-age=31536000, immutable',
    'x-content-type-options': 'nosniff',
  })
}
