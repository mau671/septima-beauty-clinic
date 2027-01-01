import { env } from 'cloudflare:test'
import { exports } from 'cloudflare:workers'
import { beforeAll, beforeEach, expect, it } from 'vitest'
import { dayInCostaRica } from '@septima/shared'

/**
 * Las citas, del agendado a la cancelación, contra la base real. Las pruebas
 * comparten la base del archivo, así que antes de cada una se vacía la agenda:
 * una cita que quedó ocupando un tramo haría fallar a la siguiente por el
 * motivo equivocado.
 *
 * El salón abre todos los días de 09:00 a 17:00 para que ninguna prueba dependa
 * del día de la semana en que se corra, y los instantes se arman en hora de
 * Costa Rica: el Worker corre en UTC.
 */
const API = 'http://localhost:8788/api/v1'
const WEB_ORIGIN = 'http://localhost:3000'
const LOCAL_OFFSET = '-06:00'
const DAY_MS = 86_400_000

type AppointmentRow = {
  id: string
  clientId: string
  serviceId: string
  professionalId: string
  startsAt: string
  endsAt: string
  status: string
  notes: string | null
  serviceName: string
  durationMinutes: number
  priceCents: number
  userName: string
  clientName: string
  professionalName: string
}
type Window = { professionalId: string; startsAt: string; endsAt: string }
type Availability = { data: { windows: Array<Window>; busy: Array<Window> } }
/** Lo que el panel manda al agendar; los casos inválidos se escriben a propósito. */
type Booking = {
  clientId?: string
  serviceId?: string
  professionalId?: string
  notes?: string
  override?: boolean
}
type ExceptionInput = {
  kind: string
  userId?: string
  startsAt: string
  endsAt: string
  reason?: string | null
}

let owner = ''
let ownerId = ''
let staff = ''
let staffId = ''
let visitor = ''
let clientId = ''
let serviceId = ''
let otherServiceId = ''

function request(cookie: string, path: string, method = 'GET', body?: unknown) {
  return exports.default.fetch(`${API}${path}`, {
    method,
    headers: { 'content-type': 'application/json', origin: WEB_ORIGIN, cookie },
    body: body === undefined ? undefined : JSON.stringify(body),
  })
}

