import type { ServiceCreate } from '@septima/shared'
import { env } from 'cloudflare:test'
import { exports } from 'cloudflare:workers'
import { beforeAll, expect, it } from 'vite-plus/test'

const API = 'http://localhost:8788/api/v1'
const WEB_ORIGIN = 'http://localhost:3000'
const fields = {
  slug: 'prueba-servicio',
  name: 'Tratamiento de prueba',
  category: 'Faciales',
  durationMinutes: 60,
  priceCents: 1_500_000,
  sortOrder: 4,
}
let owner = ''
let staff = ''
let visitor = ''
let staffId = ''
let visitorId = ''

type Row = { id: string; status: string; professionalIds?: Array<string> }

function request(cookie: string, path: string, method = 'GET', body?: unknown) {
  return exports.default.fetch(`${API}${path}`, {
    method,
    headers: { 'content-type': 'application/json', origin: WEB_ORIGIN, cookie },
    body: body === undefined ? undefined : JSON.stringify(body),
  })
}

async function signUpAs(role: string) {
  const email = `${role}.servicios@example.com`
  const response = await request('', '/auth/sign-up/email', 'POST', {
    email,
    password: 'secreta12345',
    name: `Prueba ${role}`,
  })
  expect(response.ok).toBe(true)
  await env.DB.prepare('UPDATE user SET role = ? WHERE email = ?').bind(role, email).run()
  const row = await env.DB.prepare('SELECT id FROM user WHERE email = ?')
    .bind(email)
    .first<{ id: string }>()
  if (!row) {
    throw new Error('No se creó la cuenta de prueba')
  }
  return {
    id: row.id,
    cookie: response.headers
      .getSetCookie()
      .map((value) => value.split(';')[0])
      .join('; '),
  }
}

async function create(slug: string, overrides: Partial<ServiceCreate> = {}) {
  const response = await request(owner, '/services', 'POST', { ...fields, slug, ...overrides })
  expect(response.status).toBe(201)
  return (await response.json<{ data: Row }>()).data
}

beforeAll(async () => {
  owner = (await signUpAs('owner')).cookie
  const staffAccount = await signUpAs('staff')
  const visitorAccount = await signUpAs('client')
  staff = staffAccount.cookie
  visitor = visitorAccount.cookie
  staffId = staffAccount.id
  visitorId = visitorAccount.id
})

it('registra un servicio, su categoría y profesionales sin duplicar asociaciones', async () => {
  const row = await create('persistencia', { professionalIds: [staffId, staffId] })
  expect(row).toMatchObject({ status: 'draft', professionalIds: [staffId] })
  const response = await request(owner, `/services/${row.id}`)
  expect(response.status).toBe(200)
  expect(await response.json()).toMatchObject({
    data: { ...fields, slug: 'persistencia', professionalIds: [staffId] },
  })
})

it('conserva estado, orden y asociaciones en una edición parcial', async () => {
  const row = await create('edicion', { professionalIds: [staffId], status: 'published' })
  const response = await request(owner, `/services/${row.id}`, 'PATCH', { name: 'Editado' })
  expect(response.status).toBe(200)
  expect(await response.json()).toMatchObject({
    data: {
      name: 'Editado',
      status: 'published',
      sortOrder: 4,
      category: 'Faciales',
      professionalIds: [staffId],
    },
  })
})

it('valida datos del servicio y no crea registros inválidos', async () => {
  for (const invalid of [
    { name: ' ' },
    { priceCents: -1 },
    { durationMinutes: 0 },
    { durationMinutes: 601 },
    { category: ' ' },
    { slug: 'INVALIDO' },
    { sortOrder: -1 },
  ]) {
    const response = await request(owner, '/services', 'POST', {
      ...fields,
      slug: 'invalido',
      ...invalid,
    })
    expect(response.status).toBe(400)
  }
  expect((await request(owner, '/services/invalido')).status).toBe(404)
})

it('rechaza identificadores repetidos al crear y editar', async () => {
  const first = await create('repetido')
  const second = await create('otro')
  expect((await request(owner, '/services', 'POST', { ...fields, slug: 'repetido' })).status).toBe(
    409,
  )
  expect(
    (await request(owner, `/services/${second.id}`, 'PATCH', { slug: 'repetido' })).status,
  ).toBe(409)
  expect((await request(owner, `/services/${first.id}`)).status).toBe(200)
})

it('rechaza profesionales inexistentes y cuentas de clientas', async () => {
  for (const id of ['inexistente', visitorId]) {
    expect(
      (await request(owner, '/services', 'POST', { ...fields, professionalIds: [id] })).status,
    ).toBe(400)
  }
  const row = await create('profesionales', { professionalIds: [staffId] })
  expect(
    (await request(owner, `/services/${row.id}`, 'PATCH', { professionalIds: [visitorId] })).status,
  ).toBe(400)
  const response = await request(owner, `/services/${row.id}`)
  expect(await response.json()).toMatchObject({ data: { professionalIds: [staffId] } })
})

