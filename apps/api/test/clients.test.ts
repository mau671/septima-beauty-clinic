import { env } from 'cloudflare:test'
import { exports } from 'cloudflare:workers'
import { beforeAll, expect, it } from 'vite-plus/test'

const API = 'http://localhost:8788/api/v1'
const WEB_ORIGIN = 'http://localhost:3000'

type Client = {
  id: string
  fullName: string
  email: string | null
  phone: string | null
  notes: string | null
  consentAt: string | null
}
type ClientResponse = { data: Client; error?: string }
type ClientListResponse = { data: Array<Client>; total: number }

let owner = ''
let staff = ''
let visitor = ''

function request(cookie: string, path: string, method = 'GET', body?: unknown) {
  return exports.default.fetch(`${API}${path}`, {
    method,
    headers: { 'content-type': 'application/json', origin: WEB_ORIGIN, cookie },
    body: body === undefined ? undefined : JSON.stringify(body),
  })
}

async function signUpAs(role: string) {
  const email = `${role}.clientas@example.com`
  const response = await request('', '/auth/sign-up/email', 'POST', {
    email,
    password: 'secreta12345',
    name: 'Prueba de clientas',
  })
  await env.DB.prepare('UPDATE user SET role = ? WHERE email = ?').bind(role, email).run()

  return response.headers
    .getSetCookie()
    .map((value) => value.split(';')[0])
    .join('; ')
}

async function createClient(fields: Partial<Client> & { fullName: string }) {
  const response = await request(owner, '/clients', 'POST', { consent: true, ...fields })
  const body = await response.json<ClientResponse>()

  expect(response.status).toBe(201)

  return body.data
}

async function search(text: string) {
  const response = await request(owner, `/clients?q=${encodeURIComponent(text)}`)

  expect(response.status).toBe(200)

  return response.json<ClientListResponse>()
}

beforeAll(async () => {
  owner = await signUpAs('owner')
  staff = await signUpAs('staff')
  visitor = await signUpAs('client')
})

it('guarda la ficha con la fecha del consentimiento', async () => {
  const created = await createClient({ fullName: ' Ana Mora ', phone: '+506 8111-0001' })

  expect(created).toMatchObject({ fullName: 'Ana Mora', phone: '81110001' })
  expect(created.consentAt).not.toBeNull()
})

it('rechaza una ficha sin consentimiento', async () => {
  const missing = await request(owner, '/clients', 'POST', { fullName: 'Sin Permiso' })
  const denied = await request(owner, '/clients', 'POST', {
    fullName: 'Sin Permiso',
    consent: false,
  })

  expect(missing.status).toBe(400)
  expect(denied.status).toBe(400)
  expect(await search('Sin Permiso')).toMatchObject({ data: [], total: 0 })
})

it('devuelve la ficha existente si la misma persona repite teléfono o correo', async () => {
  const existing = await createClient({
    fullName: 'Bea Solís',
    email: 'bea@example.com',
    phone: '8111-0002',
  })

  for (const repeated of [{ phone: '(506) 8111 0002' }, { email: 'BEA@example.com' }]) {
    const response = await request(owner, '/clients', 'POST', {
      fullName: 'BEA SOLIS',
      consent: true,
      ...repeated,
    })

    expect(response.status).toBe(409)
    expect(await response.json()).toMatchObject({
      error: 'duplicate_client',
      data: { id: existing.id },
    })
  }
})

it('permite que dos personas compartan teléfono y correo', async () => {
  const shared = { email: 'familia@example.com', phone: '8111-0008' }
  const mother = await createClient({ fullName: 'Gina Mora', ...shared })
  const daughter = await createClient({ fullName: 'Hilda Mora', ...shared })

  const renamed = await request(owner, `/clients/${daughter.id}`, 'PATCH', {
    fullName: 'gina mora',
  })

  expect((await search(shared.email)).total).toBe(2)
  expect(renamed.status).toBe(409)
  expect(await renamed.json()).toMatchObject({ data: { id: mother.id } })
})

