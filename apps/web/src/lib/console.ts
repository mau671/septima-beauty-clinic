import { createServerFn } from '@tanstack/react-start'
import type {
  Client,
  ContentStatus,
  Post,
  ClinicSettings,
  HomeContent,
  PostKind,
  ReportPeriod,
  ReportType,
  Service,
  ServiceCreate,
  ServiceUpdate,
  ServiceProfessional,
  ServiceSupply,
  ServiceSupplyItem,
  Supplier,
  SupplierCreate,
  Supply,
  SupplyCreate,
  SupplyMovement,
  SupplyMovementCreate,
  SupplyUpdate,
  SupplyView,
  ClientCreate,
  ClientUpdate,
  PermissionCatalog,
  Role,
  RoleCreate,
  RoleUpdate,
  UserCreate,
  UserSummary,
} from '@septima/shared'
import type { ReportView } from './reports.ts'

/**
 * Funciones de servidor de la consola. Igual que `session.ts`, cada handler
 * importa el módulo `.server` adentro, así el cliente se queda con el stub RPC
 * y nunca con el código que habla con la API.
 *
 * Los errores viajan como código, no como texto: el mensaje lo escribe la
 * pantalla que lo muestra, no el puente.
 */

export type ConsoleResult<T> = { ok: true; data: T } | { ok: false; error: string }

export const CLIENTS_PAGE_SIZE = 10

export type ClientQuery = { q?: string; page?: number }
export type ClientPage = { clients: Array<Client>; total: number }
export type ClientSaveResult =
  | { ok: true; data: null }
  | { ok: false; error: string; duplicate?: Client }

/** Cuántas cuentas hay y qué roles existen, o null si el rol no deja verlos. */
export type ConsoleOverview = {
  users: number | null
  clients: number | null
  supplies: number | null
  lowSupplies: number | null
  posts: number | null
  roles: Array<Role> | null
}

export const loadOverview = createServerFn({ method: 'GET' }).handler(
  async (): Promise<ConsoleOverview> => {
    const server = await import('./api.server.ts')
    const [users, clients, supplies, posts, roles] = await Promise.all([
      server.listUsers(),
      server.listClients({}),
      server.listSupplies({}),
      server.listPosts({}),
      server.listRoles(),
    ])

    return {
      users: users.ok ? users.data.length : null,
      clients: clients.ok ? clients.data.total : null,
      supplies: supplies.ok ? supplies.data.total : null,
      lowSupplies: supplies.ok ? supplies.data.lowTotal : null,
      posts: posts.ok ? posts.data.total : null,
      roles: roles.ok ? roles.data : null,
    }
  },
)

export const loadUsers = createServerFn({ method: 'GET' }).handler(
  async (): Promise<ConsoleResult<{ users: Array<UserSummary>; roles: Array<Role> }>> => {
    const server = await import('./api.server.ts')
    const [users, roles] = await Promise.all([server.listUsers(), server.listRoles()])

    if (!users.ok) {
      return users
    }

    // Sin `role:read` la tabla se dibuja igual: el rol se muestra como texto
    // crudo y el editor de roles queda cerrado.
    return { ok: true, data: { users: users.data, roles: roles.ok ? roles.data : [] } }
  },
)

export const createUserAccount = createServerFn({ method: 'POST' })
  .validator((input: UserCreate) => input)
  .handler(async ({ data }): Promise<ConsoleResult<null>> => {
    const server = await import('./api.server.ts')

    return server.createUser(data)
  })

export const updateUserRole = createServerFn({ method: 'POST' })
  .validator((input: { id: string; role: Array<string> }) => input)
  .handler(async ({ data }): Promise<ConsoleResult<null>> => {
    const server = await import('./api.server.ts')

    return server.updateUserRole(data)
  })

export const removeUser = createServerFn({ method: 'POST' })
  .validator((input: { id: string }) => input)
  .handler(async ({ data }): Promise<ConsoleResult<null>> => {
    const server = await import('./api.server.ts')

    return server.removeUser(data.id)
  })

export const loadRoles = createServerFn({ method: 'GET' }).handler(
  async (): Promise<ConsoleResult<{ roles: Array<Role>; catalog: PermissionCatalog }>> => {
    const server = await import('./api.server.ts')
    const [roles, catalog] = await Promise.all([server.listRoles(), server.readPermissionCatalog()])

    if (!roles.ok) {
      return roles
    }

    if (!catalog.ok) {
      return catalog
    }

    return { ok: true, data: { roles: roles.data, catalog: catalog.data } }
  },
)

export const createRole = createServerFn({ method: 'POST' })
  .validator((input: RoleCreate) => input)
  .handler(async ({ data }): Promise<ConsoleResult<null>> => {
    const server = await import('./api.server.ts')

    return server.createRole(data)
  })

