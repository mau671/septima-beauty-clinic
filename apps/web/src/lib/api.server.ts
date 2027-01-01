import { env } from 'cloudflare:workers'
import { appendResponseHeader, getRequestHeaders } from '@tanstack/react-start/server'
import {
  appointmentListSchema,
  appointmentResponseSchema,
  appointmentsReportSchema,
  availabilityResponseSchema,
  clientDuplicateSchema,
  clientListSchema,
  clientsReportSchema,
  clinicSettingsResponseSchema,
  homeContentResponseSchema,
  imageUploadSchema,
  incomeReportSchema,
  openingHoursResponseSchema,
  paymentListSchema,
  paymentResponseSchema,
  permissionCatalogResponseSchema,
  calendarExceptionResponseSchema,
  postListSchema,
  reviewListSchema,
  roleListSchema,
  scheduleExceptionsSchema,
  scheduleResponseSchema,
  serviceListSchema,
  serviceCategoryListSchema,
  serviceProfessionalListSchema,
  serviceSupplyListSchema,
  sessionResponseSchema,
  suppliesReportSchema,
  supplierListSchema,
  supplierResponseSchema,
  supplyListSchema,
  supplyMovementListSchema,
  supplyResponseSchema,
  userListSchema,
} from '@septima/shared'
import type {
  AppointmentCreate,
  AppointmentRow,
  AppointmentUpdate,
  Availability,
  CalendarException,
  CalendarExceptionRow,
  ClientCreate,
  ClientUpdate,
  PaymentCreate,
  PaymentRow,
  PermissionCatalog,
  Post,
  ClinicSettings,
  HomeContent,
  OpeningHours,
  PostKind,
  ReportPeriod,
  ReportType,
  Review,
  Role,
  RoleCreate,
  RoleUpdate,
  Service,
  ServiceCreate,
  ServiceUpdate,
  ServiceProfessional,
  ServiceSupply,
  ServiceSupplyItem,
  SessionUser,
  Schedule,
  ScheduleUpdate,
  Supplier,
  SupplierCreate,
  SupplierUpdate,
  Supply,
  SupplyCreate,
  SupplyMovementCreate,
  SupplyUpdate,
  UserCreate,
  UserSummary,
} from '@septima/shared'
import { CLIENTS_PAGE_SIZE, POSTS_PAGE_SIZE, SUPPLIES_PAGE_SIZE } from './console.ts'
import type {
  ClientPage,
  ClientQuery,
  ClientSaveResult,
  PostPage,
  PostQuery,
  ServiceQuery,
  ServicePage,
  SupplyMovementPage,
  SupplyPage,
  SupplyQuery,
} from './console.ts'
import { appointmentsView, clientsView, incomeView, suppliesView } from './reports.ts'
import type { ReportView } from './reports.ts'

/**
 * Puente con el Worker de la API. La web es un BFF: el navegador nunca ve la
 * URL de la API ni sus cookies, solo las que reemitimos acá.
 *
 * El nombre termina en `.server.ts`, así que el build impide importarlo desde
 * el cliente.
 */

function apiBaseUrl(): string {
  const url = env.API_URL

  if (!url) {
    throw new Error(
      'Falta API_URL: en desarrollo va en .env.development y en el despliegue en el archivo de secretos.',
    )
  }

  return url
}

/**
 * Better Auth exige un origen de confianza en cada POST que lleve cookie, y
 * estas llamadas salen del Worker, donde no hay navegador que lo ponga. Se
 * reenvía el origen de la web tal como lo ve la petición que estamos
 * atendiendo, así sirve igual en local y en producción. En producción es el
 * mismo origen que el de la API, porque el sitio llama a `/api/v1`.
 */
function webOrigin(): string {
  const headers = getRequestHeaders()
  const host = headers.get('host')

  if (!host) {
    return ''
  }

  return `${headers.get('x-forwarded-proto') ?? 'http'}://${host}`
}

async function apiFetch(path: string, init: RequestInit = {}): Promise<Response> {
  const headers = new Headers(init.headers)
  const origin = webOrigin()

  if (origin) {
    headers.set('origin', origin)
  }

  return fetch(`${apiBaseUrl()}${path}`, { ...init, headers })
}

