import { env } from 'cloudflare:test'
import { exports } from 'cloudflare:workers'
import { beforeAll, expect, it } from 'vitest'
import { LOGO_PHOTO_KEY } from '@septima/shared'
import type { HomeContent } from '@septima/shared'

const API = 'http://localhost:8788/api/v1'
const WEB_ORIGIN = 'http://localhost:3000'
const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0])
const TEXTS = {
  sloganDoc: paragraph('Belleza consciente', { bold: true }),
  missionDoc: paragraph('Cuidar'),
  visionDoc: paragraph('Crecer'),
}

let owner = ''
let staff = ''
let seededPhotos: HomeContent['heroPhotos'] = []

function paragraph(text: string, marks: object = {}) {
  return [{ type: 'p', children: [{ text, ...marks }] }]
}

function request(cookie: string, path: string, method = 'GET', body?: BodyInit) {
  const headers = new Headers({ origin: WEB_ORIGIN, cookie })

  if (typeof body === 'string') {
    headers.set('content-type', 'application/json')
  }

  return exports.default.fetch(`${API}${path}`, { method, headers, body })
}

async function signUpAs(role: string) {
  const email = `${role}.portada@example.com`
  const fields = { email, password: 'secreta12345', name: 'Prueba de portada' }
  const response = await request('', '/auth/sign-up/email', 'POST', JSON.stringify(fields))
  await env.DB.prepare('UPDATE user SET role = ? WHERE email = ?').bind(role, email).run()

  return response.headers
    .getSetCookie()
    .map((value) => value.split(';')[0])
    .join('; ')
}

function upload(cookie: string, content: Uint8Array | string) {
  const form = new FormData()
  form.set('image', new File([content], 'foto.png', { type: 'image/png' }))

  return request(cookie, '/clinic/images', 'POST', form)
}

async function uploadPhoto(label: string) {
  const response = await upload(owner, PNG)
  const { data } = await response.json<{ data: { imageKey: string } }>()

  return { imageKey: data.imageKey, label }
}

function save(content: object, cookie = owner) {
  return request(cookie, '/clinic', 'PUT', JSON.stringify({ ...TEXTS, heroPhotos: [], ...content }))
}

async function read() {
  return (await request('', '/clinic')).json()
}

async function imageStatus(key: string) {
  const response = await request('', `/clinic/images/${key}`)
  await response.arrayBuffer()

  return response.status
}

beforeAll(async () => {
  owner = await signUpAs('owner')
  staff = await signUpAs('staff')
  const response = await request('', '/clinic')
  seededPhotos = (await response.json<{ data: HomeContent }>()).data.heroPhotos
})

it('guarda los textos y las fotos en orden, y cualquiera los lee', async () => {
  const first = await uploadPhoto('Faciales')
  const second = await uploadPhoto('Masajes')

  expect((await save({ heroPhotos: [first, second] })).status).toBe(200)
  expect((await save({ heroPhotos: [second, first], visionDoc: paragraph('') })).status).toBe(200)
  expect(await read()).toEqual({
    data: { ...TEXTS, visionDoc: paragraph(''), heroPhotos: [second, first] },
  })
})

it('lee con formato lo que se guardó solo como texto', async () => {
  await save({})
  await env.DB.prepare('UPDATE clinic SET sloganDoc = NULL').run()

  expect(await read()).toEqual({
    data: { ...TEXTS, sloganDoc: paragraph('Belleza consciente'), heroPhotos: [] },
  })
})

it('borra el archivo de la foto que se quita y conserva las demás', async () => {
  const kept = await uploadPhoto('Se queda')
  const removed = await uploadPhoto('Se va')

  await save({ heroPhotos: [kept, removed] })
  await save({ heroPhotos: [kept] })

  expect(await imageStatus(kept.imageKey)).toBe(200)
  expect(await imageStatus(removed.imageKey)).toBe(404)
})