export const updateRole = createServerFn({ method: 'POST' })
  .validator((input: { slug: string; changes: RoleUpdate }) => input)
  .handler(async ({ data }): Promise<ConsoleResult<null>> => {
    const server = await import('./api.server.ts')

    return server.updateRole(data)
  })

export const deleteRole = createServerFn({ method: 'POST' })
  .validator((input: { slug: string }) => input)
  .handler(async ({ data }): Promise<ConsoleResult<null>> => {
    const server = await import('./api.server.ts')

    return server.deleteRole(data.slug)
  })

export const loadClients = createServerFn({ method: 'GET' })
  .validator((input: ClientQuery) => input)
  .handler(async ({ data }): Promise<ConsoleResult<ClientPage>> => {
    const server = await import('./api.server.ts')

    return server.listClients(data)
  })

export const createClient = createServerFn({ method: 'POST' })
  .validator((input: ClientCreate) => input)
  .handler(async ({ data }): Promise<ClientSaveResult> => {
    const server = await import('./api.server.ts')

    return server.createClient(data)
  })

export const updateClient = createServerFn({ method: 'POST' })
  .validator((input: { id: string; fields: ClientUpdate }) => input)
  .handler(async ({ data }): Promise<ClientSaveResult> => {
    const server = await import('./api.server.ts')

    return server.updateClient(data.id, data.fields)
  })

export const anonymizeClient = createServerFn({ method: 'POST' })
  .validator((input: { id: string }) => input)
  .handler(async ({ data }): Promise<ConsoleResult<null>> => {
    const server = await import('./api.server.ts')

    return server.anonymizeClient(data.id)
  })

export type ServiceQuery = { q?: string; category?: string; status?: ContentStatus; page?: number }
export type ServicePage = { services: Array<Service>; total: number }

export const loadServices = createServerFn({ method: 'GET' })
  .validator((input: ServiceQuery) => input)
  .handler(async ({ data }): Promise<ConsoleResult<ServicePage>> => {
    const server = await import('./api.server.ts')
    return server.listConsoleServices(data)
  })

export const loadServiceProfessionals = createServerFn({ method: 'GET' }).handler(
  async (): Promise<ConsoleResult<Array<ServiceProfessional>>> => {
    const server = await import('./api.server.ts')
    return server.listServiceProfessionals()
  },
)

export const saveService = createServerFn({ method: 'POST' })
  .validator((input: { id: string | null; fields: ServiceCreate | ServiceUpdate }) => input)
  .handler(async ({ data }): Promise<ConsoleResult<null>> => {
    const server = await import('./api.server.ts')
    return server.saveService(data.id, data.fields)
  })

export const archiveService = createServerFn({ method: 'POST' })
  .validator((input: { id: string }) => input)
  .handler(async ({ data }): Promise<ConsoleResult<null>> => {
    const server = await import('./api.server.ts')
    return server.archiveService(data.id)
  })

export const loadServiceCategories = createServerFn({ method: 'GET' }).handler(
  async (): Promise<ConsoleResult<Array<string>>> => {
    const server = await import('./api.server.ts')
    return server.listServiceCategories()
  },
)

export const SUPPLIES_PAGE_SIZE = 10

export type SupplyQuery = { q?: string; view?: SupplyView; page?: number }
export type SupplyPage = {
  supplies: Array<Supply>
  suppliers: Array<Supplier>
  total: number
  lowTotal: number
}
export type SupplyMovementPage = { movements: Array<SupplyMovement>; total: number }

export const loadSupplies = createServerFn({ method: 'GET' })
  .validator((input: SupplyQuery) => input)
  .handler(async ({ data }): Promise<ConsoleResult<SupplyPage>> => {
    const server = await import('./api.server.ts')

    const [supplies, suppliers] = await Promise.all([
      server.listSupplies(data),
      server.listSuppliers(),
    ])

    if (!suppliers.ok) {
      return suppliers
    }

    return supplies.ok
      ? { ok: true, data: { ...supplies.data, suppliers: suppliers.data } }
      : supplies
  })

export const saveSupplier = createServerFn({ method: 'POST' })
  .validator((input: { id: string | null; fields: SupplierCreate }) => input)
  .handler(async ({ data }): Promise<ConsoleResult<Supplier>> => {
    const server = await import('./api.server.ts')

    return server.saveSupplier(data.id, data.fields)
  })

export const createSupply = createServerFn({ method: 'POST' })
  .validator((input: SupplyCreate) => input)
  .handler(async ({ data }): Promise<ConsoleResult<Supply>> => {
    const server = await import('./api.server.ts')

    return server.createSupply(data)
  })

