import { drizzle } from 'drizzle-orm/d1'
import type { DrizzleD1Database } from 'drizzle-orm/d1'
import { schema } from './schema'

export * from './schema'

export type Database = DrizzleD1Database<typeof schema>

/** Un cliente de Drizzle por request: D1 no admite transacciones interactivas. */
export function createDb(d1: D1Database): Database {
  return drizzle(d1, { schema })
}
