import { createAccessControl } from 'better-auth/plugins/access'
import type { Role, RoleAuthorizeRequest } from 'better-auth/plugins/access'
import { defaultStatements } from 'better-auth/plugins/admin/access'

/**
 * Permisos de la aplicación. El catálogo de recursos y acciones vive acá,
 * porque es el contrato de la API: agregar uno es un cambio de código con
 * revisión. Qué acciones tiene cada rol vive en la base, y se edita desde el
 * panel sin tocar TypeScript.
 *
 * `defaultStatements` ya trae `user` y `session`, que son las acciones del
 * plugin de admin de Better Auth y se alcanzan en `/api/v1/auth/admin/*`.
 */
export const statement = {
  ...defaultStatements,
  service: ['read', 'create', 'update', 'delete'],
  review: ['read', 'submit', 'moderate', 'delete'],
  client: ['read', 'create', 'update', 'delete'],
  supply: ['read', 'create', 'update'],
  post: ['read', 'create', 'update'],
  report: ['read'],
  clinic: ['update'],
  schedule: ['read', 'update'],
  appointment: ['read', 'create', 'update', 'override'],
  payment: ['read', 'create', 'void'],
  role: ['read', 'create', 'update', 'delete'],
} as const

export const ac = createAccessControl(statement)

export type Permission = RoleAuthorizeRequest<typeof statement>

/** Los roles ya construidos, con la forma que espera el plugin de admin. */
export type RoleMap = Record<string, Role>

export type Authz = {
  roles: RoleMap
  /** Rol que recibe quien se registra solo. Sale de la base, no del código. */
  defaultRole: string | null
}

/** Toda combinación de recurso y acción que existe, para validar entradas. */
export function isKnownPermission(resource: string, action: string): boolean {
  const actions = (statement as Record<string, ReadonlyArray<string>>)[resource]

  return actions?.includes(action) ?? false
}

/** Recorta un conjunto de permisos a lo que el catálogo conoce. */
export function filterPermissions(
  permissions: Record<string, Array<string>>,
): Record<string, Array<string>> {
  const filtered: Record<string, Array<string>> = {}

  for (const [resource, actions] of Object.entries(permissions)) {
    const known = actions.filter((action) => isKnownPermission(resource, action))

    if (known.length > 0) {
      filtered[resource] = known
    }
  }

  return filtered
}

/** Los nombres de rol de un `user.role`, que viene separado por comas. */
export function roleNames(role: string | null | undefined): Array<string> {
  return (role ?? '')
    .split(',')
    .map((name) => name.trim())
    .filter((name) => name.length > 0)
}

/** Ordena las acciones como las declara el catálogo, para que la respuesta sea estable. */
export function orderActions(resource: string, actions: Array<string>): Array<string> {
  const known = (statement as Record<string, ReadonlyArray<string>>)[resource] ?? []

  return [...actions].sort((left, right) => known.indexOf(left) - known.indexOf(right))
}

/**
 * Construye el mapa que consume el plugin de admin. Todo rol de la tabla tiene
 * que aparecer, aunque no tenga permisos: el plugin rechaza asignar un rol que
 * no conoce.
 */
/**
 * Permisos que arrastra cada permiso. La regla es del catálogo, no del panel:
 * si alguien pide `service:update` sin `service:read`, se guarda igual pero con
 * la lectura incluida, porque un permiso que no deja ni mirar lo que edita no
 * tiene sentido.
 *
 * El formato es `recurso:acción` y la cascada es transitiva.
 */
export const permissionRequires: Record<string, Array<string>> = {
  'service:create': ['service:read'],
  'service:update': ['service:read'],
  'service:delete': ['service:read'],

  'review:submit': ['review:read'],
  'review:moderate': ['review:read'],
  'review:delete': ['review:read', 'review:moderate'],

  'schedule:update': ['schedule:read'],

  'appointment:create': ['appointment:read'],
  'appointment:update': ['appointment:read'],
  // Agendar fuera de horario no sirve sin poder ver la agenda.
  'appointment:override': ['appointment:read'],

  'payment:create': ['payment:read'],
  'payment:void': ['payment:read', 'payment:create'],

  'client:create': ['client:read'],
  'client:update': ['client:read'],
  'client:delete': ['client:read'],

  'supply:create': ['supply:read'],
  'supply:update': ['supply:read'],

  'post:create': ['post:read'],
  'post:update': ['post:read'],

  'role:create': ['role:read'],
  'role:update': ['role:read'],
  'role:delete': ['role:read'],

  'user:get': ['user:list'],
  'user:update': ['user:get'],
  'user:set-role': ['user:list'],
  'user:ban': ['user:list'],
  'user:delete': ['user:list'],
  'user:set-password': ['user:list'],
  'user:set-email': ['user:update'],
  'user:set-phone': ['user:update'],
  'user:impersonate': ['user:list'],
  'user:impersonate-admins': ['user:impersonate'],

  'session:list': ['user:list'],
  'session:revoke': ['session:list'],
  'session:delete': ['session:list'],
}