/**
 * Igual que `apiFetch`, pero devuelve null si la API no responde: la landing es
 * pública y no debe caerse porque el otro Worker esté reiniciando.
 */
async function apiFetchSafe(path: string, init: RequestInit = {}): Promise<Response | null> {
  try {
    return await apiFetch(path, init)
  } catch {
    return null
  }
}

/** Reenvía a la respuesta de la web todas las cookies que emitió la API. */
function forwardCookies(response: Response): void {
  for (const cookie of response.headers.getSetCookie()) {
    appendResponseHeader('set-cookie', cookie)
  }
}

function readCookie(): string | undefined {
  return getRequestHeaders().get('cookie') ?? undefined
}

/**
 * Lo que devuelve una llamada del panel. El código de error viaja tal cual lo
 * escribe la API; la pantalla decide qué decir con él y acá no se traduce
 * nada, porque este archivo no habla con quien usa el panel.
 */
export type ApiResult<T> = { ok: true; data: T } | { ok: false; error: string }

/** Reenvía la cookie de la sesión, que es lo que autentica cada llamada del panel. */
function withSession(init: RequestInit = {}): RequestInit {
  const cookie = readCookie()
  const headers = new Headers(init.headers)

  if (cookie) {
    headers.set('cookie', cookie)
  }

  return { ...init, headers }
}

/** Igual que `withSession`, con cuerpo JSON y el método que pida la ruta. */
function withSessionJson(method: 'POST' | 'PUT' | 'PATCH' | 'DELETE', body?: unknown): RequestInit {
  return withSession({
    method,
    headers: { 'content-type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  })
}

/** El `error` del cuerpo de la API, o un código de reemplazo si no vino ninguno. */
async function readError(response: Response | null): Promise<{ ok: false; error: string }> {
  if (!response) {
    return { ok: false, error: 'offline' }
  }

  try {
    const body: unknown = await response.json()

    if (body && typeof body === 'object') {
      if ('error' in body && typeof body.error === 'string') {
        return { ok: false, error: body.error }
      }

      // Better Auth responde `{ code, message }` con el código en mayúsculas.
      if ('code' in body && typeof body.code === 'string') {
        return { ok: false, error: body.code.toLowerCase() }
      }
    }
  } catch {
    // Sin cuerpo legible queda el estado de la respuesta.
  }

  return { ok: false, error: response.status === 403 ? 'forbidden' : 'unexpected' }
}

export async function readSession(): Promise<{
  user: SessionUser
  permissions: Array<string>
} | null> {
  const cookie = readCookie()

  if (!cookie) {
    return null
  }

  const response = await apiFetchSafe('/api/v1/me', { headers: { cookie } })

  if (!response?.ok) {
    return null
  }

  const parsed = sessionResponseSchema.safeParse(await response.json())

  if (!parsed.success || !parsed.data.data) {
    return null
  }

  return { user: parsed.data.data.user, permissions: parsed.data.data.permissions }
}

export type AuthResult = { ok: true } | { ok: false; message: string }

/**
 * Con la API caída el `fetch` del Worker rechaza con un error de red. Las
 * pantallas muestran `message`, así que el aviso viaja como resultado y no como
 * promesa rechazada: nadie la atraparía y quedaría en la consola.
 */
const OFFLINE_MESSAGE = 'No pudimos conectarnos con el servidor. Prueba de nuevo en un momento.'

export async function signIn(input: { email: string; password: string }): Promise<AuthResult> {
  const response = await apiFetchSafe('/api/v1/auth/sign-in/email', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(input),
  })

  if (!response) {
    return { ok: false, message: OFFLINE_MESSAGE }
  }

  if (!response.ok) {
    return { ok: false, message: 'El correo o la contraseña no coinciden.' }
  }

  forwardCookies(response)

  return { ok: true }
}

/**
 * Better Auth pide un nombre en el alta y el formulario todavía no lo tiene,
 * así que la cuenta nace con la parte del correo anterior a la arroba.
 */
export async function signUp(input: { email: string; password: string }): Promise<AuthResult> {
  const response = await apiFetchSafe('/api/v1/auth/sign-up/email', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ ...input, name: input.email.split('@')[0] }),
  })

  if (!response) {
    return { ok: false, message: OFFLINE_MESSAGE }
  }

  if (!response.ok) {
    return {
      ok: false,
      message: 'No pudimos crear la cuenta. Puede que ese correo ya esté registrado.',
    }
  }

  forwardCookies(response)

  return { ok: true }
}

