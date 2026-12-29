import type { ContentStatus, PostKind, Role } from '@septima/shared'

/**
 * Las palabras de la consola, en un solo lugar. Los errores llegan como código
 * desde la API y acá se convierten en algo que se pueda leer y accionar: qué
 * pasó y qué hacer, en dos frases o menos.
 */

const ERRORS: Record<string, string> = {
  offline: 'No pudimos hablar con la API. Revisa la conexión y vuelve a intentar.',
  forbidden: 'Tu rol no permite esta acción. Pídele a la propietaria que lo habilite.',
  unauthorized: 'La sesión venció. Vuelve a iniciar sesión.',
  last_admin:
    'Es la última cuenta que puede administrar. Dale ese permiso a otra antes de cambiarla.',
  role_exists: 'Ya hay un rol con ese identificador. Prueba con otro.',
  role_in_use: 'Hay cuentas con este rol. Cámbiales el rol antes de eliminarlo.',
  default_role:
    'Es el rol de quien se registra desde el sitio. Elige otro rol por defecto antes de eliminarlo.',
  unknown_role: 'Ese rol ya no existe. Recarga la página.',
  you_cannot_remove_yourself:
    'No puedes eliminar tu propia cuenta. Pídele a otra persona con permisos que lo haga.',
  user_already_exists: 'Ya hay una cuenta con ese correo. Prueba con otro.',
  user_already_exists_use_another_email: 'Ya hay una cuenta con ese correo. Prueba con otro.',
  invalid_email: 'Escribe un correo completo, como nombre@correo.com.',
  password_too_short: 'La contraseña necesita al menos 8 caracteres.',
  invalid_body: 'Revisa los datos del formulario y vuelve a guardar.',
  duplicate_service: 'Ya existe un servicio con ese identificador. Prueba con otro.',
  invalid_professional: 'Una profesional seleccionada ya no está habilitada. Recarga la página.',
  duplicate_client: 'Esta clienta ya tiene una ficha con ese teléfono o correo.',
  duplicate_supply: 'Ya hay un insumo con ese nombre y esa marca. Prueba con otro.',
  duplicate_supplier: 'Ya hay un proveedor con ese nombre. Prueba con otro.',
  unknown_supplier: 'Ese proveedor ya no existe. Recarga la página.',
  inactive_supply: 'Este insumo está desactivado. Actívalo para registrar movimientos.',
  unknown_supply: 'Uno de los insumos ya no existe. Recarga la página.',
  export_failed: 'No se pudo crear el archivo. Vuelve a intentar.',
  invalid_period: 'La fecha de fin no puede ser anterior a la de inicio.',
  invalid_image: 'Ese archivo no se admite. Usa una imagen JPG, PNG o WebP.',
  failed_photo: 'Hay una foto que no se subió. Reintenta o quítala para guardar.',
  too_many_photos: 'El carrusel llegó a su máximo de fotos. Quita alguna para agregar otra.',
  unknown_image: 'Una de las fotos ya no existe. Quítala y vuelve a agregarla.',
  consent_required: 'Marca el consentimiento de la clienta. Sin él no se puede guardar la ficha.',
  slot_taken: 'Ese horario ya está tomado, elige otro.',
  outside_schedule:
    'Ese turno queda fuera del horario de atención, elige uno de la grilla o abre una apertura para ese día.',
  too_soon: 'Falta muy poco para ese turno, elige uno con más anticipación.',
  override_required:
    'Ese turno es muy pronto o queda fuera del horario, marca la casilla para agendarlo igual.',
  service_not_offered:
    'Esa profesional no atiende este servicio, cambia de profesional o de servicio.',
  invalid_range: 'Esas fechas no forman un rango válido, vuelve a elegir el periodo.',
  not_found: 'Ese registro ya no existe. Recarga la página.',
  unexpected: 'No pudimos guardar el cambio. Vuelve a intentar en un momento.',
}

export function errorCopy(code: string): string {
  return ERRORS[code] ?? ERRORS.unexpected
}

/** `user.role` guarda los nombres separados por coma. */
export function roleNames(role: string | null | undefined): Array<string> {
  return (role ?? '')
    .split(',')
    .map((name) => name.trim())
    .filter((name) => name.length > 0)
}

/** El nombre legible de un rol, o su identificador si el catálogo no lo trae. */
export function roleLabel(roles: Array<Role>, slug: string): string {
  return roles.find((role) => role.slug === slug)?.label ?? slug
}

/**
 * Los recursos del catálogo de permisos, en las palabras del panel. Un recurso
 * que no esté acá se muestra con su identificador: el catálogo es de la API y
 * puede crecer sin que la web se entere.
 */
export const RESOURCE_LABELS: Record<string, string> = {
  user: 'Cuentas',
  session: 'Sesiones',
  service: 'Servicios',
  review: 'Reseñas',
  client: 'Clientas',
  supply: 'Insumos',
  post: 'Contenido del sitio',
  report: 'Reportes',
  clinic: 'Configuración del centro',
  schedule: 'Horario',
  appointment: 'Citas',
  payment: 'Cobros',
  role: 'Roles',
}

export const ACTION_LABELS: Record<string, string> = {
  read: 'Ver',
  list: 'Listar',
  get: 'Ver el detalle',
  create: 'Crear',
  update: 'Editar',
  delete: 'Eliminar',
  'set-role': 'Cambiar el rol',
  ban: 'Suspender',
  impersonate: 'Entrar como la cuenta',
  'impersonate-admins': 'Entrar como una cuenta que administra',
  'set-password': 'Cambiar la contraseña',
  'set-email': 'Cambiar el correo',
  'set-phone': 'Cambiar el teléfono',
  submit: 'Enviar',
  moderate: 'Moderar',
  revoke: 'Cerrar sesiones',
  override: 'Agendar fuera de horario',
  void: 'Anular',
}

export function resourceLabel(resource: string): string {
  return RESOURCE_LABELS[resource] ?? resource
}

export function actionLabel(action: string): string {
  return ACTION_LABELS[action] ?? action
}

/** Cuántos permisos tiene un rol, sumando los de cada recurso. */
export function permissionCount(role: Role): number {
  return Object.values(role.permissions).reduce((total, actions) => total + actions.length, 0)
}

const dateFormatter = new Intl.DateTimeFormat('es-CR', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
})

/** La fecha de alta de una cuenta, corta: `14 feb 2026`. */
export function shortDate(value: string): string {
  const date = new Date(value)

  return Number.isNaN(date.getTime()) ? '—' : dateFormatter.format(date)
}

const quantityFormatter = new Intl.NumberFormat('es-CR')

/** Una cantidad con su unidad, si la lleva: `1 500 ml`. */
export function formatQuantity(quantity: number, unit = ''): string {
  return `${quantityFormatter.format(quantity)} ${unit}`.trim()
}

export const POST_KIND_LABELS: Record<PostKind, string> = {
  news: 'Noticia',
  faq: 'Pregunta frecuente',
}

export const POST_STATUS: Record<ContentStatus, { label: string; color: string }> = {
  draft: { label: 'Borrador', color: 'bg-brand-gold-light' },
  published: { label: 'Publicado', color: 'bg-brand-mint' },
  archived: { label: 'Archivado', color: 'bg-brand-beige' },
}

/** El nombre de un insumo con su marca, porque el mismo puede venir de varias. */
export function supplyLabel({ name, brand }: { name: string; brand: string | null }): string {
  return brand ? `${name} · ${brand}` : name
}