it('rechaza datos y archivos inválidos sin cambiar lo guardado', async () => {
  await save({})
  const photo = await uploadPhoto('Foto')
  const invalid = [
    { sloganDoc: paragraph(' ') },
    { sloganDoc: paragraph('x'.repeat(121)) },
    { missionDoc: paragraph('x'.repeat(301)) },
    { visionDoc: [{ type: 'script', children: [{ text: 'x' }] }] },
    { heroPhotos: [photo, photo] },
    { heroPhotos: [{ ...photo, label: '' }] },
    { heroPhotos: [{ ...photo, imageKey: crypto.randomUUID() }] },
  ]

  for (const content of invalid) {
    expect((await save(content)).status).toBe(400)
  }

  expect((await upload(owner, 'no es una imagen')).status).toBe(400)
  expect((await request(owner, '/clinic/images', 'POST', '{}')).status).toBe(400)
  expect(await read()).toEqual({ data: { ...TEXTS, heroPhotos: [] } })
})

it('trae el logo de primero en el carrusel y deja quitarlo', async () => {
  const logo = { imageKey: LOGO_PHOTO_KEY, label: 'Logo de Séptima Beauty Clinic' }

  expect(seededPhotos[0]).toEqual(logo)
  expect(seededPhotos).toHaveLength(5)
  await env.DB.prepare('UPDATE clinic SET heroPhotos = ?')
    .bind(JSON.stringify([logo]))
    .run()
  expect((await save({ heroPhotos: [logo] })).status).toBe(200)
  expect((await save({ heroPhotos: [] })).status).toBe(200)
  expect(await read()).toMatchObject({ data: { heroPhotos: [] } })
})

it('solo deja cambiarla a quien puede editar el contenido', async () => {
  expect((await save({}, '')).status).toBe(401)
  expect((await save({}, staff)).status).toBe(403)
  expect((await upload(staff, PNG)).status).toBe(403)
})

const SETTINGS = {
  name: 'Séptima',
  nameRest: 'Beauty Clinic',
  about: 'Un espacio de bienestar.',
  place: 'Heredia centro',
  address: '100 m norte del parque',
  whatsapp: '50688887777',
  email: 'hola@example.com',
  instagram: 'https://www.instagram.com/septima_beauty_clinic',
  minAdvanceMinutes: 60,
  cancelHours: 48,
}

function saveSettings(content: object, cookie = owner) {
  return request(cookie, '/clinic/settings', 'PUT', JSON.stringify({ ...SETTINGS, ...content }))
}

async function readSettings() {
  return (await request('', '/clinic/settings')).json()
}

it('parte con las políticas de siempre y guarda las nuevas con su responsable', async () => {
  expect(await readSettings()).toMatchObject({ data: { minAdvanceMinutes: 30, cancelHours: 24 } })

  await save({})
  const home = await read()

  expect((await saveSettings({})).status).toBe(200)
  expect(await readSettings()).toEqual({ data: SETTINGS })
  expect(await read()).toEqual(home)
  expect(await env.DB.prepare('SELECT userName FROM clinic').first('userName')).toBe(
    'Prueba de portada',
  )
})

it('rechaza una configuración inválida sin cambiar ningún valor', async () => {
  await saveSettings({})
  const invalid = [
    { address: ' ' },
    { whatsapp: '506ABC87777' },
    { whatsapp: '88887777' },
    { email: 'sin-arroba' },
    { instagram: 'https://example.com/septima' },
    { minAdvanceMinutes: -1 },
    { cancelHours: -1 },
    { cancelHours: 1.5 },
  ]

  for (const content of invalid) {
    expect((await saveSettings({ name: 'Otro', ...content })).status).toBe(400)
  }

  expect(await readSettings()).toEqual({ data: SETTINGS })
  expect((await saveSettings({ whatsapp: null, email: null, instagram: null })).status).toBe(200)
})

it('solo la propietaria cambia la configuración', async () => {
  expect((await saveSettings({}, '')).status).toBe(401)
  expect((await saveSettings({}, staff)).status).toBe(403)
})
