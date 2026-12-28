import { env } from 'cloudflare:test'
import { exports } from 'cloudflare:workers'
import { dayInCostaRica } from '@septima/shared'
import { beforeAll, expect, it } from 'vite-plus/test'

const API = 'http://localhost:8788/api/v1'
const WEB_ORIGIN = 'http://localhost:3000'
const DAY_MS = 86_400_000
const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0])

type Post = {
  id: string
  title: string
  body: string
  status: string
  imageKey: string | null
  startsOn: string | null
  publishedAt: string | null
}

let owner = ''
let staff = ''

function dayFromToday(days: number) {
  return dayInCostaRica(new Date(Date.now() + days * DAY_MS))
}

function send(cookie: string, path: string, method: string, fields: object, image?: Uint8Array) {
  const form = new FormData()
  form.set('fields', JSON.stringify(fields))

  if (image) {
    form.set('image', new File([image], 'foto.png', { type: 'image/png' }))
  }

  return exports.default.fetch(`${API}${path}`, {
    method,
    headers: { origin: WEB_ORIGIN, cookie },
    body: form,
  })
}

async function signUpAs(role: string) {
  const email = `${role}.contenido@example.com`
  const response = await exports.default.fetch(`${API}/auth/sign-up/email`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', origin: WEB_ORIGIN },
    body: JSON.stringify({ email, password: 'secreta12345', name: 'Prueba de contenido' }),
  })
  await env.DB.prepare('UPDATE user SET role = ? WHERE email = ?').bind(role, email).run()

  return response.headers
    .getSetCookie()
    .map((value) => value.split(';')[0])
    .join('; ')
}

async function createPost(fields: object, image?: Uint8Array) {
  const base = { kind: 'news', body: 'Texto', status: 'published' }
  const response = await send(owner, '/posts', 'POST', { ...base, ...fields }, image)

  expect(response.status).toBe(201)

  return (await response.json<{ data: Post }>()).data
}

async function list(cookie = '', query = '') {
  const response = await exports.default.fetch(`${API}/posts?limit=100&${query}`, {
    headers: { cookie },
  })

  return (await response.json<{ data: Array<Post> }>()).data
}

async function titles(cookie = '', query = '') {
  return (await list(cookie, query)).map((post) => post.title)
}

function readImage(key: string | null) {
  return exports.default.fetch(`${API}/posts/images/${key}`)
}

beforeAll(async () => {
  owner = await signUpAs('owner')
  staff = await signUpAs('staff')
})

it('muestra lo publicado en el sitio y guarda la fecha', async () => {
  const created = await createPost({ kind: 'faq', title: '¿Atienden sábados?' })

  expect(created.publishedAt).not.toBeNull()
  expect(await titles()).toContain('¿Atienden sábados?')
})

it('muestra los borradores solo en el panel hasta publicarlos', async () => {
  const { id } = await createPost({ title: 'Borrador', status: 'draft' })

  expect(await titles()).not.toContain('Borrador')
  expect(await titles(staff)).not.toContain('Borrador')
  expect(await titles(owner)).toContain('Borrador')

  await send(owner, `/posts/${id}`, 'PATCH', { status: 'published' })

  expect(await titles()).toContain('Borrador')
})

it('rechaza una publicación sin título o sin texto', async () => {
  const fields = { kind: 'news', title: ' ', body: 'Texto', status: 'published' }

  expect((await send(owner, '/posts', 'POST', fields)).status).toBe(400)
  expect((await send(owner, '/posts', 'POST', { ...fields, title: 'A', body: '' })).status).toBe(
    400,
  )
})

it('edita y archiva sin borrar', async () => {
  const { id } = await createPost({ title: 'Horario viejo' })

  await send(owner, `/posts/${id}`, 'PATCH', { title: 'Horario nuevo' })
  expect(await titles()).toContain('Horario nuevo')

  await send(owner, `/posts/${id}`, 'PATCH', { status: 'archived' })
  expect(await titles()).not.toContain('Horario nuevo')
  expect(await titles(owner, 'status=archived')).toContain('Horario nuevo')
})

