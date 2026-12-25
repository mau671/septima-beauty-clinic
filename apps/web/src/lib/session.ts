import { createServerFn } from '@tanstack/react-start'
import type { Clinic, SessionUser, Storefront } from '@septima/shared'
import type { CatalogData, LandingData } from './storefront.server.ts'

/**
 * Funciones de servidor que la interfaz llama como si fueran locales. Cada una
 * importa el módulo `.server` dentro del handler, así el cliente solo ve el
 * stub RPC y nunca el código que habla con la API.
 */

export const getSession = createServerFn({ method: 'GET' }).handler(
  async (): Promise<{ user: SessionUser; permissions: Array<string> } | null> => {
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

export const loadClinic = createServerFn({ method: 'GET' }).handler(async (): Promise<Clinic> => {
  const server = await import('./storefront.server.ts')

  return server.readClinic()
})

export const loadCategories = createServerFn({ method: 'GET' }).handler(
  async (): Promise<Storefront['categories']> => {
    const server = await import('./storefront.server.ts')

    return server.readCategories()
  },
)

export const loadPromotions = createServerFn({ method: 'GET' }).handler(
  async (): Promise<Storefront['promotions']> => {
    const server = await import('./storefront.server.ts')

    return server.readPromotions()
  },
)

export const loadLanding = createServerFn({ method: 'GET' }).handler(
  async (): Promise<LandingData> => {
    const server = await import('./storefront.server.ts')

    return server.readLanding()
  },
)

export const loadCatalog = createServerFn({ method: 'GET' }).handler(
  async (): Promise<CatalogData> => {
    const server = await import('./storefront.server.ts')

    return server.readCatalog()
  },
)
