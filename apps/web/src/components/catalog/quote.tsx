import { useSyncExternalStore } from 'react'
import type { CatalogItem } from '@septima/shared'

// Vive en localStorage; en el servidor siempre está vacío.

export interface QuoteLine {
  id: string
  name: string
  price: number | null
  durationMinutes: number | null
  quantity: number
  // Cuántos se pueden pedir. Las líneas viejas no lo traen: valen por uno.
  maxQuantity?: number
}

const STORAGE_KEY = 'septima-quote'
const EMPTY: Array<QuoteLine> = []

let cache: Array<QuoteLine> | null = null
const listeners = new Set<() => void>()

function isQuoteLine(value: unknown): value is QuoteLine {
  return (
    typeof value === 'object' &&
    value !== null &&
    'id' in value &&
    typeof value.id === 'string' &&
    'name' in value &&
    typeof value.name === 'string' &&
    'quantity' in value &&
    typeof value.quantity === 'number' &&
    'price' in value &&
    (value.price === null || typeof value.price === 'number') &&
    'durationMinutes' in value &&
    (value.durationMinutes === null || typeof value.durationMinutes === 'number')
  )
}

function readStored(): Array<QuoteLine> {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    const parsed: unknown = raw ? JSON.parse(raw) : []

    return Array.isArray(parsed) ? parsed.filter(isQuoteLine) : []
  } catch {
    return []
  }
}

function getSnapshot(): Array<QuoteLine> {
  cache ??= readStored()

  return cache
}

function getServerSnapshot(): Array<QuoteLine> {
  return EMPTY
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener)

  return () => listeners.delete(listener)
}

function update(next: (current: Array<QuoteLine>) => Array<QuoteLine>): void {
  cache = next(getSnapshot())
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(cache))

  for (const listener of listeners) {
    listener()
  }
}

function add(item: CatalogItem): void {
  update((current) =>
    current.some((line) => line.id === item.id)
      ? current
      : [
          ...current,
          {
            id: item.id,
            name: item.name,
            price: item.price,
            durationMinutes: item.durationMinutes,
            quantity: 1,
            maxQuantity: item.maxQuantity,
          },
        ],
  )
}

function remove(id: string): void {
  update((current) => current.filter((line) => line.id !== id))
}

function setQuantity(id: string, quantity: number): void {
  update((current) =>
    quantity < 1
      ? current.filter((line) => line.id !== id)
      : current.map((line) => (line.id === id ? { ...line, quantity } : line)),
  )
}

function clear(): void {
  update(() => [])
}

export function useQuote() {
  const lines = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot)

  return {
    lines,
    count: lines.reduce((total, line) => total + line.quantity, 0),
    has: (id: string) => lines.some((line) => line.id === id),
    add,
    remove,
    setQuantity,
    clear,
  }
}

export function quoteTotal(lines: Array<QuoteLine>): number {
  return lines.reduce((sum, line) => sum + (line.price ?? 0) * line.quantity, 0)
}
