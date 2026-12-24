import type { Clinic } from '@septima/shared'
import { hoursSummary } from '#/lib/clinic.ts'
import { formatDuration, formatPrice } from '#/lib/format.ts'
import { quoteTotal } from './quote'
import type { QuoteLine } from './quote'

export const QUOTE_NOTE = 'El pago y las cancelaciones se manejan en la cita.'

const LOGO_URL = '/brand/logo-on-light.webp'
const PDF_LOGO_PX = 240
const dateFormatter = new Intl.DateTimeFormat('es-CR', { dateStyle: 'long' })

// Las fuentes base del PDF no tienen ₡ ni el espacio fino de Intl.
function toPdfText(text: string): string {
  return text.replaceAll('₡', '¢').replaceAll('\u202f', ' ')
}

// Con un solo ítem sin precio el total no se puede dar: mostrarlo sería mentir.
function totalText(total: number, hasUnknownPrice: boolean): string {
  return hasUnknownPrice ? 'A confirmar' : formatPrice(total)
}

// `splitTextToSize` devuelve `any`.
function toLines(value: unknown, fallback: string): Array<string> {
  return Array.isArray(value)
    ? value.filter((line): line is string => typeof line === 'string')
    : [fallback]
}

// El logo original pesa megas: se reduce antes de incrustarlo.
async function loadLogo(): Promise<string | null> {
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

export async function downloadQuotePdf(lines: Array<QuoteLine>, clinic: Clinic): Promise<void> {
  // Se elimina en el build del servidor: jsPDF no entra al Worker.
  if (import.meta.env.SSR) {
    return
  }

  const [{ jsPDF }, logo] = await Promise.all([import('jspdf'), loadLogo()])
  const doc = new jsPDF({ unit: 'mm', format: 'a4' })
  const left = 20
  const right = 190
  const now = new Date()
  let y = 20

  if (logo) {
    doc.addImage(logo, 'PNG', left, y - 4, 24, 24)
  }

  doc.setFont('helvetica', 'bold').setFontSize(14)
  doc.text('Resumen de cotización', right, y + 4, { align: 'right' })
  doc.setFont('helvetica', 'normal').setFontSize(10).setTextColor(90)
  doc.text(dateFormatter.format(now), right, y + 10, { align: 'right' })

  y += 34
  doc.setDrawColor(220).line(left, y, right, y)
  y += 8

  doc.setFontSize(9).setTextColor(110)
  doc.text('Servicio o producto', left, y)
  doc.text('Cant.', 150, y, { align: 'right' })
  doc.text('Precio', right, y, { align: 'right' })
  y += 4
  doc.line(left, y, right, y)

  doc.setFontSize(10).setTextColor(40)

  for (const line of lines) {
    y += 7
    const detail = line.durationMinutes ? ` · ${formatDuration(line.durationMinutes)}` : ''
    const name = toLines(doc.splitTextToSize(toPdfText(`${line.name}${detail}`), 115), line.name)

    doc.text(name, left, y)
    doc.text(String(line.quantity), 150, y, { align: 'right' })
    doc.text(toPdfText(formatPrice(line.price)), right, y, { align: 'right' })
    y += (name.length - 1) * 5

    if (y > 260) {
      doc.addPage()
      y = 20
    }
  }

  y += 5
  doc.line(left, y, right, y)
  y += 8
  doc.setFont('helvetica', 'bold').setFontSize(12)
  doc.text('Total estimado', left, y)
  const unknown = lines.some((line) => line.price === null)

  doc.text(toPdfText(totalText(quoteTotal(lines), unknown)), right, y, { align: 'right' })

  y += 12
  doc.setFont('helvetica', 'normal').setFontSize(10).setTextColor(60)
  doc.text(toLines(doc.splitTextToSize(QUOTE_NOTE, right - left), QUOTE_NOTE), left, y)
  y += 6
  doc.text(`Presentá este resumen a ${clinic.name} al llegar a tu cita.`, left, y)

  y += 14
  doc.setTextColor(40).setFont('helvetica', 'bold')
  doc.text(`${clinic.name} ${clinic.nameRest}`, left, y)
  doc.setFont('helvetica', 'normal').setTextColor(90)

  for (const row of [
    `${clinic.address}, ${clinic.place}`,
    ...hoursSummary(clinic.hours).map((hours) => `${hours.days}: ${hours.time}`),
    clinic.instagramHandle,
  ]) {
    y += 5
    doc.text(toPdfText(row), left, y)
  }

  const stamp = now.toISOString().slice(0, 10)
  doc.save(`cotizacion-septima-${stamp}.pdf`)
}
