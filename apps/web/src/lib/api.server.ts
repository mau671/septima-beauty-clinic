import { env } from 'cloudflare:workers'
import { appendResponseHeader, getRequestHeaders } from '@tanstack/react-start/server'
import { reviewListSchema, serviceListSchema, sessionResponseSchema } from '@septima/shared'
import type { Review, Service, SessionUser } from '@septima/shared'

/**
 * Puente con el Worker de la API. La web es un BFF: el navegador nunca ve la
 * URL de la API ni sus cookies, solo las que reemitimos acá.
 *
 * El nombre termina en `.server.ts`, así que el build impide importarlo desde
 * el cliente.
 */

const LOCAL_API_URL = 'http://localhost:8788'

function apiBaseUrl(): string {
  return env.API_URL ?? LOCAL_API_URL
}

async function apiFetch(path: string, init: RequestInit = {}): Promise<Response> {
  return fetch(`${apiBaseUrl()}${path}`, init)
}

/**
 * Igual que `apiFetch`, pero devuelve null si la API no responde: la landing es
 * pública y no debe caerse porque el otro Worker esté reiniciando.
 */
async function apiFetchSafe(path: string, init: RequestInit = {}): Promise<Response | null> {
  try {
    return await apiFetch(path, init)
  } catch {
    return null
  }
}

/** Reenvía a la respuesta de la web todas las cookies que emitió la API. */
function forwardCookies(response: Response): void {
  for (const cookie of response.headers.getSetCookie()) {
    appendResponseHeader('set-cookie', cookie)
  }
}

function readCookie(): string | undefined {
  return getRequestHeaders().get('cookie') ?? undefined
}

export async function readSession(): Promise<{ user: SessionUser } | null> {
  const cookie = readCookie()

  if (!cookie) {
    return null
  }

  const response = await apiFetchSafe('/api/v1/me', { headers: { cookie } })

  if (!response?.ok) {
    return null
  }

  const parsed = sessionResponseSchema.safeParse(await response.json())

  if (!parsed.success || !parsed.data.data) {
    return null
  }

  return { user: parsed.data.data.user }
}

export type AuthResult = { ok: true } | { ok: false; message: string }

export async function signIn(input: { email: string; password: string }): Promise<AuthResult> {
  const response = await apiFetch('/api/v1/auth/sign-in/email', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(input),
  })

  if (!response.ok) {
    return { ok: false, message: 'El correo o la contraseña no coinciden.' }
  }

  forwardCookies(response)

  return { ok: true }
}

/**
 * Better Auth pide un nombre en el alta y el formulario todavía no lo tiene,
 * así que la cuenta nace con la parte del correo anterior a la arroba.
 */
export async function signUp(input: { email: string; password: string }): Promise<AuthResult> {
  const response = await apiFetch('/api/v1/auth/sign-up/email', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ ...input, name: input.email.split('@')[0] }),
  })

  if (!response.ok) {
    return {
      ok: false,
      message: 'No pudimos crear la cuenta. Puede que ese correo ya esté registrado.',
    }
  }

  forwardCookies(response)

  return { ok: true }
}

export async function signOut(): Promise<void> {
  const cookie = readCookie()

  const response = await apiFetch('/api/v1/auth/sign-out', {
    method: 'POST',
    headers: cookie ? { cookie } : {},
  })

  forwardCookies(response)
}

export async function requestPasswordReset(input: { email: string }): Promise<AuthResult> {
  const response = await apiFetch('/api/v1/auth/request-password-reset', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(input),
  })

  if (!response.ok) {
    return { ok: false, message: 'No pudimos enviar el correo. Probá de nuevo en unos minutos.' }
  }

  return { ok: true }
}

export async function listServices(): Promise<Array<Service>> {
  const response = await apiFetchSafe('/api/v1/services')

  if (!response?.ok) {
    return []
  }

  const parsed = serviceListSchema.safeParse(await response.json())

  return parsed.success ? parsed.data.data : []
}

export async function listReviews(): Promise<Array<Review>> {
  const response = await apiFetchSafe('/api/v1/reviews')

  if (!response?.ok) {
    return []
  }

  const parsed = reviewListSchema.safeParse(await response.json())

  return parsed.success ? parsed.data.data : []
}
