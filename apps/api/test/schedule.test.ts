import { env } from 'cloudflare:test'
import { exports } from 'cloudflare:workers'
import { beforeAll, beforeEach, expect, it } from 'vitest'

/**
 * El horario de atención y lo que se sale de él, contra la base real. Las
 * pruebas comparten la base del archivo, así que la agenda se limpia antes de
 * cada una: la semana que escribe una no la ve la siguiente y los valores por
 * omisión se pueden leer de verdad.
 *
 * Las horas van en hora de Costa Rica, que es la que ve el panel, y las fechas
 * como instantes: `-06:00` está escrito a mano porque el Worker corre en UTC.
 */
const API = 'http://localhost:8788/api/v1'
const WEB_ORIGIN = 'http://localhost:3000'
const LOCAL_OFFSET = '-06:00'

type OpeningRange = {
  id: string
  userId: string | null
  weekday: number
  opens: string
  closes: string
}
type Weekday = { weekday: number; opens: string; closes: string }
type Settings = { slotMinutes: number }
type ScheduleBody = { data: { ranges: Array<OpeningRange>; settings: Settings } }
type ExceptionRow = {
  id: string
  userId: string | null
  kind: string
  startsAt: string
  endsAt: string
  reason: string | null
  userName: string
}

let owner = ''
let ownerId = ''
let staff = ''
let staffId = ''
let visitor = ''

function request(cookie: string, path: string, method = 'GET', body?: unknown) {
  return exports.default.fetch(`${API}${path}`, {
    method,
    headers: { 'content-type': 'application/json', origin: WEB_ORIGIN, cookie },
    body: body === undefined ? undefined : JSON.stringify(body),
  })
}

