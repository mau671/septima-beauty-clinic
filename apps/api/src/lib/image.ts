import { MAX_POST_IMAGE_BYTES } from '@septima/shared'
import type { POST_IMAGE_TYPES } from '@septima/shared'

type ImageType = (typeof POST_IMAGE_TYPES)[number]

const SIGNATURES: Array<{ type: ImageType; pattern: RegExp }> = [
  { type: 'image/jpeg', pattern: /^\u00FF\u00D8\u00FF/ },
  { type: 'image/png', pattern: /^\u0089PNG\r\n/ },
  { type: 'image/webp', pattern: /^RIFF[\s\S]{4}WEBP/ },
]

/** El tipo real de una imagen, o null si no se admite. */
export async function detectImageType(file: File): Promise<ImageType | null> {
  if (file.size > MAX_POST_IMAGE_BYTES) {
    return null
  }

  // Se miran los primeros bytes porque el nombre y el tipo declarado se pueden falsear.
  const header = String.fromCharCode(...new Uint8Array(await file.slice(0, 12).arrayBuffer()))

  return SIGNATURES.find(({ pattern }) => pattern.test(header))?.type ?? null
}