it('respeta la vigencia de las noticias', async () => {
  await createPost({ title: 'Mañana', startsOn: dayFromToday(1) })
  await createPost({ title: 'Ayer', endsOn: dayFromToday(-1) })
  await createPost({ title: 'Solo hoy', startsOn: dayFromToday(0), endsOn: dayFromToday(0) })

  const visible = await titles()

  expect(visible).toContain('Solo hoy')
  expect(visible).not.toContain('Mañana')
  expect(visible).not.toContain('Ayer')
})

it('rechaza un fin anterior al inicio, también al editar una sola fecha', async () => {
  const period = { startsOn: '2026-12-20', endsOn: '2026-12-10' }
  const fields = { kind: 'news', title: 'Fechas', body: 'Texto' }
  const created = await send(owner, '/posts', 'POST', { ...fields, ...period })
  const { id } = await createPost({ title: 'Fechas', startsOn: '2026-12-20' })
  const edited = await send(owner, `/posts/${id}`, 'PATCH', { endsOn: '2026-12-10' })

  expect([created.status, edited.status]).toEqual([400, 400])
  expect(await edited.json()).toEqual({ error: 'invalid_period' })
})

it('guarda, reemplaza y quita la imagen', async () => {
  const { id, imageKey } = await createPost({ title: 'Con foto' }, PNG)
  const served = await readImage(imageKey)

  expect(served.headers.get('content-type')).toBe('image/png')
  expect(new Uint8Array(await served.arrayBuffer())).toEqual(PNG)

  const replaced = await send(owner, `/posts/${id}`, 'PATCH', {}, PNG)
  const { data } = await replaced.json<{ data: Post }>()

  expect(data.imageKey).not.toBe(imageKey)
  expect((await readImage(imageKey)).status).toBe(404)

  await send(owner, `/posts/${id}`, 'PATCH', { removeImage: true })
  expect((await readImage(data.imageKey)).status).toBe(404)
})

it('rechaza un archivo que no es imagen o que pesa demasiado', async () => {
  const fields = { kind: 'news', title: 'Archivo', body: 'Texto' }
  const text = await send(owner, '/posts', 'POST', fields, new TextEncoder().encode('<svg></svg>'))
  const heavy = new Uint8Array(5 * 1024 * 1024 + 1)
  heavy.set(PNG)

  expect(await text.json()).toEqual({ error: 'invalid_image' })
  expect((await send(owner, '/posts', 'POST', fields, heavy)).status).toBe(400)
})

it('ordena las preguntas frecuentes', async () => {
  await env.DB.prepare('DELETE FROM post').run()
  const created = []

  for (const title of ['Uno', 'Dos', 'Tres']) {
    created.push(await createPost({ kind: 'faq', title }))
  }

  expect(await titles('', 'kind=faq')).toEqual(['Uno', 'Dos', 'Tres'])

  const [first, second, third] = created.map((post) => post.id)
  const response = await exports.default.fetch(`${API}/posts/order`, {
    method: 'PUT',
    headers: { 'content-type': 'application/json', origin: WEB_ORIGIN, cookie: owner },
    body: JSON.stringify({ ids: [third, first, second] }),
  })

  expect(response.status).toBe(204)
  expect(await titles('', 'kind=faq')).toEqual(['Tres', 'Uno', 'Dos'])
})

it('solo deja escribir a quien tiene permiso', async () => {
  const fields = { kind: 'faq', title: 'Intento', body: 'Texto' }
  const { id } = await createPost({ title: 'Ajena' })

  expect((await send('', '/posts', 'POST', fields)).status).toBe(401)
  expect((await send(staff, '/posts', 'POST', fields)).status).toBe(403)
  expect((await send(staff, `/posts/${id}`, 'PATCH', { title: 'Cambio' })).status).toBe(403)
  expect((await send(owner, '/posts/nada', 'PATCH', { title: 'Cambio' })).status).toBe(404)
})
