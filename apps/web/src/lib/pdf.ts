const LOGO_URL = '/brand/logo-on-light.webp'
const PDF_LOGO_PX = 240

// Las fuentes base del PDF no tienen ₡ ni el espacio fino de Intl.
export function toPdfText(text: string): string {
  return text.replaceAll('₡', '¢').replaceAll('\u202f', ' ')
}

// `splitTextToSize` devuelve `any`.
export function toLines(value: unknown, fallback: string): Array<string> {
  return Array.isArray(value)
    ? value.filter((line): line is string => typeof line === 'string')
    : [fallback]
}

// El logo original pesa megas: se reduce antes de incrustarlo.
export async function loadLogo(): Promise<string | null> {
  const image = new Image()
  image.src = LOGO_URL

  try {
    await image.decode()
  } catch {
    return null
  }

  const canvas = document.createElement('canvas')
  canvas.width = PDF_LOGO_PX
  canvas.height = Math.round((PDF_LOGO_PX * image.naturalHeight) / (image.naturalWidth || 1))
  canvas.getContext('2d')?.drawImage(image, 0, 0, canvas.width, canvas.height)

  return canvas.toDataURL('image/png')
}