it('reemplaza y elimina asociaciones sin borrar el servicio', async () => {
  const row = await create('asociaciones', { professionalIds: [staffId] })
  const response = await request(owner, `/services/${row.id}`, 'PATCH', { professionalIds: [] })
  expect(response.status).toBe(200)
  expect(await response.json()).toMatchObject({ data: { id: row.id, professionalIds: [] } })
})

it('busca sin tildes, filtra y pagina con conteo total', async () => {
  await create('busqueda-a', {
    name: 'Sesión especial A',
    category: 'Prueba filtro',
    status: 'published',
  })
  await create('busqueda-b', {
    name: 'Sesión especial B',
    category: 'Prueba filtro',
    status: 'published',
  })
  await create('busqueda-c', {
    name: 'Sesión especial C',
    category: 'Prueba filtro',
    status: 'draft',
  })
  const path = '/services?q=sesion&category=Prueba%20filtro&status=published&limit=1'
  const first = await (await request(owner, path)).json<{ data: Array<Row>; total: number }>()
  const second = await (
    await request(owner, `${path}&offset=1`)
  ).json<{ data: Array<Row>; total: number }>()
  expect(first.total).toBe(2)
  expect(first.data).toHaveLength(1)
  expect(second.data).toHaveLength(1)
  expect(first.data[0].id).not.toBe(second.data[0].id)
})

it('publica, archiva y reactiva el mismo registro', async () => {
  const row = await create('ciclo', { professionalIds: [staffId] })
  expect((await request('', `/services/${row.id}`)).status).toBe(404)
  expect(
    (await request(owner, `/services/${row.id}`, 'PATCH', { status: 'published' })).status,
  ).toBe(200)
  const publicResponse = await request('', `/services/${row.id}`)
  expect(publicResponse.status).toBe(200)
  expect((await publicResponse.json<{ data: Row }>()).data.professionalIds).toBeUndefined()
  expect((await request(owner, `/services/${row.id}`, 'DELETE')).status).toBe(204)
  expect((await request(visitor, `/services/${row.id}`)).status).toBe(404)
  expect(await (await request(owner, `/services/${row.id}`)).json()).toMatchObject({
    data: { id: row.id, status: 'archived', professionalIds: [staffId] },
  })
  expect(
    (await request(owner, `/services/${row.id}`, 'PATCH', { status: 'published' })).status,
  ).toBe(200)
  expect((await request('', `/services/${row.id}`)).status).toBe(200)
})

it('no expone borradores ni archivados aunque se solicite su estado', async () => {
  for (const status of ['draft', 'archived'] as const) {
    const row = await create(`privado-${status}`, { status })
    for (const cookie of ['', visitor, staff]) {
      expect((await request(cookie, `/services/${row.id}`)).status).toBe(404)
      expect(await (await request(cookie, `/services?status=${status}`)).json()).toMatchObject({
        data: [],
        total: 0,
      })
    }
  }
})

it('protege las escrituras y la lista de profesionales', async () => {
  const row = await create('permisos')
  for (const [cookie, code] of [
    ['', 401],
    [visitor, 403],
    [staff, 403],
  ] as const) {
    expect((await request(cookie, '/services', 'POST', fields)).status).toBe(code)
    expect((await request(cookie, `/services/${row.id}`, 'PATCH', { name: 'No' })).status).toBe(
      code,
    )
    expect((await request(cookie, `/services/${row.id}`, 'DELETE')).status).toBe(code)
    expect((await request(cookie, '/services/team/eligible')).status).toBe(code)
  }
  const response = await request(owner, '/services/team/eligible')
  expect(response.status).toBe(200)
  const list = await response.json<{ data: Array<{ id: string; name: string }> }>()
  expect(list.data.some((item) => item.id === staffId)).toBe(true)
  expect(list.data.some((item) => item.id === visitorId)).toBe(false)
})

it('rechaza filtros y paginación inválidos', async () => {
  for (const query of ['status=desconocido', 'offset=abc', 'limit=1.5']) {
    expect((await request(owner, `/services?${query}`)).status).toBe(400)
  }
})

it('las categorías públicas salen solo de servicios publicados', async () => {
  await create('categoria-privada', { category: 'Categoría interna' })
  await create('categoria-publica', { category: 'Categoría visible', status: 'published' })
  const publicResponse = await request('', '/services/catalog/categories')
  const publicList = await publicResponse.json<{ data: Array<string> }>()
  expect(publicList.data).toContain('Categoría visible')
  expect(publicList.data).not.toContain('Categoría interna')
  const adminResponse = await request(owner, '/services/catalog/categories')
  expect((await adminResponse.json<{ data: Array<string> }>()).data).toContain('Categoría interna')
})
