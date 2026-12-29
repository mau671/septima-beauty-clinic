import type { PaymentRow } from '@septima/shared'
import { dayInCostaRica } from '@septima/shared'
import { env } from 'cloudflare:test'
import { exports } from 'cloudflare:workers'
import { beforeAll, beforeEach, expect, it } from 'vitest'

/**
 * La caja: los cobros, sus líneas y la anulación, contra la base real. Las
 * pruebas comparten la base del archivo, así que antes de cada una se vacía la
 * agenda y la caja, y se arman de nuevo las dos citas sobre las que se cobra.
 *
 * El salón abre todos los días de 09:00 a 17:00 y los instantes se escriben en
 * hora de Costa Rica: el Worker corre en UTC.
 */
const API = 'http://localhost:8788/api/v1'
const WEB_ORIGIN = 'http://localhost:3000'
const LOCAL_OFFSET = '-06:00'
const DAY_MS = 86_400_000

type Body = { data: PaymentRow; error?: string }
type Line = { appointmentId?: string; concept?: string; amountCents?: number }
/** Lo que el panel manda a la caja; los casos inválidos se escriben a propósito. */
type PaymentInput = {
  method?: string
  paidAt?: string
  reference?: string
  notes?: string
  lines?: Array<Line>
}

let owner = ''
let ownerId = ''
let staff = ''
let staffId = ''
let visitor = ''
let clientId = ''
let serviceId = ''
let firstId = ''
let secondId = ''

function request(cookie: string, path: string, method = 'GET', body?: unknown) {
  return exports.default.fetch(`${API}${path}`, {
    method,
    headers: { 'content-type': 'application/json', origin: WEB_ORIGIN, cookie },
    body: body === undefined ? undefined : JSON.stringify(body),
  })
}

