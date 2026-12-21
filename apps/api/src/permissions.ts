import { createAccessControl } from 'better-auth/plugins/access'
import type { RoleAuthorizeRequest } from 'better-auth/plugins/access'
import { adminAc, defaultStatements } from 'better-auth/plugins/admin/access'

/**
 * Permisos de la aplicación. Cada recurso declara las acciones que existen y
 * cada rol recibe un subconjunto. El endpoint no decide por su path: pide la
 * acción y el rol de la sesión responde.
 *
 * `defaultStatements` ya trae `user` y `session`, que son las acciones del
 * plugin de admin de Better Auth y se alcanzan en `/api/v1/auth/admin/*`.
 */
export const statement = {
  ...defaultStatements,
  service: ['read', 'create', 'update', 'delete'],
  review: ['read', 'submit', 'moderate', 'delete'],
  client: ['read', 'create', 'update', 'delete'],
} as const

export const ac = createAccessControl(statement)

export type Permission = RoleAuthorizeRequest<typeof statement>

/** La propietaria: contenido, personal, clientas y la administración de usuarios. */
const owner = ac.newRole({
  ...adminAc.statements,
  service: ['read', 'create', 'update', 'delete'],
  review: ['read', 'submit', 'moderate', 'delete'],
  client: ['read', 'create', 'update', 'delete'],
})

/** Colaboradoras: atienden, agendan y moderan reseñas, pero no publican contenido. */
const staff = ac.newRole({
  service: ['read'],
  review: ['read', 'submit', 'moderate'],
  client: ['read', 'create', 'update'],
})

/** Clientas registradas: ven el contenido publicado y dejan su reseña. */
const client = ac.newRole({
  service: ['read'],
  review: ['read', 'submit'],
})

export const roles = { owner, staff, client }

export type RoleName = keyof typeof roles

/** `role` admite varios roles separados por coma, como en el plugin de Better Auth. */
export function roleNames(role: string | null | undefined): Array<RoleName> {
  return (role ?? '')
    .split(',')
    .map((name) => name.trim())
    .filter((name): name is RoleName => Object.hasOwn(roles, name))
}

export function can(role: string | null | undefined, permission: Permission): boolean {
  return roleNames(role).some((name) => roles[name].authorize(permission).success)
}
