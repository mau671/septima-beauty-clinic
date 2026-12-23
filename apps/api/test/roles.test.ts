import { env } from 'cloudflare:test'
import { exports } from 'cloudflare:workers'
import { expect, it } from 'vite-plus/test'

/**
 * El registro y la administración de roles, contra la base real. El origen va
 * en cada petición porque el navegador nunca habla con la API: quien llama es
 * la web, y Better Auth exige que el origen sea de confianza.
 */
const API = 'http://localhost:8788'
const WEB_ORIGIN = 'http://localhost:3000'

type Me = { data: { user: { role: string }; permissions: Array<string> } }
type RoleList = { data: Array<{ slug: string }> }
type RoleDetail = {
  data: { slug: string; label: string; permissions: Record<string, Array<string>> }
  implied: Record<string, Array<string>>
}
type Catalog = { data: Array<{ resource: string; actions: Array<{ action: string }> }> }

function headers(cookie?: string) {
  const base = { 'content-type': 'application/json', origin: WEB_ORIGIN }

  return cookie ? { ...base, cookie } : base
}

async function signUp(email: string) {
  const response = await exports.default.fetch(`${API}/api/v1/auth/sign-up/email`, {
    method: 'POST',
    headers: headers(),
    body: JSON.stringify({ email, password: 'secreta12345', name: 'Prueba de roles' }),
  })

  const cookie = response.headers
    .getSetCookie()
    .map((value) => value.split(';')[0])
    .join('; ')

  return { status: response.status, cookie }
}

/** La promoción del primer propietario, igual que en el runbook del repo. */
async function promoteToOwner(email: string) {
  await env.DB.prepare("UPDATE user SET role = 'owner' WHERE email = ?").bind(email).run()
}

it('registra con el rol por defecto que define la base', async () => {
  const { status, cookie } = await signUp('clienta@example.com')

  expect(status).toBe(200)

  const response = await exports.default.fetch(`${API}/api/v1/me`, { headers: headers(cookie) })
  const body = await response.json<Me>()

  expect(body.data.user.role).toBe('client')
  expect(body.data.permissions).toContain('service:read')
  expect(body.data.permissions).not.toContain('role:create')
})

it('niega los roles a una clienta', async () => {
  const { cookie } = await signUp('otra@example.com')

  const response = await exports.default.fetch(`${API}/api/v1/roles`, {
    headers: headers(cookie),
  })

  expect(response.status).toBe(403)
  expect(await response.json()).toEqual({ error: 'forbidden' })
})

it('deja que la propietaria administre los roles', async () => {
  const email = 'duena@example.com'
  const { cookie } = await signUp(email)
  await promoteToOwner(email)

  // El rol se relee en cada petición, así que la promoción aplica enseguida.
  const listed = await exports.default.fetch(`${API}/api/v1/roles`, {
    headers: headers(cookie),
  })
  const roles = await listed.json<RoleList>()

  expect(listed.status).toBe(200)
  expect(roles.data.map((role) => role.slug)).toEqual(
    expect.arrayContaining(['owner', 'staff', 'client']),
  )

  const created = await exports.default.fetch(`${API}/api/v1/roles`, {
    method: 'POST',
    headers: headers(cookie),
    body: JSON.stringify({
      slug: 'recepcion',
      label: 'Recepción',
      rank: 15,
      permissions: { client: ['read', 'create'], service: ['update'] },
    }),
  })
  const newRole = await created.json<RoleDetail>()

  expect(created.status).toBe(201)
  expect(newRole.data).toMatchObject({
    slug: 'recepcion',
    permissions: {
      client: ['read', 'create'],
      // `service:update` arrastra la lectura.
      service: ['read', 'update'],
    },
  })
  expect(newRole.implied).toEqual({ 'service:read': ['service:update'] })

  const updated = await exports.default.fetch(`${API}/api/v1/roles/recepcion`, {
    method: 'PATCH',
    headers: headers(cookie),
    body: JSON.stringify({ label: 'Recepción y agenda', permissions: { client: ['read'] } }),
  })
  const editedRole = await updated.json<RoleDetail>()

  expect(updated.status).toBe(200)
  expect(editedRole.data.label).toBe('Recepción y agenda')
  expect(editedRole.data.permissions).toEqual({ client: ['read'] })

  const removed = await exports.default.fetch(`${API}/api/v1/roles/recepcion`, {
    method: 'DELETE',
    headers: headers(cookie),
  })

  expect(removed.status).toBe(204)
})

it('publica el catálogo de permisos como matriz', async () => {
  const email = 'duena3@example.com'
  const { cookie } = await signUp(email)
  await promoteToOwner(email)

  const response = await exports.default.fetch(`${API}/api/v1/permissions`, {
    headers: headers(cookie),
  })
  const catalog = await response.json<Catalog>()

  expect(response.status).toBe(200)
  expect(catalog.data.map((entry) => entry.resource)).toEqual(
    expect.arrayContaining(['role', 'user', 'service', 'client', 'review']),
  )
})

it('rechaza un permiso que la API no conoce', async () => {
  const email = 'duena2@example.com'
  const { cookie } = await signUp(email)
  await promoteToOwner(email)

  const response = await exports.default.fetch(`${API}/api/v1/roles`, {
    method: 'POST',
    headers: headers(cookie),
    body: JSON.stringify({ slug: 'raro', label: 'Raro', permissions: { service: ['volar'] } }),
  })

  expect(response.status).toBe(400)
  expect(await response.json()).toEqual({
    error: 'unknown_permission',
    permission: 'service:volar',
  })
})
