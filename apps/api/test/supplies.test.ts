import { env } from 'cloudflare:test'
import { exports } from 'cloudflare:workers'
import { beforeAll, expect, it } from 'vite-plus/test'

const API = 'http://localhost:8788/api/v1'
const WEB_ORIGIN = 'http://localhost:3000'
const USER_NAME = 'Prueba de insumos'

type Supply = { id: string; name: string; stock: number; minStock: number; active: boolean }
type Movement = {
  kind: string
  quantity: number
  stockAfter: number
  note: string | null
  occurredOn: string
  userName: string
}
type SupplyList = { data: Array<Supply>; total: number; lowTotal: number }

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
  const email = `${role}.insumos@example.com`
  const response = await request('', '/auth/sign-up/email', 'POST', {
    email,
    password: 'secreta12345',
    name: USER_NAME,
  })
  await env.DB.prepare('UPDATE user SET role = ? WHERE email = ?').bind(role, email).run()

  return response.headers
    .getSetCookie()
    .map((value) => value.split(';')[0])
    .join('; ')
}

async function createSupply(name: string, initialStock: number, minStock = 0) {
  const fields = { name, unit: 'ml', initialStock, minStock }
  const response = await request(owner, '/supplies', 'POST', fields)

  expect(response.status).toBe(201)

  return (await response.json<{ data: Supply }>()).data
}

function move(id: string, movement: object) {
  return request(owner, `/supplies/${id}/movements`, 'POST', movement)
}

function entry(quantity: number) {
  return { kind: 'entry', quantity, occurredOn: '2026-12-20' }
}

async function listSupplies(query: string) {
  return (await request(owner, `/supplies?${query}`)).json<SupplyList>()
}

async function stockOf(name: string) {
  const { data } = await listSupplies(`q=${encodeURIComponent(name)}`)

  return data[0].stock
}

async function historyOf(id: string) {
  const response = await request(owner, `/supplies/${id}/movements`)

  return (await response.json<{ data: Array<Movement> }>()).data
}

beforeAll(async () => {
  owner = await signUpAs('owner')
  staff = await signUpAs('staff')
  visitor = await signUpAs('client')
})

it('crea el insumo con la existencia inicial como primer movimiento', async () => {
  const created = await createSupply('Ácido hialurónico', 12, 5)

  expect(created).toMatchObject({ stock: 12, minStock: 5, active: true })
  expect(await historyOf(created.id)).toMatchObject([
    { kind: 'initial', quantity: 12, stockAfter: 12, userName: USER_NAME },
  ])
})

it('rechaza un nombre repetido al crear y al editar', async () => {
  await createSupply('Algodón', 1)
  const other = await createSupply('Gasa', 1)

  const created = await request(owner, '/supplies', 'POST', {
    name: 'ALGODON',
    unit: 'g',
    initialStock: 0,
    minStock: 0,
  })
  const renamed = await request(owner, `/supplies/${other.id}`, 'PATCH', { name: 'algodón' })
  const unchanged = await request(owner, `/supplies/${other.id}`, 'PATCH', { name: 'Gasa' })

  expect([created.status, renamed.status, unchanged.status]).toEqual([409, 409, 200])
  expect(await created.json()).toEqual({ error: 'duplicate_supply' })
})

it('suma una entrada y la deja en el historial', async () => {
  const { id } = await createSupply('Guantes', 5)

  expect((await move(id, { ...entry(10), note: 'Factura 20' })).status).toBe(201)
  expect(await stockOf('Guantes')).toBe(15)
  expect((await historyOf(id))[0]).toMatchObject({
    kind: 'entry',
    quantity: 10,
    stockAfter: 15,
    note: 'Factura 20',
    occurredOn: '2026-12-20',
    userName: USER_NAME,
  })
})

it('rechaza entradas inválidas sin cambiar la existencia', async () => {
  const { id } = await createSupply('Jeringas', 5)

  for (const movement of [entry(0), entry(-3), entry(1.5), { kind: 'entry', quantity: 1 }]) {
    expect((await move(id, movement)).status).toBe(400)
  }

  expect(await stockOf('Jeringas')).toBe(5)
  expect(await historyOf(id)).toHaveLength(1)
})

it('no pierde entradas simultáneas', async () => {
  const { id } = await createSupply('Mascarillas', 0)

  await Promise.all([1, 2, 3, 4].map((quantity) => move(id, entry(quantity))))

  expect(await stockOf('Mascarillas')).toBe(10)
  expect((await historyOf(id))[0].stockAfter).toBe(10)
  // La suma cuenta todo el historial, aunque solo se pida una página.
  const lastPage = await request(owner, `/supplies/${id}/movements?limit=1&offset=0`)
  expect(await lastPage.json()).toMatchObject({ data: [{ stockAfter: 10 }], total: 5 })
})

it('ajusta por conteo con un motivo obligatorio', async () => {
  const { id } = await createSupply('Toallas', 8)

  const missing = await move(id, { kind: 'adjustment', countedStock: 6, note: ' ' })
  const negative = await move(id, { kind: 'adjustment', countedStock: -1, note: 'Conteo' })
  const counted = await move(id, { kind: 'adjustment', countedStock: 6, note: 'Conteo' })

  expect([missing.status, negative.status, counted.status]).toEqual([400, 400, 201])
  expect(await stockOf('Toallas')).toBe(6)
  expect((await historyOf(id))[0]).toMatchObject({
    kind: 'adjustment',
    quantity: -2,
    stockAfter: 6,
    note: 'Conteo',
  })
})