export async function signOut(): Promise<void> {
  const cookie = readCookie()

  const response = await apiFetchSafe('/api/v1/auth/sign-out', {
    method: 'POST',
    headers: cookie ? { cookie } : {},
  })

  if (response) {
    forwardCookies(response)
  }
}

export async function requestPasswordReset(input: { email: string }): Promise<AuthResult> {
  const response = await apiFetchSafe('/api/v1/auth/request-password-reset', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(input),
  })

  if (!response) {
    return { ok: false, message: OFFLINE_MESSAGE }
  }

  if (!response.ok) {
    return { ok: false, message: 'No pudimos enviar el correo. Prueba de nuevo en unos minutos.' }
  }

  return { ok: true }
}

export async function listServices(): Promise<ApiResult<Array<Service>>> {
  const rows: Array<Service> = []
  let total: number
  do {
    const response = await apiFetchSafe(
      `/api/v1/services?status=published&limit=100&offset=${rows.length}`,
    )
    if (!response?.ok) {
      return readError(response)
    }
    const parsed = serviceListSchema.safeParse(await response.json())
    if (!parsed.success) {
      return { ok: false, error: 'unexpected' }
    }
    rows.push(...parsed.data.data)
    total = parsed.data.total
    if (parsed.data.data.length === 0) {
      break
    }
  } while (rows.length < total)
  return { ok: true, data: rows }
}

export async function listReviews(): Promise<Array<Review>> {
  const response = await apiFetchSafe('/api/v1/reviews')

  if (!response?.ok) {
    return []
  }

  const parsed = reviewListSchema.safeParse(await response.json())

  return parsed.success ? parsed.data.data : []
}

// Consola: cuentas y roles. Todo pasa por la API, que es la que decide con el
// rol de la sesión; estas funciones solo reenvían la cookie y validan la
// respuesta.

/**
 * El panel administra un equipo chico, así que pide la lista de una vez con el
 * tope de la API y pagina en la tabla. Cuando el equipo pase de 100 cuentas,
 * esto se cambia por paginación del servidor.
 */
export async function listUsers(): Promise<ApiResult<Array<UserSummary>>> {
  const response = await apiFetchSafe('/api/v1/users?limit=100', withSession())

  if (!response?.ok) {
    return readError(response)
  }

  const parsed = userListSchema.safeParse(await response.json())

  return parsed.success ? { ok: true, data: parsed.data.data } : { ok: false, error: 'unexpected' }
}

export async function createUser(input: UserCreate): Promise<ApiResult<null>> {
  const response = await apiFetchSafe(
    '/api/v1/auth/admin/create-user',
    withSessionJson('POST', input),
  )

  if (!response?.ok) {
    return readError(response)
  }

  return { ok: true, data: null }
}

export async function updateUserRole(input: {
  id: string
  role: Array<string>
}): Promise<ApiResult<null>> {
  const response = await apiFetchSafe(
    `/api/v1/users/${input.id}`,
    withSessionJson('PATCH', { role: input.role }),
  )

  if (!response?.ok) {
    return readError(response)
  }

  return { ok: true, data: null }
}

export async function removeUser(id: string): Promise<ApiResult<null>> {
  const response = await apiFetchSafe(
    '/api/v1/auth/admin/remove-user',
    withSessionJson('POST', { userId: id }),
  )

  if (!response?.ok) {
    return readError(response)
  }

  return { ok: true, data: null }
}