it('permite varias fichas sin teléfono ni correo', async () => {
  await createClient({ fullName: 'Sin Contacto Uno', phone: '' })
  await createClient({ fullName: 'Sin Contacto Dos', phone: '' })

  expect((await search('sin contacto')).total).toBe(2)
})

it('busca por nombre sin tildes, teléfono y correo', async () => {
  const created = await createClient({
    fullName: 'Ángela Muñoz',
    email: 'angela@example.com',
    phone: '8111-0003',
  })

  for (const text of ['angela mu', 'MUÑOZ', '8111-0003', '1100', 'angela@']) {
    const { data } = await search(text)

    expect(data.map((row) => row.id)).toContain(created.id)
  }

  expect(await search('%')).toMatchObject({ data: [], total: 0 })
  expect(await search('x'.repeat(200))).toMatchObject({ data: [], total: 0 })
})

it('pagina en orden alfabético y cuenta el total', async () => {
  for (const fullName of ['Página Zoe', 'Página Álvaro', 'Página Bruno']) {
    await createClient({ fullName })
  }

  const response = await request(owner, '/clients?q=pagina&limit=2')
  const { data, total } = await response.json<ClientListResponse>()

  expect(data.map((row) => row.fullName)).toEqual(['Página Álvaro', 'Página Bruno'])
  expect(total).toBe(3)
})

it('edita una ficha sin aceptar datos inválidos ni repetidos', async () => {
  const taken = await createClient({ fullName: 'Diana Rojas', phone: '8111-0004' })
  const edited = await createClient({ fullName: 'Diana Rojas', phone: '8111-0005' })
  const path = `/clients/${edited.id}`

  const updated = await request(owner, path, 'PATCH', { phone: '8111-0006' })
  const same = await request(owner, path, 'PATCH', { phone: '8111-0006', notes: 'Piel sensible' })
  const invalid = await request(owner, path, 'PATCH', { email: 'no-es-correo' })
  const repeated = await request(owner, path, 'PATCH', { phone: taken.phone })
  const current = await request(owner, path)

  expect([updated.status, same.status, invalid.status, repeated.status]).toEqual([
    200, 200, 400, 409,
  ])
  expect(await current.json()).toMatchObject({
    data: { fullName: 'Diana Rojas', email: null, phone: '81110006', notes: 'Piel sensible' },
  })
})

it('anonimiza la ficha y conserva la fila', async () => {
  const contact = { email: 'elena@example.com', phone: '8111-0007' }
  const { id } = await createClient({ fullName: 'Elena Castro', notes: 'Alergia', ...contact })
  const path = `/clients/${id}`

  expect((await request(owner, path, 'DELETE')).status).toBe(204)

  for (const text of ['Elena Castro', contact.email, contact.phone, 'anonimizada']) {
    expect((await search(text)).total).toBe(0)
  }

  const row = await env.DB.prepare('SELECT * FROM client WHERE id = ?').bind(id).first()

  expect(row).toMatchObject({
    fullName: 'Clienta anonimizada',
    email: null,
    phone: null,
    notes: null,
  })
  expect(row?.anonymizedAt).not.toBeNull()
  expect((await request(owner, path)).status).toBe(404)
  expect((await request(owner, path, 'PATCH', { notes: 'x' })).status).toBe(404)
  expect((await request(owner, path, 'DELETE')).status).toBe(404)

  await createClient({ fullName: 'Elena Castro', ...contact })
})

it('respeta los permisos de cada rol', async () => {
  const { id } = await createClient({ fullName: 'Flor Arias' })

  expect((await request(staff, `/clients/${id}`)).status).toBe(200)
  expect((await request(staff, `/clients/${id}`, 'DELETE')).status).toBe(403)
  expect((await request(visitor, '/clients')).status).toBe(403)
})