export const updateSupply = createServerFn({ method: 'POST' })
  .validator((input: { id: string; fields: SupplyUpdate }) => input)
  .handler(async ({ data }): Promise<ConsoleResult<Supply>> => {
    const server = await import('./api.server.ts')

    return server.updateSupply(data.id, data.fields)
  })

export const loadSupplyMovements = createServerFn({ method: 'GET' })
  .validator((input: { id: string; offset: number }) => input)
  .handler(async ({ data }): Promise<ConsoleResult<SupplyMovementPage>> => {
    const server = await import('./api.server.ts')

    return server.listSupplyMovements(data.id, data.offset)
  })

export const recordSupplyMovement = createServerFn({ method: 'POST' })
  .validator((input: { id: string; movement: SupplyMovementCreate }) => input)
  .handler(async ({ data }): Promise<ConsoleResult<Supply>> => {
    const server = await import('./api.server.ts')

    return server.recordSupplyMovement(data.id, data.movement)
  })

/** Los insumos que gasta un servicio y los activos que se le pueden agregar. */
export const loadServiceSupplies = createServerFn({ method: 'GET' })
  .validator((input: { serviceId: string }) => input)
  .handler(
    async ({
      data,
    }): Promise<ConsoleResult<{ items: Array<ServiceSupplyItem>; options: Array<Supply> }>> => {
      const server = await import('./api.server.ts')
      const [items, options] = await Promise.all([
        server.listServiceSupplies(data.serviceId),
        server.listActiveSupplies(),
      ])

      if (!items.ok) {
        return items
      }

      return options.ok ? { ok: true, data: { items: items.data, options: options.data } } : options
    },
  )

export const saveServiceSupplies = createServerFn({ method: 'POST' })
  .validator((input: { serviceId: string; supplies: Array<ServiceSupply> }) => input)
  .handler(async ({ data }): Promise<ConsoleResult<null>> => {
    const server = await import('./api.server.ts')

    return server.saveServiceSupplies(data.serviceId, data.supplies)
  })

export const POSTS_PAGE_SIZE = 10

export type PostQuery = { kind?: PostKind; status?: ContentStatus; page?: number }
export type PostPage = { posts: Array<Post>; total: number }

export const loadPosts = createServerFn({ method: 'GET' })
  .validator((input: PostQuery) => input)
  .handler(async ({ data }): Promise<ConsoleResult<PostPage>> => {
    const server = await import('./api.server.ts')

    return server.listPosts(data)
  })

/** Las preguntas que no están archivadas, en el orden del sitio. */
export const loadFaqs = createServerFn({ method: 'GET' }).handler(
  async (): Promise<ConsoleResult<Array<Post>>> => {
    const server = await import('./api.server.ts')

    return server.listFaqs()
  },
)

/** Recibe un formulario y no un objeto porque la imagen viaja como archivo. */
export const savePost = createServerFn({ method: 'POST' })
  .validator((input: FormData) => input)
  .handler(async ({ data }): Promise<ConsoleResult<null>> => {
    const server = await import('./api.server.ts')

    return server.savePost(data)
  })

export const savePostOrder = createServerFn({ method: 'POST' })
  .validator((input: { ids: Array<string> }) => input)
  .handler(async ({ data }): Promise<ConsoleResult<null>> => {
    const server = await import('./api.server.ts')

    return server.savePostOrder(data.ids)
  })

export const loadReport = createServerFn({ method: 'GET' })
  .validator((input: ReportPeriod & { type: ReportType }) => input)
  .handler(async ({ data: { type, ...period } }): Promise<ConsoleResult<ReportView>> => {
    const server = await import('./api.server.ts')

    return server.readReport(type, period)
  })

export const loadHomeContent = createServerFn({ method: 'GET' }).handler(
  async (): Promise<ConsoleResult<HomeContent>> => {
    const [server, storefront] = await Promise.all([
      import('./api.server.ts'),
      import('./storefront.server.ts'),
    ])
    const result = await server.readHomeContent()

    return result.ok ? { ok: true, data: result.data ?? storefront.DEFAULT_HOME_CONTENT } : result
  },
)

export const saveHomeContent = createServerFn({ method: 'POST' })
  .validator((input: HomeContent) => input)
  .handler(async ({ data }): Promise<ConsoleResult<null>> => {
    const server = await import('./api.server.ts')

    return server.saveHomeContent(data)
  })

export const loadClinicSettings = createServerFn({ method: 'GET' }).handler(
  async (): Promise<ConsoleResult<ClinicSettings>> => {
    const server = await import('./api.server.ts')

    return server.readClinicSettings()
  },
)

export const saveClinicSettings = createServerFn({ method: 'POST' })
  .validator((input: ClinicSettings) => input)
  .handler(async ({ data }): Promise<ConsoleResult<null>> => {
    const server = await import('./api.server.ts')

    return server.saveClinicSettings(data)
  })