export async function listRoles(): Promise<ApiResult<Array<Role>>> {
  const response = await apiFetchSafe('/api/v1/roles', withSession())

  if (!response?.ok) {
    return readError(response)
  }

  const parsed = roleListSchema.safeParse(await response.json())

  return parsed.success ? { ok: true, data: parsed.data.data } : { ok: false, error: 'unexpected' }
}

export async function createRole(input: RoleCreate): Promise<ApiResult<null>> {
  const response = await apiFetchSafe('/api/v1/roles', withSessionJson('POST', input))

  if (!response?.ok) {
    return readError(response)
  }

  return { ok: true, data: null }
}

export async function updateRole(input: {
  slug: string
  changes: RoleUpdate
}): Promise<ApiResult<null>> {
  const response = await apiFetchSafe(
    `/api/v1/roles/${input.slug}`,
    withSessionJson('PATCH', input.changes),
  )

  if (!response?.ok) {
    return readError(response)
  }

  return { ok: true, data: null }
}

export async function deleteRole(slug: string): Promise<ApiResult<null>> {
  const response = await apiFetchSafe(`/api/v1/roles/${slug}`, withSessionJson('DELETE'))

  if (!response?.ok) {
    return readError(response)
  }

  return { ok: true, data: null }
}

/** La matriz de permisos, con lo que arrastra cada acción. */
export async function readPermissionCatalog(): Promise<ApiResult<PermissionCatalog>> {
  const response = await apiFetchSafe('/api/v1/permissions', withSession())

  if (!response?.ok) {
    return readError(response)
  }

  const parsed = permissionCatalogResponseSchema.safeParse(await response.json())

  return parsed.success ? { ok: true, data: parsed.data.data } : { ok: false, error: 'unexpected' }
}

export async function listClients({
  q = '',
  page = 1,
}: ClientQuery): Promise<ApiResult<ClientPage>> {
  const params = new URLSearchParams({
    q,
    limit: String(CLIENTS_PAGE_SIZE),
    offset: String((page - 1) * CLIENTS_PAGE_SIZE),
  })
  const response = await apiFetchSafe(`/api/v1/clients?${params.toString()}`, withSession())

  if (!response?.ok) {
    return readError(response)
  }

  const parsed = clientListSchema.safeParse(await response.json())

  return parsed.success
    ? { ok: true, data: { clients: parsed.data.data, total: parsed.data.total } }
    : { ok: false, error: 'unexpected' }
}

async function saveClient(path: string, init: RequestInit): Promise<ClientSaveResult> {
  const response = await apiFetchSafe(path, init)

  if (response?.status === 409) {
    const parsed = clientDuplicateSchema.safeParse(await response.json())

    return {
      ok: false,
      error: 'duplicate_client',
      duplicate: parsed.success ? parsed.data.data : undefined,
    }
  }

  return response?.ok ? { ok: true, data: null } : readError(response)
}

export function createClient(input: ClientCreate): Promise<ClientSaveResult> {
  return saveClient('/api/v1/clients', withSessionJson('POST', input))
}

export function updateClient(id: string, fields: ClientUpdate): Promise<ClientSaveResult> {
  return saveClient(`/api/v1/clients/${id}`, withSessionJson('PATCH', fields))
}

export async function anonymizeClient(id: string): Promise<ApiResult<null>> {
  const response = await apiFetchSafe(`/api/v1/clients/${id}`, withSessionJson('DELETE'))

  return response?.ok ? { ok: true, data: null } : readError(response)
}

export async function listConsoleServices(query: ServiceQuery): Promise<ApiResult<ServicePage>> {
  const params = new URLSearchParams({
    q: query.q ?? '',
    category: query.category ?? '',
    status: query.status ?? '',
    limit: '10',
    offset: String(((query.page ?? 1) - 1) * 10),
  })
  const response = await apiFetchSafe(`/api/v1/services?${params}`, withSession())
  if (!response?.ok) {
    return readError(response)
  }
  const parsed = serviceListSchema.safeParse(await response.json())
  return parsed.success
    ? { ok: true, data: { services: parsed.data.data, total: parsed.data.total } }
    : { ok: false, error: 'unexpected' }
}

