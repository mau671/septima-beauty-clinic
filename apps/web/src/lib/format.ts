import { SITE_PHOTO_PREFIX } from '@septima/shared'

const priceFormatter = new Intl.NumberFormat('es-CR', {
  style: 'currency',
  currency: 'CRC',
  maximumFractionDigits: 0,
})

export function formatPrice(price: number | null): string {
  return price === null ? 'Precio a consultar' : priceFormatter.format(price)
}

export function formatDuration(minutes: number): string {
  const hours = Math.floor(minutes / 60)
  const rest = minutes % 60
  const parts = [hours ? `${hours} h` : '', rest ? `${rest} min` : ''].filter(Boolean)

  return parts.join(' ')
}

const dayFormatter = new Intl.DateTimeFormat('es-CR', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  timeZone: 'UTC',
})

/** Un día sin hora, `2026-12-20`. Se lee en UTC para que ningún huso lo corra. */
export function formatDay(day: string): string {
  return dayFormatter.format(new Date(day))
}

export function heroPhotoUrl(key: string): string {
  return key.startsWith(SITE_PHOTO_PREFIX) ? `/brand/hero/${key}.webp` : `/media/clinic/${key}`
}

export function postImageUrl(key: string): string {
  return `/media/${key}`
}