async function signUpAs(role: string, name: string) {
  const email = `${role}.horario@example.com`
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

/** Un instante del día local que muestra el panel. */
function at(day: string, time: string) {
  return new Date(`${day}T${time}:00${LOCAL_OFFSET}`)
}

/** Drizzle guarda los instantes como enteros: segundos, no milisegundos. */
function stored(date: Date) {
  return Math.floor(date.getTime() / 1000)
}

async function schedule(cookie = owner) {
  const response = await request(cookie, '/schedule')
  expect(response.status).toBe(200)

  return (await response.json<ScheduleBody>()).data
}

function sorted(week: ReadonlyArray<Weekday>) {
  return [...week].sort(
    (left, right) => left.weekday - right.weekday || left.opens.localeCompare(right.opens),
  )
}

/** La semana de un ámbito, sin identificadores: el id cambia en cada reemplazo. */
async function weekOf(userId: string | null) {
  const { ranges } = await schedule()

  return sorted(
    ranges
      .filter((range) => range.userId === userId)
      .map(({ weekday, opens, closes }) => ({ weekday, opens, closes })),
  )
}

async function settingsOf() {
  return (await schedule()).settings
}

type Policies = {
  name: string
  nameRest: string
  about: string
  place: string
  address: string
  whatsapp: string | null
  instagram: string | null
  minAdvanceMinutes: number
  cancelHours: number
}

/** Las políticas del centro, que es donde vive la anticipación de la agenda. */
async function policiesOf() {
  const response = await request(owner, '/clinic/settings')
  expect(response.status).toBe(200)

  return (await response.json<{ data: Policies }>()).data
}

async function exceptionsIn(day: string) {
  const from = at(day, '00:00').toISOString()
  const to = at(day, '23:59').toISOString()
  const response = await request(owner, `/schedule/exceptions?from=${from}&to=${to}`)
  expect(response.status).toBe(200)

  return (await response.json<{ data: Array<ExceptionRow> }>()).data
}

async function slotsOfScope(exceptionId: string) {
  const { results } = await env.DB.prepare(
    'SELECT professionalId, startsAt FROM agendaSlot WHERE exceptionId = ? ORDER BY startsAt',
  )
    .bind(exceptionId)
    .all<{ professionalId: string; startsAt: number }>()

  return results
}

const businessWeek: ReadonlyArray<Weekday> = [
  { weekday: 1, opens: '09:00', closes: '13:00' },
  { weekday: 1, opens: '14:00', closes: '18:00' },
  { weekday: 2, opens: '09:00', closes: '18:00' },
  { weekday: 3, opens: '09:00', closes: '18:00' },
  { weekday: 4, opens: '09:00', closes: '18:00' },
  { weekday: 5, opens: '09:00', closes: '18:00' },
  { weekday: 6, opens: '09:00', closes: '12:00' },
]

beforeAll(async () => {
  const ownerAccount = await signUpAs('owner', 'Dueña del salón')
  const staffAccount = await signUpAs('staff', 'Colaboradora del salón')

  owner = ownerAccount.cookie
  ownerId = ownerAccount.id
  staff = staffAccount.cookie
  staffId = staffAccount.id
  visitor = (await signUpAs('client', 'Clienta del salón')).cookie
})

beforeEach(async () => {
  // Los tramos del bloqueo se van con su excepción, pero se borran primero para
  // no depender del orden en que D1 resuelve las claves foráneas.
  for (const table of ['agendaSlot', 'calendarException', 'openingRange']) {
    await env.DB.prepare(`DELETE FROM ${table}`).run()
  }

  // Cómo late la agenda vive en la fila del centro, junto a sus políticas, así
  // que se vuelve a lo que trae el despliegue antes de cada prueba.
  await env.DB.prepare('UPDATE clinic SET slotMinutes = 15, minAdvanceMinutes = 30').run()
})

it('lee el horario vacío con los ajustes por omisión', async () => {
  const response = await request(owner, '/schedule')

  expect(response.status).toBe(200)
  // Sin nada guardado, la agenda late cada 15 minutos.
  expect(await response.json()).toEqual({
    data: { ranges: [], settings: { slotMinutes: 15 } },
  })
})

it('publica solo el horario del negocio, sin sesión', async () => {
  await request(owner, '/schedule', 'PUT', {
    ranges: [{ weekday: 2, opens: '11:00', closes: '19:00' }],
  })
  await request(owner, '/schedule', 'PUT', {
    userId: staffId,
    ranges: [{ weekday: 3, opens: '14:00', closes: '19:00' }],
  })

  expect(await (await request('', '/schedule/hours')).json()).toEqual({
    data: [{ day: 2, opens: '11:00', closes: '19:00' }],
  })
})

it('reemplaza la semana del negocio y repetirla no duplica tramos', async () => {
  const response = await request(owner, '/schedule', 'PUT', { ranges: businessWeek })

  expect(response.status).toBe(200)
  expect(await weekOf(null)).toEqual(sorted(businessWeek))

  // Reemplazar es idempotente: el panel manda la semana entera y no persigue filas.
  expect((await request(owner, '/schedule', 'PUT', { ranges: businessWeek })).status).toBe(200)
  expect(await weekOf(null)).toEqual(sorted(businessWeek))

  // Y lo que se manda es la semana, no un agregado: el tramo que falta se borra.
  const shortWeek = [{ weekday: 2, opens: '10:00', closes: '16:00' }]
  expect((await request(owner, '/schedule', 'PUT', { ranges: shortWeek })).status).toBe(200)
  expect(await weekOf(null)).toEqual(shortWeek)
})

it('guarda la semana de una profesional sin tocar la del negocio', async () => {
  await request(owner, '/schedule', 'PUT', {
    ranges: [{ weekday: 1, opens: '09:00', closes: '13:00' }],
    settings: { slotMinutes: 20 },
  })

  const response = await request(owner, '/schedule', 'PUT', {
    userId: staffId,
    ranges: [{ weekday: 3, opens: '14:00', closes: '19:00' }],
    // Cómo late la agenda es del negocio: el ámbito de una profesional lo ignora.
    settings: { slotMinutes: 5 },
  })

  expect(response.status).toBe(200)
  expect(await weekOf(null)).toEqual([{ weekday: 1, opens: '09:00', closes: '13:00' }])
  expect(await weekOf(staffId)).toEqual([{ weekday: 3, opens: '14:00', closes: '19:00' }])
  expect(await settingsOf()).toEqual({ slotMinutes: 20 })
})

it('rechaza un tramo que cierra antes de abrir o que no dura nada', async () => {
  for (const range of [
    { weekday: 1, opens: '18:00', closes: '09:00' },
    { weekday: 1, opens: '10:00', closes: '10:00' },
    { weekday: 7, opens: '09:00', closes: '10:00' },
    { weekday: 1, opens: '9:00', closes: '10:00' },
  ]) {
    const response = await request(owner, '/schedule', 'PUT', { ranges: [range] })

    expect(response.status).toBe(400)
    expect(await response.json()).toMatchObject({ error: 'invalid_body' })
  }

  // Nada de eso se guardó: el horario sigue vacío.
  expect(await weekOf(null)).toEqual([])
})

it('guarda la grilla de los turnos y la conserva al cambiar la semana', async () => {
  const response = await request(owner, '/schedule', 'PUT', {
    ranges: [],
    settings: { slotMinutes: 20 },
  })

  expect(response.status).toBe(200)
  expect(await settingsOf()).toEqual({ slotMinutes: 20 })

  // Cambiar la semana sin ajustes no la toca.
  await request(owner, '/schedule', 'PUT', {
    ranges: [{ weekday: 2, opens: '09:00', closes: '10:00' }],
  })
  expect(await settingsOf()).toEqual({ slotMinutes: 20 })

  for (const invalid of [{ slotMinutes: 4 }, { slotMinutes: 121 }]) {
    const rejected = await request(owner, '/schedule', 'PUT', { ranges: [], settings: invalid })

    expect(rejected.status).toBe(400)
  }

  expect(await settingsOf()).toEqual({ slotMinutes: 20 })

  // La anticipación se guarda con las políticas del centro, no con el horario.
  const policies = await request(owner, '/clinic/settings', 'PUT', {
    ...(await policiesOf()),
    minAdvanceMinutes: 45,
  })

  expect(policies.status).toBe(200)
  expect((await policiesOf()).minAdvanceMinutes).toBe(45)
})

it('rechaza una anticipación que se sale de los días que admite', async () => {
  const rejected = await request(owner, '/clinic/settings', 'PUT', {
    ...(await policiesOf()),
    minAdvanceMinutes: -1,
  })

  expect(rejected.status).toBe(400)
})

it('no deja que una profesional sin el permiso cambie el horario ni los ajustes', async () => {
  /*
   * Un rol que atiende clientas —`client:update` la vuelve profesional— pero que
   * solo puede leer la agenda: es el caso de quien atiende sin administrar.
   */
  await env.DB.prepare(
    "INSERT INTO role (slug, label, rank, isDefault, createdAt, updatedAt) VALUES ('agenda', 'Agenda de prueba', 15, 0, unixepoch(), unixepoch())",
  ).run()

  for (const [resource, action] of [
    ['schedule', 'read'],
    ['client', 'update'],
  ] as const) {
    await env.DB.prepare('INSERT INTO rolePermission (roleSlug, resource, action) VALUES (?, ?, ?)')
      .bind('agenda', resource, action)
      .run()
  }

  const professional = await signUpAs('agenda', 'Profesional sin permiso')
  const me = await request(professional.cookie, '/me')
  const { data } = await me.json<{ data: { permissions: Array<string> } }>()

  expect(data.permissions).toEqual(expect.arrayContaining(['schedule:read', 'client:update']))
  expect(data.permissions).not.toContain('schedule:update')

  expect((await request(professional.cookie, '/schedule')).status).toBe(200)

  const week = await request(professional.cookie, '/schedule', 'PUT', {
    ranges: [{ weekday: 1, opens: '09:00', closes: '10:00' }],
  })

  expect(week.status).toBe(403)
  expect(await week.json()).toEqual({ error: 'forbidden' })

  // Los ajustes viajan por la misma puerta, así que tampoco pasan.
  const settings = await request(professional.cookie, '/schedule', 'PUT', {
    ranges: [],
    settings: { slotMinutes: 60 },
  })

  expect(settings.status).toBe(403)

  const exception = await request(professional.cookie, '/schedule/exceptions', 'POST', {
    kind: 'closed',
    startsAt: at('2027-01-11', '00:00').toISOString(),
    endsAt: at('2027-01-11', '23:59').toISOString(),
  })

  expect(exception.status).toBe(403)
  expect(await weekOf(null)).toEqual([])
  expect(await settingsOf()).toEqual({ slotMinutes: 15 })
})

it('crea y borra las tres clases de excepción', async () => {
  const day = '2027-01-15'
  const exceptions = [
    { kind: 'closed', opens: '00:00', closes: '23:59', reason: 'Feriado' },
    { kind: 'open', opens: '08:00', closes: '09:00', reason: null },
    { kind: 'block', opens: '12:00', closes: '13:00', reason: 'Almuerzo' },
  ]
  const created: Array<ExceptionRow> = []

  for (const { kind, opens, closes, reason } of exceptions) {
    const startsAt = at(day, opens).toISOString()
    const response = await request(owner, '/schedule/exceptions', 'POST', {
      kind,
      startsAt,
      endsAt: at(day, closes).toISOString(),
      reason,
    })
    const { data } = await response.json<{ data: ExceptionRow }>()

    expect(response.status).toBe(201)
    expect(data).toMatchObject({
      userId: null,
      kind,
      reason,
      startsAt,
      userName: 'Dueña del salón',
    })
    created.push(data)
  }

  const listed = await exceptionsIn(day)

  expect(listed.map((exception) => exception.kind)).toEqual(['closed', 'open', 'block'])
  expect(listed.map((exception) => exception.id)).toEqual(created.map((exception) => exception.id))

  for (const exception of created) {
    expect((await request(owner, `/schedule/exceptions/${exception.id}`, 'DELETE')).status).toBe(
      204,
    )
  }

  expect(await exceptionsIn(day)).toEqual([])
})

it('rechaza excepciones con la hora al revés o de una clase que no existe', async () => {
  const day = '2027-01-18'

  for (const exception of [
    {
      kind: 'closed',
      startsAt: at(day, '12:00').toISOString(),
      endsAt: at(day, '09:00').toISOString(),
    },
    {
      kind: 'vacaciones',
      startsAt: at(day, '09:00').toISOString(),
      endsAt: at(day, '12:00').toISOString(),
    },
  ]) {
    const response = await request(owner, '/schedule/exceptions', 'POST', exception)

    expect(response.status).toBe(400)
    expect(await response.json()).toMatchObject({ error: 'invalid_body' })
  }

  expect(await exceptionsIn(day)).toEqual([])
})

it('un bloqueo ocupa sus tramos de agenda', async () => {
  const day = '2027-01-20'
  const response = await request(owner, '/schedule/exceptions', 'POST', {
    kind: 'block',
    startsAt: at(day, '10:00').toISOString(),
    endsAt: at(day, '11:00').toISOString(),
    reason: 'Inventario',
  })
  const { data } = await response.json<{ data: ExceptionRow }>()

  expect(response.status).toBe(201)

  /*
   * Un bloqueo del negocio vale para todas: ocupa el tramo de cada profesional
   * en la grilla de 15 minutos, que son cuatro turnos en una hora.
   */
  const slots = await slotsOfScope(data.id)
  const expected = ['10:00', '10:15', '10:30', '10:45'].map((time) => stored(at(day, time)))
  const professionals = new Set(slots.map((slot) => slot.professionalId))

  for (const professionalId of [ownerId, staffId]) {
    expect(professionals.has(professionalId)).toBe(true)
  }
  expect(slots).toHaveLength(professionals.size * expected.length)

  for (const professionalId of professionals) {
    expect(
      slots.filter((slot) => slot.professionalId === professionalId).map((slot) => slot.startsAt),
    ).toEqual(expected)
  }

  // Un bloqueo con dueña ocupa solo el tramo de ella.
  const own = await request(owner, '/schedule/exceptions', 'POST', {
    kind: 'block',
    userId: staffId,
    startsAt: at(day, '14:00').toISOString(),
    endsAt: at(day, '14:30').toISOString(),
  })
  const ownData = (await own.json<{ data: ExceptionRow }>()).data

  expect(own.status).toBe(201)
  expect(await slotsOfScope(ownData.id)).toEqual([
    { professionalId: staffId, startsAt: stored(at(day, '14:00')) },
    { professionalId: staffId, startsAt: stored(at(day, '14:15')) },
  ])

  // Borrar el bloqueo se lleva sus tramos: la llave foránea borra en cascada.
  expect((await request(owner, `/schedule/exceptions/${data.id}`, 'DELETE')).status).toBe(204)
  expect(await slotsOfScope(data.id)).toEqual([])
})

it('protege el horario y sus excepciones', async () => {
  for (const [cookie, code] of [
    ['', 401],
    [visitor, 403],
  ] as const) {
    expect((await request(cookie, '/schedule')).status).toBe(code)
    expect((await request(cookie, '/schedule/exceptions')).status).toBe(code)
    expect((await request(cookie, '/schedule', 'PUT', { ranges: [] })).status).toBe(code)
    expect(
      (
        await request(cookie, '/schedule/exceptions', 'POST', {
          kind: 'closed',
          startsAt: at('2027-01-22', '00:00').toISOString(),
          endsAt: at('2027-01-22', '23:59').toISOString(),
        })
      ).status,
    ).toBe(code)
    expect((await request(cookie, '/schedule/exceptions/x', 'DELETE')).status).toBe(code)
  }

  // La colaboradora sí puede: la agenda la llevan las dos.
  expect((await request(staff, '/schedule')).status).toBe(200)
  expect(
    (
      await request(staff, '/schedule', 'PUT', {
        ranges: [{ weekday: 0, opens: '09:00', closes: '11:00' }],
      })
    ).status,
  ).toBe(200)
})

it('rechaza dos tramos que abren a la misma hora', async () => {
  await request(owner, '/schedule', 'PUT', {
    ranges: [{ weekday: 1, opens: '08:00', closes: '09:00' }],
  })

  const response = await request(owner, '/schedule', 'PUT', {
    ranges: [
      { weekday: 1, opens: '09:00', closes: '10:00' },
      { weekday: 1, opens: '09:00', closes: '12:00' },
    ],
  })

  // El contrato lo frena antes de la tabla, así que el panel recibe el 400 de
  // un cuerpo inválido y no el error de la llave única.
  expect(response.status).toBe(400)
  expect(await weekOf(null)).toEqual([{ weekday: 1, opens: '08:00', closes: '09:00' }])
})

it('no guarda un bloqueo de una profesional que no existe', async () => {
  const day = '2027-01-25'
  const response = await request(owner, '/schedule/exceptions', 'POST', {
    kind: 'block',
    userId: 'inexistente',
    startsAt: at(day, '10:00').toISOString(),
    endsAt: at(day, '11:00').toISOString(),
  })

  // Un identificador que no está es un 404, como en el resto de la agenda.
  expect(response.status).toBe(404)
  expect(await response.json()).toEqual({ error: 'not_found' })
  expect(await exceptionsIn(day)).toEqual([])
})