export async function listServiceProfessionals(): Promise<ApiResult<Array<ServiceProfessional>>> {
  const response = await apiFetchSafe('/api/v1/services/team/eligible', withSession())
  if (!response?.ok) {
    return readError(response)
  }
  const parsed = serviceProfessionalListSchema.safeParse(await response.json())
  return parsed.success ? { ok: true, data: parsed.data.data } : { ok: false, error: 'unexpected' }
}

export async function saveService(
  id: string | null,
  fields: ServiceCreate | ServiceUpdate,
): Promise<ApiResult<null>> {
  const response = await apiFetchSafe(
    id ? `/api/v1/services/${encodeURIComponent(id)}` : '/api/v1/services',
    withSessionJson(id ? 'PATCH' : 'POST', fields),
  )
  return response?.ok ? { ok: true, data: null } : readError(response)
}

export async function archiveService(id: string): Promise<ApiResult<null>> {
  const response = await apiFetchSafe(
    `/api/v1/services/${encodeURIComponent(id)}`,
    withSessionJson('DELETE'),
  )
  return response?.ok ? { ok: true, data: null } : readError(response)
}

// Sin la sesión, la API solo cuenta los servicios publicados.
export async function listServiceCategories(
  init: RequestInit = withSession(),
): Promise<ApiResult<Array<string>>> {
  const result = await fetchParsed(
    '/api/v1/services/catalog/categories',
    serviceCategoryListSchema,
    init,
  )

  return result.ok ? { ok: true, data: result.data.data } : result
}

type BodySchema<T> = {
  safeParse: (body: unknown) => { success: true; data: T } | { success: false }
}

/** Llama a la API con la sesión y valida el cuerpo con su esquema. */
async function fetchParsed<T>(
  path: string,
  schema: BodySchema<T>,
  init: RequestInit = withSession(),
): Promise<ApiResult<T>> {
  const response = await apiFetchSafe(path, init)

  if (!response?.ok) {
    return readError(response)
  }

  const parsed = schema.safeParse(await response.json())

  return parsed.success ? { ok: true, data: parsed.data } : { ok: false, error: 'unexpected' }
}

export async function listSupplies({
  q = '',
  view = 'active',
  page = 1,
}: SupplyQuery): Promise<ApiResult<Omit<SupplyPage, 'suppliers'>>> {
  const params = new URLSearchParams({
    q,
    view,
    limit: String(SUPPLIES_PAGE_SIZE),
    offset: String((page - 1) * SUPPLIES_PAGE_SIZE),
  })
  const result = await fetchParsed(`/api/v1/supplies?${params}`, supplyListSchema)

  if (!result.ok) {
    return result
  }

  const { data: supplies, total, lowTotal } = result.data

  return { ok: true, data: { supplies, total, lowTotal } }
}

const MAX_API_PAGE = 100

/** Todos los insumos activos, para elegirlos en un servicio. */
export async function listActiveSupplies(): Promise<ApiResult<Array<Supply>>> {
  const readPage = (offset: number) =>
    fetchParsed(`/api/v1/supplies?limit=${MAX_API_PAGE}&offset=${offset}`, supplyListSchema)
  const first = await readPage(0)

  if (!first.ok) {
    return first
  }

  const extraPages = Math.max(Math.ceil(first.data.total / MAX_API_PAGE) - 1, 0)
  const rest = await Promise.all(
    Array.from({ length: extraPages }, (_, index) => readPage((index + 1) * MAX_API_PAGE)),
  )
  const failed = rest.find((page) => !page.ok)

  return (
    failed ?? {
      ok: true,
      data: [first, ...rest].flatMap((page) => (page.ok ? page.data.data : [])),
    }
  )
}

async function saveSupply(path: string, init: RequestInit): Promise<ApiResult<Supply>> {
  const result = await fetchParsed(path, supplyResponseSchema, init)

  return result.ok ? { ok: true, data: result.data.data } : result
}

export function createSupply(input: SupplyCreate): Promise<ApiResult<Supply>> {
  return saveSupply('/api/v1/supplies', withSessionJson('POST', input))
}