async function signUpAs(role: string, name: string) {
  const email = `${role}.cobros@example.com`
  const response = await request('', '/auth/sign-up/email', 'POST', {
    email,
    password: 'secreta12345',
    name,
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

function dayAfter(day: string) {
  return dayInCostaRica(new Date(new Date(`${day}T12:00:00${LOCAL_OFFSET}`).getTime() + DAY_MS))
}

function instant(day: string, time: string) {
  return `${day}T${time}:00${LOCAL_OFFSET}`
}

const TOMORROW = dayAfter(dayInCostaRica(new Date()))

/** El cobro tal como lo manda el panel, con una línea sobre la primera cita. */
function payload(overrides: PaymentInput = {}) {
  return {
    method: 'sinpe',
    paidAt: new Date().toISOString(),
    lines: [{ appointmentId: firstId, amountCents: 10_000 }],
    ...overrides,
  }
}

async function record(cookie: string, overrides: PaymentInput = {}) {
  const response = await request(cookie, '/payments', 'POST', payload(overrides))

  return { response, body: await response.json<Body>() }
}

async function recorded(cookie: string, overrides: PaymentInput = {}) {
  const { response, body } = await record(cookie, overrides)

  expect(response.status).toBe(201)

  return body.data
}

async function voidIt(
  cookie: string,
  id: string,
  body: { reason?: string } = { reason: 'Error de caja' },
) {
  const response = await request(cookie, `/payments/${id}/void`, 'POST', body)

  return { response, body: await response.json<Body>() }
}

/** La lista que ve el panel: el día anterior y el siguiente cubren el cobro de hoy. */
async function list(cookie = owner, query: Record<string, string> = {}) {
  const params = new URLSearchParams({
    from: new Date(Date.now() - DAY_MS).toISOString(),
    to: new Date(Date.now() + DAY_MS).toISOString(),
    ...query,
  })
  const response = await request(cookie, `/payments?${params}`)

  expect(response.status).toBe(200)

  return (await response.json<{ data: Array<PaymentRow> }>()).data
}

const week = Array.from({ length: 7 }, (_, weekday) => ({
  weekday,
  opens: '09:00',
  closes: '17:00',
}))

async function scheduleAppointment(day: string, time: string) {
  const response = await request(owner, '/appointments', 'POST', {
    clientId,
    serviceId,
    professionalId: staffId,
    startsAt: instant(day, time),
  })

  expect(response.status).toBe(201)

  return (await response.json<{ data: { id: string } }>()).data.id
}

beforeAll(async () => {
  const ownerAccount = await signUpAs('owner', 'Dueña del salón')
  const staffAccount = await signUpAs('staff', 'Colaboradora del salón')

  owner = ownerAccount.cookie
  ownerId = ownerAccount.id
  staff = staffAccount.cookie
  staffId = staffAccount.id
  visitor = (await signUpAs('client', 'Clienta del salón')).cookie

  const client = await request(owner, '/clients', 'POST', {
    fullName: 'Clienta de la caja',
    phone: '8888-6666',
    consent: true,
  })
  const service = await request(owner, '/services', 'POST', {
    slug: 'corte-de-caja',
    name: 'Corte de caja',
    category: 'Cabello',
    durationMinutes: 60,
    priceCents: 25_000,
    professionalIds: [staffId],
  })

  expect(client.status).toBe(201)
  expect(service.status).toBe(201)
  clientId = (await client.json<{ data: { id: string } }>()).data.id
  serviceId = (await service.json<{ data: { id: string } }>()).data.id
})

beforeEach(async () => {
  // Las líneas van antes que las citas: al borrar una cita D1 les deja la nula.
  for (const table of [
    'agendaSlot',
    'paymentLine',
    'payment',
    'appointment',
    'calendarException',
  ]) {
    await env.DB.prepare(`DELETE FROM ${table}`).run()
  }

  expect((await request(owner, '/schedule', 'PUT', { ranges: week })).status).toBe(200)

  firstId = await scheduleAppointment(TOMORROW, '09:00')
  secondId = await scheduleAppointment(TOMORROW, '11:00')
})

it('registra un cobro con una línea de cita y otra de concepto', async () => {
  const { response, body } = await record(owner, {
    method: 'cash',
    reference: 'Caja 1',
    notes: 'Seña del corte',
    lines: [
      { appointmentId: firstId, amountCents: 15_000 },
      { concept: 'Shampoo', amountCents: 4500 },
    ],
  })

  expect(response.status).toBe(201)
  expect(body.data).toMatchObject({
    method: 'cash',
    reference: 'Caja 1',
    notes: 'Seña del corte',
    paidAt: expect.any(String),
    takenById: ownerId,
    takenByName: 'Dueña del salón',
    voidedAt: null,
    voidedReason: null,
    totalCents: 19_500,
  })
  expect(body.data.lines).toHaveLength(2)
  expect(body.data.lines).toEqual(
    expect.arrayContaining([
      expect.objectContaining({ appointmentId: firstId, concept: null, amountCents: 15_000 }),
      expect.objectContaining({ appointmentId: null, concept: 'Shampoo', amountCents: 4500 }),
    ]),
  )
})

it('suma el total de las líneas, aunque el cobro sea parcial', async () => {
  // Dos cobros sobre la misma cita: la seña primero y el resto al terminar.
  const deposit = await recorded(owner, {
    lines: [{ appointmentId: firstId, amountCents: 10_000 }],
  })
  const rest = await recorded(owner, {
    lines: [{ appointmentId: firstId, amountCents: 15_000 }],
  })

  for (const payment of [deposit, rest]) {
    expect(payment.totalCents).toBe(
      payment.lines.reduce((total, line) => total + line.amountCents, 0),
    )
  }

  const both = await list(owner, { appointmentId: firstId })

  expect(both.map((payment) => payment.totalCents).sort((left, right) => left - right)).toEqual([
    10_000, 15_000,
  ])
  // Entre los dos se cubrió el precio de la cita, que es lo que el panel muestra.
  expect(both.reduce((total, payment) => total + payment.totalCents, 0)).toBe(25_000)
})

it('no cobra una línea con una cita que no existe', async () => {
  const { response, body } = await record(owner, {
    lines: [
      { appointmentId: firstId, amountCents: 5000 },
      { appointmentId: 'inexistente', amountCents: 5000 },
    ],
  })

  expect(response.status).toBe(400)
  expect(body).toEqual({ error: 'unknown_appointment' })
  // Ni el cobro ni su línea quedaron escritos.
  expect(await list()).toEqual([])
})

it('anula con motivo y no dos veces', async () => {
  const payment = await recorded(owner)
  const first = await voidIt(owner, payment.id, { reason: 'Se cobró dos veces' })

  expect(first.response.status).toBe(200)
  expect(first.body.data).toMatchObject({
    id: payment.id,
    voidedReason: 'Se cobró dos veces',
    voidedAt: expect.any(String),
    totalCents: 10_000,
  })

  const again = await voidIt(owner, payment.id, { reason: 'Otra vez' })

  expect(again.response.status).toBe(409)
  expect(again.body).toEqual({ error: 'already_voided' })

  // El motivo de la primera anulación no se pisa.
  const [stored] = await list()

  expect(stored.voidedReason).toBe('Se cobró dos veces')
})

it('conserva el cobro anulado en la lista', async () => {
  const payment = await recorded(owner)

  await voidIt(owner, payment.id)

  const listed = await list()

  expect(listed.map((row) => row.id)).toEqual([payment.id])
  expect(listed[0]).toMatchObject({
    voidedAt: expect.any(String),
    voidedReason: 'Error de caja',
    totalCents: 10_000,
  })
  // Anular es escribir la marca, no borrar: las líneas siguen ahí.
  expect(listed[0].lines).toHaveLength(1)
})

it('respeta los permisos de cada rol', async () => {
  const payment = await recorded(owner)

  for (const [cookie, code] of [
    ['', 401],
    [visitor, 403],
  ] as const) {
    expect((await record(cookie)).response.status).toBe(code)
    expect((await request(cookie, '/payments')).status).toBe(code)
    expect((await voidIt(cookie, payment.id)).response.status).toBe(code)
  }

  // La colaboradora cobra, pero anular es de la propietaria.
  const own = await recorded(staff)

  expect((await voidIt(staff, own.id)).response.status).toBe(403)
  expect((await voidIt(owner, own.id)).response.status).toBe(200)
})

it('filtra por cita sin perder las otras líneas del cobro', async () => {
  const forFirst = await recorded(owner, {
    lines: [
      { appointmentId: firstId, amountCents: 12_000 },
      { concept: 'Propina', amountCents: 1000 },
    ],
  })

  await recorded(owner, { lines: [{ appointmentId: secondId, amountCents: 9000 }] })
  await recorded(owner, { lines: [{ concept: 'Venta de mostrador', amountCents: 3500 }] })

  const filtered = await list(owner, { appointmentId: firstId })

  expect(filtered.map((payment) => payment.id)).toEqual([forFirst.id])
  // El cobro viaja entero: la propina vino en el mismo pago que la cita.
  expect(filtered[0].lines).toHaveLength(2)
  expect(filtered[0].totalCents).toBe(13_000)
})

it('rechaza cobros y anulaciones inválidas', async () => {
  for (const invalid of [
    { lines: [] },
    { method: 'bitcoin' },
    { paidAt: 'ayer' },
    { lines: [{ concept: 'Sin monto', amountCents: 0 }] },
    { lines: [{ amountCents: 1000 }] },
  ]) {
    const { response } = await record(owner, invalid)

    expect(response.status).toBe(400)
  }

  expect(await list()).toEqual([])
  expect((await request(owner, '/payments')).status).toBe(400)

  const payment = await recorded(owner)

  // El motivo es lo que explica la anulación: sin él no se anula.
  expect((await voidIt(owner, payment.id, { reason: '   ' })).response.status).toBe(400)
  expect((await voidIt(owner, 'inexistente')).response.status).toBe(404)
})
