import { createServerFn } from '@tanstack/react-start'
import type {
  Client,
  ContentStatus,
  Service,
  ServiceCreate,
  ServiceUpdate,
  ServiceProfessional,
  ClientCreate,
  ClientUpdate,
  PermissionCatalog,
  Role,
  RoleCreate,
  RoleUpdate,
  UserCreate,
  UserSummary,
} from '@septima/shared'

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
  roles: Array<Role> | null
}

export const loadOverview = createServerFn({ method: 'GET' }).handler(
  async (): Promise<ConsoleOverview> => {
    const server = await import('./api.server.ts')
    const [users, clients, roles] = await Promise.all([
      server.listUsers(),
      server.listClients({}),
      server.listRoles(),
    ])

    return {
      users: users.ok ? users.data.length : null,
      clients: clients.ok ? clients.data.total : null,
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