export function updateSupply(id: string, fields: SupplyUpdate): Promise<ApiResult<Supply>> {
  return saveSupply(`/api/v1/supplies/${encodeURIComponent(id)}`, withSessionJson('PATCH', fields))
}

export async function listSuppliers(): Promise<ApiResult<Array<Supplier>>> {
  const result = await fetchParsed('/api/v1/suppliers', supplierListSchema)

  return result.ok ? { ok: true, data: result.data.data } : result
}

export async function saveSupplier(
  id: string | null,
  fields: SupplierCreate | SupplierUpdate,
): Promise<ApiResult<Supplier>> {
  const result = await fetchParsed(
    id ? `/api/v1/suppliers/${encodeURIComponent(id)}` : '/api/v1/suppliers',
    supplierResponseSchema,
    withSessionJson(id ? 'PATCH' : 'POST', fields),
  )

  return result.ok ? { ok: true, data: result.data.data } : result
}

export function recordSupplyMovement(
  id: string,
  movement: SupplyMovementCreate,
): Promise<ApiResult<Supply>> {
  return saveSupply(
    `/api/v1/supplies/${encodeURIComponent(id)}/movements`,
    withSessionJson('POST', movement),
  )
}

export async function listSupplyMovements(
  id: string,
  offset: number,
): Promise<ApiResult<SupplyMovementPage>> {
  const result = await fetchParsed(
    `/api/v1/supplies/${encodeURIComponent(id)}/movements?limit=${SUPPLIES_PAGE_SIZE}&offset=${offset}`,
    supplyMovementListSchema,
  )

  return result.ok
    ? { ok: true, data: { movements: result.data.data, total: result.data.total } }
    : result
}

export async function listServiceSupplies(
  serviceId: string,
): Promise<ApiResult<Array<ServiceSupplyItem>>> {
  const result = await fetchParsed(
    `/api/v1/services/${encodeURIComponent(serviceId)}/supplies`,
    serviceSupplyListSchema,
  )

  return result.ok ? { ok: true, data: result.data.data } : result
}

export async function saveServiceSupplies(
  serviceId: string,
  supplies: Array<ServiceSupply>,
): Promise<ApiResult<null>> {
  const response = await apiFetchSafe(
    `/api/v1/services/${encodeURIComponent(serviceId)}/supplies`,
    withSessionJson('PUT', { supplies }),
  )

  return response?.ok ? { ok: true, data: null } : readError(response)
}

export async function listPosts({
  kind,
  status,
  page = 1,
}: PostQuery): Promise<ApiResult<PostPage>> {
  const params = new URLSearchParams({
    kind: kind ?? '',
    status: status ?? '',
    limit: String(POSTS_PAGE_SIZE),
    offset: String((page - 1) * POSTS_PAGE_SIZE),
  })
  const result = await fetchParsed(`/api/v1/posts?${params}`, postListSchema)

  return result.ok
    ? { ok: true, data: { posts: result.data.data, total: result.data.total } }
    : result
}

export async function listFaqs(): Promise<ApiResult<Array<Post>>> {
  const result = await fetchParsed(`/api/v1/posts?kind=faq&limit=${MAX_API_PAGE}`, postListSchema)

  return result.ok
    ? { ok: true, data: result.data.data.filter((post) => post.status !== 'archived') }
    : result
}

/** Lo que ve cualquier visitante. Va sin la sesión a propósito, para no mostrar borradores. */
export async function listPublicPosts(kind: PostKind): Promise<Array<Post>> {
  const result = await fetchParsed(
    `/api/v1/posts?kind=${kind}&limit=${MAX_API_PAGE}`,
    postListSchema,
    {},
  )

  return result.ok ? result.data.data : []
}

export async function savePost(form: FormData): Promise<ApiResult<null>> {
  const id = form.get('id')
  const path = typeof id === 'string' ? `/api/v1/posts/${encodeURIComponent(id)}` : '/api/v1/posts'
  const response = await apiFetchSafe(
    path,
    withSession({ method: typeof id === 'string' ? 'PATCH' : 'POST', body: form }),
  )

  return response?.ok ? { ok: true, data: null } : readError(response)
}

