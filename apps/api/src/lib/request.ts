import type { Context } from 'hono'
import type { z } from 'zod'
import type { AppEnv } from '../env'

export type ParsedBody<T> = { ok: true; data: T } | { ok: false; response: Response }

/**
 * Lee y valida el cuerpo del request. Cuando no sirve devuelve la respuesta
 * lista para retornar, y cuando sí, el valor tipado por Zod.
 */
export async function parseBody<T extends z.ZodType>(
  c: Context<AppEnv>,
  schema: T,
): Promise<ParsedBody<z.output<T>>> {
  let raw: unknown

  try {
    raw = await c.req.json()
  } catch {
    return { ok: false, response: c.json({ error: 'invalid_json' }, 400) }
  }

  const result = schema.safeParse(raw)

  if (!result.success) {
    return {
      ok: false,
      response: c.json(
        {
          error: 'invalid_body',
          issues: result.error.issues.map((issue) => ({
            path: issue.path.map(String).join('.'),
            message: issue.message,
          })),
        },
        400,
      ),
    }
  }

  return { ok: true, data: result.data }
}

/** `?limit=` y `?offset=` con topes, para no dejar que la query los elija. */
export function parsePagination(c: Context<AppEnv>) {
  const limit = Math.min(Math.max(Number(c.req.query('limit') ?? 50), 1), 100)
  const offset = Math.max(Number(c.req.query('offset') ?? 0), 0)

  return { limit, offset }
}
