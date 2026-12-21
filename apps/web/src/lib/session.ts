import { createServerFn } from '@tanstack/react-start'
import type { Review, Service, SessionUser } from '@septima/shared'

/**
 * Funciones de servidor que la interfaz llama como si fueran locales. Cada una
 * importa el módulo `.server` dentro del handler, así el cliente solo ve el
 * stub RPC y nunca el código que habla con la API.
 */

export const getSession = createServerFn({ method: 'GET' }).handler(
  async (): Promise<{ user: SessionUser } | null> => {
    const server = await import('./api.server.ts')

    return server.readSession()
  },
)

export const signIn = createServerFn({ method: 'POST' })
  .validator((input: { email: string; password: string }) => input)
  .handler(async ({ data }): Promise<{ ok: boolean; message?: string }> => {
    const server = await import('./api.server.ts')

    return server.signIn(data)
  })

export const signUp = createServerFn({ method: 'POST' })
  .validator((input: { email: string; password: string }) => input)
  .handler(async ({ data }): Promise<{ ok: boolean; message?: string }> => {
    const server = await import('./api.server.ts')

    return server.signUp(data)
  })

export const signOut = createServerFn({ method: 'POST' }).handler(async (): Promise<void> => {
  const server = await import('./api.server.ts')

  await server.signOut()
})

export const requestPasswordReset = createServerFn({ method: 'POST' })
  .validator((input: { email: string }) => input)
  .handler(async ({ data }): Promise<{ ok: boolean; message?: string }> => {
    const server = await import('./api.server.ts')

    return server.requestPasswordReset(data)
  })

export const loadLanding = createServerFn({ method: 'GET' }).handler(
  async (): Promise<{ services: Array<Service>; reviews: Array<Review> }> => {
    const server = await import('./api.server.ts')
    const [services, reviews] = await Promise.all([server.listServices(), server.listReviews()])

    return { services, reviews }
  },
)