export async function savePostOrder(ids: Array<string>): Promise<ApiResult<null>> {
  const response = await apiFetchSafe('/api/v1/posts/order', withSessionJson('PUT', { ids }))

  return response?.ok ? { ok: true, data: null } : readError(response)
}

/** La imagen de una publicación. El navegador la pide a la web, nunca a la API. */
export async function readImage(domain: 'posts' | 'clinic', key: string): Promise<Response> {
  const response = await apiFetchSafe(`/api/v1/${domain}/images/${encodeURIComponent(key)}`)

  return response
    ? new Response(response.body, { status: response.status, headers: response.headers })
    : new Response(null, { status: 502 })
}

function reportReader<T>(
  type: ReportType,
  schema: BodySchema<{ data: T }>,
  toView: (report: T, period: ReportPeriod) => ReportView,
) {
  return async (period: ReportPeriod): Promise<ApiResult<ReportView>> => {
    const path = `/api/v1/reports/${type}?${new URLSearchParams(period)}`
    const result = await fetchParsed(path, schema)

    return result.ok ? { ok: true, data: toView(result.data.data, period) } : result
  }
}

export const readReport: Record<
  ReportType,
  (period: ReportPeriod) => Promise<ApiResult<ReportView>>
> = {
  appointments: reportReader('appointments', appointmentsReportSchema, appointmentsView),
  income: reportReader('income', incomeReportSchema, incomeView),
  clients: reportReader('clients', clientsReportSchema, clientsView),
  supplies: reportReader('supplies', suppliesReportSchema, suppliesView),
}

export async function readHomeContent(): Promise<ApiResult<HomeContent | null>> {
  const result = await fetchParsed('/api/v1/clinic', homeContentResponseSchema, {})

  return result.ok ? { ok: true, data: result.data.data } : result
}

export async function saveHomeContent(content: HomeContent): Promise<ApiResult<null>> {
  const response = await apiFetchSafe('/api/v1/clinic', withSessionJson('PUT', content))

  return response?.ok ? { ok: true, data: null } : readError(response)
}

export async function readClinicSettings(): Promise<ApiResult<ClinicSettings>> {
  const result = await fetchParsed('/api/v1/clinic/settings', clinicSettingsResponseSchema, {})

  return result.ok ? { ok: true, data: result.data.data } : result
}

export async function readOpeningHours(): Promise<Array<OpeningHours>> {
  const result = await fetchParsed('/api/v1/schedule/hours', openingHoursResponseSchema, {})

  return result.ok ? result.data.data : []
}

export async function saveClinicSettings(settings: ClinicSettings): Promise<ApiResult<null>> {
  const response = await apiFetchSafe('/api/v1/clinic/settings', withSessionJson('PUT', settings))

  return response?.ok ? { ok: true, data: null } : readError(response)
}

/**
 * Sube una imagen al endpoint de la portada. Es el único que existe suelto:
 * el de las publicaciones viaja dentro del guardado.
 */
export async function uploadImage(form: FormData): Promise<ApiResult<string>> {
  const result = await fetchParsed(
    '/api/v1/clinic/images',
    imageUploadSchema,
    withSession({ method: 'POST', body: form }),
  )

  return result.ok ? { ok: true, data: result.data.data.imageKey } : result
}

/*
 * La agenda y los cobros. Las fechas entran y salen como instantes ISO, que es
 * lo que ya hablan la API y el contrato compartido.
 */

export async function readSchedule(): Promise<ApiResult<Schedule>> {
  const result = await fetchParsed('/api/v1/schedule', scheduleResponseSchema)

  return result.ok ? { ok: true, data: result.data.data } : result
}

/** Reemplaza la semana del ámbito y, si vienen, los ajustes del negocio. */
export async function saveSchedule(input: ScheduleUpdate): Promise<ApiResult<null>> {
  const response = await apiFetchSafe('/api/v1/schedule', withSessionJson('PUT', input))

  return response?.ok ? { ok: true, data: null } : readError(response)
}