it('destaca los insumos en el mínimo hasta que una entrada los sube', async () => {
  const { id } = await createSupply('Sérum bajo', 6, 5)
  const isListed = async () =>
    (await listSupplies('view=low&limit=100')).data.some((row) => row.id === id)

  expect(await isListed()).toBe(false)
  await move(id, { kind: 'adjustment', countedStock: 5, note: 'Conteo' })
  expect(await isListed()).toBe(true)
  await move(id, entry(1))
  expect(await isListed()).toBe(false)
})

it('desactiva sin perder el historial', async () => {
  const { id } = await createSupply('Crema vieja', 3)

  expect((await request(owner, `/supplies/${id}`, 'PATCH', { active: false })).status).toBe(200)
  expect((await listSupplies('q=crema vieja')).total).toBe(0)
  expect((await listSupplies('q=crema vieja&view=inactive')).total).toBe(1)
  expect(await historyOf(id)).toHaveLength(1)

  const rejected = await move(id, entry(1))

  expect(rejected.status).toBe(409)
  expect(await rejected.json()).toEqual({ error: 'inactive_supply' })
})

it('guarda y reemplaza los insumos de un servicio', async () => {
  const first = await createSupply('Tónico', 5)
  const second = await createSupply('Peeling', 5)
  const service = await request(owner, '/services', 'POST', {
    slug: 'limpieza-insumos',
    name: 'Limpieza',
    durationMinutes: 60,
    priceCents: 100,
  })
  const { data } = await service.json<{ data: { id: string } }>()
  const path = `/services/${data.id}/supplies`
  const save = (supplies: Array<object>) => request(owner, path, 'PUT', { supplies })
  const read = async () => (await request(owner, path)).json()

  await save([
    { supplyId: first.id, quantity: 2 },
    { supplyId: second.id, quantity: 1 },
  ])
  const kept = [{ supplyId: first.id, quantity: 3 }]

  expect((await save(kept)).status).toBe(200)
  expect((await save([...kept, ...kept])).status).toBe(400)
  expect((await save([{ supplyId: 'no-existe', quantity: 1 }])).status).toBe(400)
  expect((await save([{ supplyId: first.id, quantity: 0 }])).status).toBe(400)
  expect(await read()).toEqual({ data: [{ ...kept[0], name: 'Tónico', brand: null, unit: 'ml' }] })
  expect((await save([])).status).toBe(200)
  expect(await read()).toEqual({ data: [] })
  expect((await request(owner, '/services/nada/supplies', 'PUT', { supplies: [] })).status).toBe(
    404,
  )
})

it('distingue el mismo insumo por su marca y busca por ella', async () => {
  const fields = { name: 'Protector', unit: 'ml', initialStock: 0, minStock: 0 }
  const create = (brand: string | null) => request(owner, '/supplies', 'POST', { ...fields, brand })
  const first = await create('Isdin')
  const second = await create('Eucerín')

  expect([first.status, second.status, (await create('ISDIN')).status]).toEqual([201, 201, 409])
  expect((await listSupplies('q=eucerin')).data).toMatchObject([{ brand: 'Eucerín' }])

  const { data } = await second.json<{ data: Supply }>()
  const rename = (brand: string | null) =>
    request(owner, `/supplies/${data.id}`, 'PATCH', { brand })

  expect((await rename('Isdin')).status).toBe(409)
  expect((await rename(null)).status).toBe(200)
  expect((await listSupplies('q=eucerin')).total).toBe(0)
})

it('solo acepta unidades de la lista', async () => {
  const fields = { name: 'Unidad libre', unit: 'gr', initialStock: 0, minStock: 0 }

  expect((await request(owner, '/supplies', 'POST', fields)).status).toBe(400)
})

it('registra proveedores y los enlaza a un insumo', async () => {
  const save = (body: object) => request(owner, '/suppliers', 'POST', body)
  const created = await save({ name: 'Distribuidora Médica', phone: '8888-1111', notes: 'Ana' })
  const { data } = await created.json<{ data: { id: string } }>()
  const { id } = await createSupply('Vendas', 1)
  const link = (supplierId: string | null) =>
    request(owner, `/supplies/${id}`, 'PATCH', { supplierId })

  expect(created.status).toBe(201)
  expect((await save({ name: 'distribuidora medica' })).status).toBe(409)
  expect((await save({ name: 'Otra', email: 'incompleto' })).status).toBe(400)
  expect(await (await link(data.id)).json()).toMatchObject({ data: { supplierId: data.id } })

  const unknown = await link('no-existe')

  expect(unknown.status).toBe(409)
  expect(await unknown.json()).toEqual({ error: 'unknown_supplier' })
  expect(await (await link(null)).json()).toMatchObject({ data: { supplierId: null } })

  const path = `/suppliers/${data.id}`

  expect((await request(owner, path, 'PATCH', { email: 'ventas@example.com' })).status).toBe(200)
  expect(await (await request(staff, '/suppliers')).json()).toMatchObject({
    data: [{ name: 'Distribuidora Médica', email: 'ventas@example.com', notes: 'Ana' }],
  })
  expect((await request(staff, path, 'PATCH', { name: 'X' })).status).toBe(403)
  expect((await request(visitor, '/suppliers')).status).toBe(403)
  expect((await request(owner, '/suppliers/nada', 'PATCH', { name: 'X' })).status).toBe(404)
})

it('respeta los permisos de cada rol', async () => {
  const { id } = await createSupply('Alcohol', 1)

  expect((await request(staff, '/supplies')).status).toBe(200)
  expect((await request(staff, `/supplies/${id}/movements`, 'POST', entry(1))).status).toBe(403)
  expect((await request(staff, '/supplies', 'POST', {})).status).toBe(403)
  expect((await request(visitor, '/supplies')).status).toBe(403)
  expect((await request(owner, '/supplies/nada/movements')).status).toBe(404)
})
