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

  return `${parts.join(' ')} aprox.`
}