export async function listScheduleExceptions(
  from: string,
  to: string,
): Promise<ApiResult<Array<CalendarExceptionRow>>> {
  const params = new URLSearchParams({ from, to })
  const result = await fetchParsed(
    `/api/v1/schedule/exceptions?${params}`,
    scheduleExceptionsSchema,
  )

  return result.ok ? { ok: true, data: result.data.data } : result
}

export async function createScheduleException(
  input: CalendarException,
): Promise<ApiResult<CalendarExceptionRow>> {
  const result = await fetchParsed(
    '/api/v1/schedule/exceptions',
    calendarExceptionResponseSchema,
    withSessionJson('POST', input),
  )

  return result.ok ? { ok: true, data: result.data.data } : result
}

export async function deleteScheduleException(id: string): Promise<ApiResult<null>> {
  const response = await apiFetchSafe(
    `/api/v1/schedule/exceptions/${id}`,
    withSessionJson('DELETE'),
  )

  return response?.ok ? { ok: true, data: null } : readError(response)
}

export async function listAppointments(
  from: string,
  to: string,
  professionalId?: string,
): Promise<ApiResult<Array<AppointmentRow>>> {
  const params = new URLSearchParams({ from, to })

  if (professionalId) {
    params.set('professionalId', professionalId)
  }

  const result = await fetchParsed(`/api/v1/appointments?${params}`, appointmentListSchema)

  return result.ok ? { ok: true, data: result.data.data } : result
}

export async function listClientAppointments(
  clientId: string,
): Promise<ApiResult<Array<AppointmentRow>>> {
  const params = new URLSearchParams({ clientId })
  const result = await fetchParsed(`/api/v1/appointments?${params}`, appointmentListSchema)

  return result.ok ? { ok: true, data: result.data.data } : result
}

export async function createAppointment(
  input: AppointmentCreate,
): Promise<ApiResult<AppointmentRow>> {
  const result = await fetchParsed(
    '/api/v1/appointments',
    appointmentResponseSchema,
    withSessionJson('POST', input),
  )

  return result.ok ? { ok: true, data: result.data.data } : result
}

export async function updateAppointment(
  id: string,
  changes: AppointmentUpdate,
): Promise<ApiResult<AppointmentRow>> {
  const result = await fetchParsed(
    `/api/v1/appointments/${id}`,
    appointmentResponseSchema,
    withSessionJson('PATCH', changes),
  )

  return result.ok ? { ok: true, data: result.data.data } : result
}

export async function readAvailability(
  from: string,
  days: number,
  professionalId?: string,
): Promise<ApiResult<Availability>> {
  const params = new URLSearchParams({ from, days: String(days) })

  if (professionalId) {
    params.set('professionalId', professionalId)
  }

  const result = await fetchParsed(
    `/api/v1/appointments/availability?${params}`,
    availabilityResponseSchema,
  )

  return result.ok ? { ok: true, data: result.data.data } : result
}

export async function listPayments({
  from,
  to,
  appointmentId,
}: {
  from: string
  to: string
  appointmentId?: string
}): Promise<ApiResult<Array<PaymentRow>>> {
  const params = new URLSearchParams({ from, to })

  if (appointmentId) {
    params.set('appointmentId', appointmentId)
  }

  const result = await fetchParsed(`/api/v1/payments?${params}`, paymentListSchema)

  return result.ok ? { ok: true, data: result.data.data } : result
}

export async function createPayment(input: PaymentCreate): Promise<ApiResult<PaymentRow>> {
  const result = await fetchParsed(
    '/api/v1/payments',
    paymentResponseSchema,
    withSessionJson('POST', input),
  )

  return result.ok ? { ok: true, data: result.data.data } : result
}

export async function voidPayment(id: string, reason: string): Promise<ApiResult<PaymentRow>> {
  const result = await fetchParsed(
    `/api/v1/payments/${id}/void`,
    paymentResponseSchema,
    withSessionJson('POST', { reason }),
  )

  return result.ok ? { ok: true, data: result.data.data } : result
}