/**
 * Cierra un conjunto de permisos sobre `permissionRequires`. Devuelve también
 * quién pidió cada permiso agregado, para que el panel pueda explicarlo.
 */
export function resolvePermissions(permissions: Record<string, Array<string>>): {
  permissions: Record<string, Array<string>>
  implied: Record<string, Array<string>>
} {
  const explicit = new Set<string>()

  for (const [resource, actions] of Object.entries(permissions)) {
    for (const action of actions) {
      explicit.add(`${resource}:${action}`)
    }
  }

  const resolved = new Set(explicit)
  const implied = new Map<string, Set<string>>()

  for (const start of explicit) {
    const queue = [start]
    const visited = new Set([start])

    while (queue.length > 0) {
      const current = queue.shift() ?? ''

      for (const required of permissionRequires[current] ?? []) {
        const causes = implied.get(required) ?? new Set<string>()
        causes.add(current)
        implied.set(required, causes)
        resolved.add(required)

        if (!visited.has(required)) {
          visited.add(required)
          queue.push(required)
        }
      }
    }
  }

  const grouped: Record<string, Array<string>> = {}

  for (const key of resolved) {
    const separator = key.indexOf(':')
    const resource = key.slice(0, separator)
    const action = key.slice(separator + 1)

    grouped[resource] = [...(grouped[resource] ?? []), action]
  }

  for (const [resource, actions] of Object.entries(grouped)) {
    grouped[resource] = orderActions(resource, actions)
  }

  // Lo que se agregó solo y no venía pedido, con el permiso que lo arrastró.
  const added: Record<string, Array<string>> = {}

  for (const [key, causes] of implied) {
    if (!explicit.has(key)) {
      added[key] = [...causes].sort()
    }
  }

  return { permissions: grouped, implied: added }
}

/** El catálogo como matriz, con lo que arrastra cada acción. */
export function permissionCatalog() {
  return Object.entries(statement).map(([resource, actions]) => ({
    resource,
    actions: actions.map((action) => ({
      action,
      requires: permissionRequires[`${resource}:${action}`] ?? [],
    })),
  }))
}

export function buildRoles(
  roleSlugs: Array<string>,
  rows: Array<{ slug: string; resource: string; action: string }>,
): RoleMap {
  const grouped = new Map<string, Record<string, Array<string>>>()

  for (const slug of roleSlugs) {
    grouped.set(slug, {})
  }

  for (const row of rows) {
    if (!isKnownPermission(row.resource, row.action)) {
      // Un permiso que el catálogo ya no conoce no concede nada. Se ignora en
      // lugar de romper la sesión de quien lo tenga.
      continue
    }

    const permissions = grouped.get(row.slug) ?? {}
    permissions[row.resource] = [...(permissions[row.resource] ?? []), row.action]
    grouped.set(row.slug, permissions)
  }

  const roles: RoleMap = {}

  for (const [slug, permissions] of grouped) {
    // `newRole` toma llaves del catálogo; los datos ya pasaron por
    // `isKnownPermission`, así que solo queda el molde del tipo.
    roles[slug] = ac.newRole(permissions)
  }

  return roles
}

export function can(
  authz: Authz,
  role: string | null | undefined,
  permission: Permission,
): boolean {
  return roleNames(role).some((name) => authz.roles[name]?.authorize(permission).success === true)
}

/** Los permisos efectivos de una sesión, como `recurso:acción`. */
export function permissionsOf(authz: Authz, role: string | null | undefined): Array<string> {
  const granted: Array<string> = []

  for (const [resource, actions] of Object.entries(statement)) {
    for (const action of actions) {
      const permission = { [resource]: [action] } as Permission

      if (can(authz, role, permission)) {
        granted.push(`${resource}:${action}`)
      }
    }
  }

  return granted
}
