import { getRouteApi } from '@tanstack/react-router'
import type { Clinic, OpeningHours, Storefront } from '@septima/shared'

export const TIME_ZONE = 'America/Costa_Rica'

export const DAY_NAMES = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado']

const siteRoute = getRouteApi('/_site')

// Los datos de la clínica los carga el layout del sitio una sola vez.
export function useClinic(): Clinic {
  return siteRoute.useLoaderData().clinic
}

// Las categorías del catálogo, para el menú de la cabecera.
export function useCategories(): Storefront['categories'] {
  return siteRoute.useLoaderData().categories
}

// Las promociones, para el panel de la cabecera.
export function usePromotions(): Storefront['promotions'] {
  return siteRoute.useLoaderData().promotions
}

// El identificador de la ficha del centro en Google, que no cambia.
const GOOGLE_PLACE_ID = 'ChIJTWCF6QnloI8RCiyUUG4T-0o'

export const GOOGLE_REVIEWS_URL = `https://search.google.com/local/reviews?placeid=${GOOGLE_PLACE_ID}`
export const GOOGLE_WRITE_REVIEW_URL = `https://search.google.com/local/writereview?placeid=${GOOGLE_PLACE_ID}`

export function mapsUrl(clinic: Clinic): string {
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(clinic.mapsQuery)}&query_place_id=${GOOGLE_PLACE_ID}`
}

export function mapsEmbedUrl(clinic: Clinic): string {
  return `https://www.google.com/maps?q=${encodeURIComponent(clinic.mapsQuery)}&z=16&hl=es&output=embed`
}

// Sin número de WhatsApp lleva a Visitanos.
export function bookingUrl(
  clinic: Clinic,
  message = `Hola, quiero reservar una cita en ${clinic.name}.`,
): string {
  if (!clinic.whatsapp) {
    return '/#visitanos'
  }

  return `https://wa.me/${clinic.whatsapp}?text=${encodeURIComponent(message)}`
}

export function isExternal(href: string): boolean {
  return href.startsWith('http')
}

// "13:30" → 13.5, para comparar con la hora actual.
export function toHour(time: string): number {
  const [hours = 0, minutes = 0] = time.split(':').map(Number)

  return hours + minutes / 60
}

export function formatTime(time: string): string {
  const [hours = 0, minutes = 0] = time.split(':').map(Number)
  const twelve = hours % 12 === 0 ? 12 : hours % 12

  return `${twelve}:${String(minutes).padStart(2, '0')} ${hours < 12 ? 'a. m.' : 'p. m.'}`
}

// Agrupa días seguidos con el mismo horario, de lunes a domingo: "Lunes a viernes".
export function hoursSummary(
  hours: ReadonlyArray<OpeningHours>,
): Array<{ days: string; time: string }> {
  const ordered = [...hours].sort((a, b) => ((a.day + 6) % 7) - ((b.day + 6) % 7))
  const groups: Array<{ first: number; last: number; opens: string; closes: string }> = []

  for (const entry of ordered) {
    const previous = groups.at(-1)

    if (
      previous &&
      (previous.last + 1) % 7 === entry.day &&
      previous.opens === entry.opens &&
      previous.closes === entry.closes
    ) {
      previous.last = entry.day
    } else {
      groups.push({ first: entry.day, last: entry.day, opens: entry.opens, closes: entry.closes })
    }
  }

  return groups.map((group) => ({
    days:
      group.first === group.last
        ? (DAY_NAMES[group.first] ?? '')
        : `${DAY_NAMES[group.first]} a ${DAY_NAMES[group.last]?.toLowerCase()}`,
    // La "a" en vez de un guion: se lee como se dice y hace juego con la
    // columna de los días, que también une con "a".
    time: `${formatTime(group.opens)} a ${formatTime(group.closes)}`,
  }))
}
