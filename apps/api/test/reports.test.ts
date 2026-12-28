import { env } from 'cloudflare:test'
import { exports } from 'cloudflare:workers'
import { beforeAll, expect, it } from 'vite-plus/test'

const API = 'http://localhost:8788/api/v1'
const WEB_ORIGIN = 'http://localhost:3000'
const DECEMBER = 'from=2026-12-01&to=2026-12-31'

let owner = ''
let staff = ''

async function signUpAs(role: string) {
  const email = `${role}.reportes@example.com`
  const response = await exports.default.fetch(`${API}/auth/sign-up/email`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', origin: WEB_ORIGIN },
    body: JSON.stringify({ email, password: 'secreta12345', name: 'Prueba de reportes' }),
  })
  await env.DB.prepare('UPDATE user SET role = ? WHERE email = ?').bind(role, email).run()

  return response.headers
    .getSetCookie()
    .map((value) => value.split(';')[0])
    .join('; ')
}

function report(path: string, cookie = owner) {
  return exports.default.fetch(`${API}/reports/${path}`, { headers: { cookie } })
}

async function addClient(name: string, createdAt: string, hasConsent: boolean) {
  const seconds = Date.parse(createdAt) / 1000

  await env.DB.prepare(
    'INSERT INTO client (id, fullName, consentAt, createdAt, updatedAt) VALUES (?, ?, ?, ?, ?)',
  )
    .bind(crypto.randomUUID(), name, hasConsent ? seconds : null, seconds, seconds)
    .run()
}

async function addMovement(supplyId: string, kind: string, quantity: number, day: string) {
  await env.DB.prepare(
    `INSERT INTO supplyMovement (id, supplyId, kind, quantity, occurredOn, userName, createdAt)
     VALUES (?, ?, ?, ?, ?, 'Prueba', 0)`,
  )
    .bind(crypto.randomUUID(), supplyId, kind, quantity, day)
    .run()
}

beforeAll(async () => {
  owner = await signUpAs('owner')
  staff = await signUpAs('staff')

  // Las once de la noche en Costa Rica ya son el día siguiente en UTC.
  await addClient('Antes', '2026-11-30T23:00:00-06:00', true)
  await addClient('Primera', '2026-12-01T00:00:00-06:00', true)
  await addClient('Última', '2026-12-31T23:00:00-06:00', false)
  await addClient('Después', '2027-01-01T00:00:00-06:00', true)

  await env.DB.prepare(
    `INSERT INTO supply (id, name, nameKey, unit, stock, minStock, createdAt, updatedAt)
     VALUES ('a', 'Ácido', 'acido', 'ml', 0, 0, 0, 0), ('b', 'Gasa', 'gasa', 'g', 0, 0, 0, 0)`,
  ).run()
  await addMovement('a', 'initial', 50, '2026-12-01')
  await addMovement('a', 'entry', 10, '2026-12-01')
  await addMovement('a', 'entry', 5, '2026-12-31')
  await addMovement('a', 'entry', 99, '2027-01-01')
  await addMovement('a', 'consumption', -4, '2026-12-15')
  await addMovement('a', 'adjustment', -2, '2026-12-20')
  await addMovement('b', 'initial', 7, '2026-12-05')
})

it('cuenta las clientas nuevas y su consentimiento con el horario de Costa Rica', async () => {
  const response = await report(`clients?${DECEMBER}`)

  expect(await response.json()).toMatchObject({
    data: {
      newClients: 2,
      withConsent: 1,
      rows: [{ fullName: 'Primera' }, { fullName: 'Última', consentAt: null }],
    },
  })
})

it('suma entradas, consumos y ajustes por insumo', async () => {
  const response = await report(`supplies?${DECEMBER}`)

  expect(await response.json()).toEqual({
    data: {
      entries: 2,
      consumptions: 1,
      adjustments: 1,
      rows: [{ name: 'Ácido', brand: null, unit: 'ml', entered: 15, consumed: 4, adjusted: -2 }],
    },
  })
})

it('responde vacío cuando el período no tiene datos', async () => {
  const period = 'from=2020-01-01&to=2020-01-31'

  expect(await (await report(`clients?${period}`)).json()).toEqual({
    data: { newClients: 0, withConsent: 0, rows: [] },
  })
  expect(await (await report(`supplies?${period}`)).json()).toEqual({
    data: { entries: 0, consumptions: 0, adjustments: 0, rows: [] },
  })
})

it('rechaza un período inválido o incompleto', async () => {
  for (const period of ['from=2026-12-31&to=2026-12-01', 'from=2026-12-01', 'from=x&to=y']) {
    const response = await report(`clients?${period}`)

    expect(response.status).toBe(400)
    expect(await response.json()).toEqual({ error: 'invalid_period' })
  }
})

it('solo deja ver los reportes a quien tiene permiso', async () => {
  expect((await report(`clients?${DECEMBER}`, '')).status).toBe(401)
  expect((await report(`supplies?${DECEMBER}`, staff)).status).toBe(403)
})