async function signUpAs(role: string, name: string) {
  const email = `${role}.citas@example.com`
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

/** El día siguiente, corrido al mediodía para no depender de la hora. */
function dayAfter(day: string) {
  return dayInCostaRica(new Date(new Date(`${day}T12:00:00${LOCAL_OFFSET}`).getTime() + DAY_MS))
}

/** Un instante del día local, que es el que ve el panel. */
function instant(day: string, time: string) {
  return `${day}T${time}:00${LOCAL_OFFSET}`
}

/** El mismo instante como lo devuelve la API: ISO en UTC. */
function iso(day: string, time: string) {
  return new Date(instant(day, time)).toISOString()
}

const TOMORROW = dayAfter(dayInCostaRica(new Date()))
const AFTER = dayAfter(TOMORROW)
const LATER = dayAfter(AFTER)

function dayBounds(day: string) {
  return { from: iso(day, '00:00'), to: iso(dayAfter(day), '00:00') }
}

async function book(cookie: string, startsAt: string, overrides: Booking = {}) {
  const response = await request(cookie, '/appointments', 'POST', {
    clientId,
    serviceId,
    professionalId: staffId,
    startsAt,
    ...overrides,
  })

  return { response, body: await response.json<{ data: AppointmentRow; error?: string }>() }
}

async function booked(cookie: string, startsAt: string, overrides: Booking = {}) {
  const { response, body } = await book(cookie, startsAt, overrides)

  expect(response.status).toBe(201)

  return body.data
}

async function list(from: string, to: string, professionalId?: string) {
  const query = new URLSearchParams({ from, to })

  if (professionalId) {
    query.set('professionalId', professionalId)
  }

  const response = await request(owner, `/appointments?${query}`)

  expect(response.status).toBe(200)

  return (await response.json<{ data: Array<AppointmentRow> }>()).data
}

async function listDay(day: string, professionalId?: string) {
  const { from, to } = dayBounds(day)

  return list(from, to, professionalId)
}

async function availability(day: string, professionalId: string) {
  const query = new URLSearchParams({ from: day, days: '1', professionalId })
  const response = await request(owner, `/appointments/availability?${query}`)

  expect(response.status).toBe(200)

  return (await response.json<Availability>()).data
}

async function except(exception: ExceptionInput) {
  const response = await request(owner, '/schedule/exceptions', 'POST', exception)

  expect(response.status).toBe(201)

  return response
}

const week = Array.from({ length: 7 }, (_, weekday) => ({
  weekday,
  opens: '09:00',
  closes: '17:00',
}))

beforeAll(async () => {
  const ownerAccount = await signUpAs('owner', 'Dueña del salón')
  const staffAccount = await signUpAs('staff', 'Colaboradora del salón')

  owner = ownerAccount.cookie
  ownerId = ownerAccount.id
  staff = staffAccount.cookie
  staffId = staffAccount.id
  visitor = (await signUpAs('client', 'Clienta del salón')).cookie

  const client = await request(owner, '/clients', 'POST', {
    fullName: 'Clienta de la agenda',
    phone: '8888-7777',
    consent: true,
  })

  expect(client.status).toBe(201)
  clientId = (await client.json<{ data: { id: string } }>()).data.id

  const service = await request(owner, '/services', 'POST', {
    slug: 'corte-de-prueba',
    name: 'Corte de prueba',
    category: 'Cabello',
    durationMinutes: 60,
    priceCents: 25_000,
    professionalIds: [staffId],
  })
  const other = await request(owner, '/services', 'POST', {
    slug: 'otro-de-prueba',
    name: 'Otro servicio de prueba',
    category: 'Cabello',
    durationMinutes: 30,
    priceCents: 12_000,
    professionalIds: [ownerId],
  })

  expect(service.status).toBe(201)
  expect(other.status).toBe(201)
  serviceId = (await service.json<{ data: { id: string } }>()).data.id
  otherServiceId = (await other.json<{ data: { id: string } }>()).data.id
})

beforeEach(async () => {
  for (const table of ['agendaSlot', 'appointment', 'calendarException']) {
    await env.DB.prepare(`DELETE FROM ${table}`).run()
  }

  const response = await request(owner, '/schedule', 'PUT', { ranges: week })

  expect(response.status).toBe(200)
})

it('agenda dentro del horario y guarda la copia del servicio', async () => {
  const appointment = await booked(owner, instant(TOMORROW, '09:00'), { notes: 'Primera visita' })

  expect(appointment).toMatchObject({
    clientId,
    serviceId,
    professionalId: staffId,
    startsAt: iso(TOMORROW, '09:00'),
    endsAt: iso(TOMORROW, '10:00'),
    status: 'scheduled',
    notes: 'Primera visita',
    // Lo que valía el servicio cuando se agendó, no lo que valga después.
    serviceName: 'Corte de prueba',
    durationMinutes: 60,
    priceCents: 25_000,
    userName: 'Dueña del salón',
    clientName: 'Clienta de la agenda',
    professionalName: 'Colaboradora del salón',
  })
  expect((await listDay(TOMORROW)).map((row) => row.id)).toEqual([appointment.id])
})

it('responde 409 cuando el horario ya está tomado', async () => {
  await booked(owner, instant(TOMORROW, '09:00'))

  // El mismo inicio y un solape a mitad de la cita chocan con los tramos de 15.
  for (const time of ['09:00', '09:30', '09:45']) {
    const { response, body } = await book(owner, instant(TOMORROW, time))

    expect(response.status).toBe(409)
    expect(body).toEqual({ error: 'slot_taken' })
  }

  // La misma hora con otra profesional es otro tramo: la agenda es de cada una.
  const other = await book(owner, instant(TOMORROW, '09:00'), {
    serviceId: otherServiceId,
    professionalId: ownerId,
  })

  expect(other.response.status).toBe(201)
  expect(await listDay(TOMORROW)).toHaveLength(2)
})

it('exige el permiso de la propietaria y el pedido explícito para salir del horario', async () => {
  const late = instant(TOMORROW, '20:00')
  const tooSoon = new Date(Date.now() + 5 * 60_000).toISOString()

  /*
   * Sin `appointment:override` manda el motivo, aunque el cuerpo lo pida: la
   * colaboradora no agenda fuera de horario ni con `override: true`.
   */
  for (const [cookie, startsAt, error] of [
    [staff, late, 'outside_schedule'],
    [staff, tooSoon, 'too_soon'],
  ] as const) {
    for (const override of [false, true]) {
      const { response, body } = await book(cookie, startsAt, { override })

      expect(response.status).toBe(400)
      expect(body).toEqual({ error })
    }
  }

  // La propietaria tiene el permiso, pero agendar así no puede salir de un descuido.
  for (const startsAt of [late, tooSoon]) {
    const { response, body } = await book(owner, startsAt)

    expect(response.status).toBe(400)
    expect(body).toEqual({ error: 'override_required' })
  }

  // Pidiéndolo, sí: fuera de horario y sin la anticipación mínima. La cita de
  // ahora va con la otra profesional para que su grilla no roce la de las 20:00.
  const outside = await booked(owner, late, { override: true })
  const soon = await booked(owner, tooSoon, {
    override: true,
    serviceId: otherServiceId,
    professionalId: ownerId,
  })

  expect(outside.startsAt).toBe(iso(TOMORROW, '20:00'))
  expect(soon.status).toBe('scheduled')
})

it('no monta un bloqueo sobre una cita', async () => {
  await booked(owner, instant(TOMORROW, '09:00'))

  // El bloqueo ocupa los mismos tramos que la cita, así que no entra.
  const response = await request(owner, '/schedule/exceptions', 'POST', {
    kind: 'block',
    startsAt: iso(TOMORROW, '09:00'),
    endsAt: iso(TOMORROW, '10:00'),
    reason: 'Inventario',
  })

  expect(response.status).toBe(409)
  expect(await response.json()).toEqual({ error: 'slot_taken' })
})

it('rechaza un servicio que la profesional no ofrece', async () => {
  const { response, body } = await book(owner, instant(TOMORROW, '11:00'), {
    serviceId: otherServiceId,
  })

  expect(response.status).toBe(400)
  expect(body).toEqual({ error: 'service_not_offered' })

  // Y datos que no existen son lo mismo para quien pregunta: no están.
  for (const overrides of [
    { clientId: 'inexistente' },
    { professionalId: 'inexistente' },
    { serviceId: 'inexistente' },
  ]) {
    expect((await book(owner, instant(TOMORROW, '11:00'), overrides)).response.status).toBe(404)
  }

  expect(await listDay(TOMORROW)).toEqual([])
})

it('arma la disponibilidad con las ventanas del día y lo ocupado', async () => {
  // Un cierre, una apertura y un bloqueo del negocio recortan el mismo día.
  await except({
    kind: 'closed',
    startsAt: iso(LATER, '10:00'),
    endsAt: iso(LATER, '12:00'),
    reason: 'Junta',
  })
  await except({
    kind: 'open',
    startsAt: iso(LATER, '08:00'),
    endsAt: iso(LATER, '09:00'),
    reason: 'Cita temprana',
  })
  await except({
    kind: 'block',
    startsAt: iso(LATER, '15:00'),
    endsAt: iso(LATER, '15:30'),
    reason: 'Inventario',
  })
  await booked(owner, instant(LATER, '13:00'))

  const { windows, busy } = await availability(LATER, staffId)

  expect(windows.map((window) => [window.startsAt, window.endsAt])).toEqual([
    [iso(LATER, '08:00'), iso(LATER, '10:00')],
    [iso(LATER, '12:00'), iso(LATER, '15:00')],
    [iso(LATER, '15:30'), iso(LATER, '17:00')],
  ])
  expect(windows.every((window) => window.professionalId === staffId)).toBe(true)

  // Lo ocupado son la cita y el bloqueo, que se dibuja en el tramo de cada una.
  expect(
    busy
      .filter((window) => window.professionalId === staffId)
      .map((window) => [window.startsAt, window.endsAt]),
  ).toEqual([
    [iso(LATER, '13:00'), iso(LATER, '14:00')],
    [iso(LATER, '15:00'), iso(LATER, '15:30')],
  ])
})

it('lista por rango y por profesional', async () => {
  const morning = await booked(owner, instant(TOMORROW, '09:00'))
  const later = await booked(owner, instant(AFTER, '11:00'))
  const own = await booked(owner, instant(TOMORROW, '14:00'), {
    serviceId: otherServiceId,
    professionalId: ownerId,
  })
  const { from } = dayBounds(TOMORROW)
  const { to } = dayBounds(AFTER)

  expect((await listDay(TOMORROW)).map((row) => row.id)).toEqual([morning.id, own.id])
  expect((await listDay(AFTER)).map((row) => row.id)).toEqual([later.id])
  expect((await list(from, to, staffId)).map((row) => row.id)).toEqual([morning.id, later.id])

  for (const query of ['', '?from=ayer&to=hoy', '?from=2027-01-01T00:00:00Z']) {
    expect((await request(owner, `/appointments${query}`)).status).toBe(400)
  }
})

it('muestra el historial completo de una sola clienta', async () => {
  const created = await request(owner, '/clients', 'POST', {
    fullName: 'Otra clienta de la agenda',
    consent: true,
  })
  const other = (await created.json<{ data: { id: string } }>()).data.id
  const first = await booked(owner, instant(TOMORROW, '09:00'))
  const second = await booked(owner, instant(LATER, '11:00'))
  await booked(owner, instant(AFTER, '11:00'), { clientId: other })
  await request(owner, `/appointments/${first.id}`, 'PATCH', { status: 'cancelled' })

  const response = await request(staff, `/appointments?clientId=${clientId}`)
  const { data } = await response.json<{ data: Array<AppointmentRow> }>()

  expect(data.map(({ id, status }) => [id, status])).toEqual([
    [first.id, 'cancelled'],
    [second.id, 'scheduled'],
  ])
  expect((await request(visitor, `/appointments?clientId=${clientId}`)).status).toBe(403)
  expect((await request(owner, `/appointments?clientId=${clientId}&from=ayer`)).status).toBe(400)
})

it('cancelar libera el horario y conserva la cita', async () => {
  const appointment = await booked(owner, instant(TOMORROW, '10:00'))
  const cancelled = await request(owner, `/appointments/${appointment.id}`, 'PATCH', {
    status: 'cancelled',
  })

  expect(cancelled.status).toBe(200)
  expect(await cancelled.json()).toMatchObject({
    data: { id: appointment.id, status: 'cancelled' },
  })

  // El tramo vuelve a estar libre.
  const again = await booked(owner, instant(TOMORROW, '10:00'))
  const listed = await listDay(TOMORROW)

  expect(again.id).not.toBe(appointment.id)
  // La cancelada no se borra: lo que se cobró y lo que pasó siguen ahí.
  expect(listed).toHaveLength(2)
  expect(listed.map((row) => row.id)).toEqual(expect.arrayContaining([appointment.id, again.id]))
})

it('reprogramar mueve la cita y libera el tramo anterior', async () => {
  const appointment = await booked(owner, instant(TOMORROW, '09:00'))
  const moved = await request(owner, `/appointments/${appointment.id}`, 'PATCH', {
    startsAt: instant(TOMORROW, '11:00'),
  })

  expect(moved.status).toBe(200)
  expect(await moved.json()).toMatchObject({
    data: {
      id: appointment.id,
      startsAt: iso(TOMORROW, '11:00'),
      endsAt: iso(TOMORROW, '12:00'),
      status: 'scheduled',
    },
  })

  // El tramo viejo quedó libre y el nuevo ocupado.
  expect((await book(owner, instant(TOMORROW, '09:00'))).response.status).toBe(201)
  expect((await book(owner, instant(TOMORROW, '11:00'))).response.status).toBe(409)
})

it('mover una cita sobre un horario tomado no cambia nada', async () => {
  const first = await booked(owner, instant(TOMORROW, '09:00'))
  const second = await booked(owner, instant(TOMORROW, '11:00'))
  const clash = await request(owner, `/appointments/${second.id}`, 'PATCH', {
    startsAt: instant(TOMORROW, '09:30'),
  })

  expect(clash.status).toBe(409)
  expect(await clash.json()).toEqual({ error: 'slot_taken' })

  /*
   * El lote de D1 se deshace entero: la cita sigue donde estaba y conserva sus
   * tramos, así que el horario de las once tampoco queda libre.
   */
  const stored = (await listDay(TOMORROW)).find((row) => row.id === second.id)

  expect(stored).toMatchObject({ startsAt: iso(TOMORROW, '11:00'), status: 'scheduled' })
  expect((await book(owner, instant(TOMORROW, '11:00'))).response.status).toBe(409)
  expect((await book(owner, instant(TOMORROW, '09:30'))).response.status).toBe(409)
  expect((await listDay(TOMORROW)).map((row) => row.id)).toEqual([first.id, second.id])
})

it('`no_show` libera el horario y `done` lo sigue ocupando', async () => {
  const missed = await booked(owner, instant(TOMORROW, '09:00'))
  const attended = await booked(owner, instant(TOMORROW, '13:00'))

  for (const [id, status] of [
    [missed.id, 'no_show'],
    [attended.id, 'done'],
  ] as const) {
    const response = await request(owner, `/appointments/${id}`, 'PATCH', { status })

    expect(response.status).toBe(200)
  }

  // La que no vino deja el tramo para otra; la atendida sigue ocupándolo.
  expect((await book(owner, instant(TOMORROW, '09:00'))).response.status).toBe(201)
  expect((await book(owner, instant(TOMORROW, '13:00'))).response.status).toBe(409)

  const { busy } = await availability(TOMORROW, staffId)

  expect(busy.map((window) => window.startsAt)).toEqual(
    expect.arrayContaining([iso(TOMORROW, '13:00')]),
  )
})

it('protege la agenda y las citas', async () => {
  const appointment = await booked(owner, instant(TOMORROW, '09:00'))
  const { from, to } = dayBounds(TOMORROW)
  const range = new URLSearchParams({ from, to })

  for (const [cookie, code] of [
    ['', 401],
    [visitor, 403],
  ] as const) {
    expect((await book(cookie, instant(TOMORROW, '11:00'))).response.status).toBe(code)
    expect((await request(cookie, `/appointments?${range}`)).status).toBe(code)
    expect(
      (await request(cookie, `/appointments/availability?from=${TOMORROW}&days=1`)).status,
    ).toBe(code)
    expect(
      (await request(cookie, `/appointments/${appointment.id}`, 'PATCH', { notes: 'No' })).status,
    ).toBe(code)
  }

  expect(
    (await request(owner, '/appointments/inexistente', 'PATCH', { status: 'cancelled' })).status,
  ).toBe(404)
})

it('no deja una cita que se pasa del cierre', async () => {
  // El horario cierra a las 17:00, así que una hora desde las 16:30 se pasa.
  const { response, body } = await book(owner, instant(TOMORROW, '16:30'))

  expect(response.status).toBe(400)
  expect(body).toEqual({ error: 'override_required' })

  // La última que entra entera sí se agenda: empieza a las 16:00 y cierra justo.
  const { body: fits } = await book(owner, instant(TOMORROW, '16:00'))

  expect(fits.data.endsAt).toBe(iso(TOMORROW, '17:00'))
})

it('deja corregir el estado de una cita que ya pasó', async () => {
  const past = new Date(Date.now() - 60 * 60_000).toISOString()
  // Agendar en el pasado pide la excepción, igual que salirse del horario.
  const appointment = await booked(owner, past, { override: true })
  const patch = (cookie: string, body: unknown) =>
    request(cookie, `/appointments/${appointment.id}`, 'PATCH', body)

  expect((await patch(owner, { status: 'no_show' })).status).toBe(200)

  // Volver a ocupar la agenda no vuelve a pedir la anticipación mínima: el
  // horario ya se ganó el día que se agendó, y marcar lo que pasó es rutina.
  expect((await patch(staff, { status: 'done' })).status).toBe(200)
  expect((await patch(staff, { status: 'scheduled' })).status).toBe(200)
})

it('recorta lo ocupado a la profesional que se pregunta', async () => {
  await booked(owner, instant(TOMORROW, '09:00'), {
    serviceId: otherServiceId,
    professionalId: ownerId,
  })
  await booked(owner, instant(TOMORROW, '11:00'))

  const own = await availability(TOMORROW, ownerId)

  expect(own.windows.every((window) => window.professionalId === ownerId)).toBe(true)
  expect(own.busy.map((window) => window.professionalId)).toEqual([ownerId])

  // Una profesional que no existe no tiene ventanas ni nada ocupado.
  const missing = await availability(TOMORROW, 'inexistente')

  expect(missing.windows).toEqual([])
  expect(missing.busy).toEqual([])
})
