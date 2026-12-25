import { sql } from 'drizzle-orm'
import type { AnyColumn, SQL } from 'drizzle-orm'

const ACCENTED = 'á é í ó ú ü ñ Á É Í Ó Ú Ü Ñ'.split(' ')

export function foldText(text: string): string {
  return text.normalize('NFD').replaceAll(/\p{M}/gu, '').toLowerCase()
}

// `lower` de SQLite solo cubre ASCII, así que las letras con tilde se cambian una por una.
export function foldedColumn(column: AnyColumn): SQL {
  return ACCENTED.reduce(
    (folded, letter) => sql`replace(${folded}, ${letter}, ${foldText(letter)})`,
    sql`lower(${column})`,
  )
}

// `instr` en vez de `like`, porque D1 rechaza patrones de más de 50 bytes.
export function contains(column: AnyColumn | SQL, text: string): SQL {
  return sql`instr(${column}, ${text}) > 0`
}
