import { sql } from 'drizzle-orm'
import {
  check,
  index,
  integer,
  primaryKey,
  sqliteTable,
  text,
  uniqueIndex,
} from 'drizzle-orm/sqlite-core'
import { CONTENT_STATUS, POST_KINDS, REVIEW_STATUS, SUPPLY_MOVEMENT_KINDS } from '@septima/shared'
import type { HeroPhoto, RichTextValue } from '@septima/shared'

/**
 * Tablas de Better Auth. Los nombres de columna siguen la convención de la
 * librería; si se regeneran con `pnpm dlx @better-auth/cli generate`, el
 * resultado debe coincidir con esto. `role`, `banned`, `banReason` y
 * `banExpires` las agrega el plugin de admin.
 */
export const user = sqliteTable('user', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  email: text('email').notNull().unique(),
  emailVerified: integer('emailVerified', { mode: 'boolean' }).notNull().default(false),
  image: text('image'),
  role: text('role'),
  banned: integer('banned', { mode: 'boolean' }),
  banReason: text('banReason'),
  banExpires: integer('banExpires', { mode: 'timestamp' }),
  createdAt: integer('createdAt', { mode: 'timestamp' }).notNull(),
  updatedAt: integer('updatedAt', { mode: 'timestamp' }).notNull(),
})

export const session = sqliteTable('session', {
  id: text('id').primaryKey(),
  expiresAt: integer('expiresAt', { mode: 'timestamp' }).notNull(),
  token: text('token').notNull().unique(),
  createdAt: integer('createdAt', { mode: 'timestamp' }).notNull(),
  updatedAt: integer('updatedAt', { mode: 'timestamp' }).notNull(),
  ipAddress: text('ipAddress'),
  userAgent: text('userAgent'),
  impersonatedBy: text('impersonatedBy'),
  userId: text('userId')
    .notNull()
    .references(() => user.id, { onDelete: 'cascade' }),
})

export const account = sqliteTable('account', {
  id: text('id').primaryKey(),
  accountId: text('accountId').notNull(),
  providerId: text('providerId').notNull(),
  userId: text('userId')
    .notNull()
    .references(() => user.id, { onDelete: 'cascade' }),
  accessToken: text('accessToken'),
  refreshToken: text('refreshToken'),
  idToken: text('idToken'),
  accessTokenExpiresAt: integer('accessTokenExpiresAt', { mode: 'timestamp' }),
  refreshTokenExpiresAt: integer('refreshTokenExpiresAt', { mode: 'timestamp' }),
  scope: text('scope'),
  password: text('password'),
  createdAt: integer('createdAt', { mode: 'timestamp' }).notNull(),
  updatedAt: integer('updatedAt', { mode: 'timestamp' }).notNull(),
})

export const verification = sqliteTable('verification', {
  id: text('id').primaryKey(),
  identifier: text('identifier').notNull(),
  value: text('value').notNull(),
  expiresAt: integer('expiresAt', { mode: 'timestamp' }).notNull(),
  createdAt: integer('createdAt', { mode: 'timestamp' }),
  updatedAt: integer('updatedAt', { mode: 'timestamp' }),
})

export const service = sqliteTable('service', {
  id: text('id').primaryKey(),
  slug: text('slug').notNull().unique(),
  name: text('name').notNull(),
  description: text('description'),
  category: text('category'),
  durationMinutes: integer('durationMinutes').notNull(),
  priceCents: integer('priceCents').notNull(),
  status: text('status', { enum: [...CONTENT_STATUS] })
    .notNull()
    .default('draft'),
  sortOrder: integer('sortOrder').notNull().default(0),
  publishedAt: integer('publishedAt', { mode: 'timestamp' }),
  createdAt: integer('createdAt', { mode: 'timestamp' })
    .notNull()
    .$defaultFn(() => new Date()),
  updatedAt: integer('updatedAt', { mode: 'timestamp' })
    .notNull()
    .$defaultFn(() => new Date()),
})

/** Profesionales habilitadas para atender cada servicio. */
export const serviceProfessional = sqliteTable(
  'serviceProfessional',
  {
    serviceId: text('serviceId')
      .notNull()
      .references(() => service.id, { onDelete: 'cascade' }),
    userId: text('userId')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
  },
  (table) => [primaryKey({ columns: [table.serviceId, table.userId] })],
)

/** Reseña de una clienta. Se publica solo después de la moderación. */
export const review = sqliteTable('review', {
  id: text('id').primaryKey(),
  authorName: text('authorName').notNull(),
  authorEmail: text('authorEmail'),
  rating: integer('rating').notNull(),
  body: text('body').notNull(),
  status: text('status', { enum: [...REVIEW_STATUS] })
    .notNull()
    .default('pending'),
  publishedAt: integer('publishedAt', { mode: 'timestamp' }),
  createdAt: integer('createdAt', { mode: 'timestamp' })
    .notNull()
    .$defaultFn(() => new Date()),
  updatedAt: integer('updatedAt', { mode: 'timestamp' })
    .notNull()
    .$defaultFn(() => new Date()),
})

/** Clienta del salón. Distinta de `user`, que es quien puede entrar al sistema. */ export const client =
  sqliteTable(
    'client',
    {
      id: text('id').primaryKey(),
      fullName: text('fullName').notNull(),
      email: text('email'),
      phone: text('phone'),
      notes: text('notes'),
      consentAt: integer('consentAt', { mode: 'timestamp' }),
      anonymizedAt: integer('anonymizedAt', { mode: 'timestamp' }),
      createdAt: integer('createdAt', { mode: 'timestamp' })
        .notNull()
        .$defaultFn(() => new Date()),
      updatedAt: integer('updatedAt', { mode: 'timestamp' })
        .notNull()
        .$defaultFn(() => new Date()),
    },
    (table) => [
      // Varias personas pueden compartir contacto, así que lo único es el nombre junto a cada dato.
      uniqueIndex('client_phone_name_unique').on(table.phone, table.fullName),
      uniqueIndex('client_email_name_unique').on(table.email, table.fullName),
    ],
  )

/** Noticia o pregunta frecuente del sitio. En una pregunta, `title` es la pregunta. */
export const post = sqliteTable(
  'post',
  {
    id: text('id').primaryKey(),
    kind: text('kind', { enum: [...POST_KINDS] }).notNull(),
    title: text('title').notNull(),
    body: text('body').notNull(),
    // Nombre del archivo en R2. Cada imagen nueva estrena nombre, así se puede cachear.
    imageKey: text('imageKey'),
    startsOn: text('startsOn'),
    endsOn: text('endsOn'),
    status: text('status', { enum: [...CONTENT_STATUS] })
      .notNull()
      .default('draft'),
    // Orden de las preguntas. Las noticias quedan en cero y van por fecha.
    position: integer('position').notNull().default(0),
    publishedAt: integer('publishedAt', { mode: 'timestamp' }),
    createdAt: integer('createdAt', { mode: 'timestamp' })
      .notNull()
      .$defaultFn(() => new Date()),
    updatedAt: integer('updatedAt', { mode: 'timestamp' })
      .notNull()
      .$defaultFn(() => new Date()),
  },
  (table) => [index('post_kind_status').on(table.kind, table.status)],
)

/** Todo lo que se configura del centro. Es una sola fila, porque hay un solo centro. */
export const clinic = sqliteTable('clinic', {
  id: text('id').primaryKey(),
  slogan: text('slogan').notNull(),
  mission: text('mission').notNull(),
  vision: text('vision').notNull(),
  // El documento con formato. La API deriva de acá el texto de arriba al guardar.
  sloganDoc: text('sloganDoc', { mode: 'json' }).$type<RichTextValue>(),
  missionDoc: text('missionDoc', { mode: 'json' }).$type<RichTextValue>(),
  visionDoc: text('visionDoc', { mode: 'json' }).$type<RichTextValue>(),
  // Van juntas y en orden, porque siempre se leen y se guardan todas a la vez.
  heroPhotos: text('heroPhotos', { mode: 'json' }).$type<Array<HeroPhoto>>().notNull(),
  // SQLite exige un valor por defecto al agregar columnas; los reales los pone la migración 0016.
  name: text('name').notNull().default(''),
  nameRest: text('nameRest').notNull().default(''),
  about: text('about').notNull().default(''),
  place: text('place').notNull().default(''),
  address: text('address').notNull().default(''),
  whatsapp: text('whatsapp'),
  instagram: text('instagram'),
  minAdvanceMinutes: integer('minAdvanceMinutes').notNull().default(30),
  cancelHours: integer('cancelHours').notNull().default(24),
  userName: text('userName').notNull(),
  updatedAt: integer('updatedAt', { mode: 'timestamp' }).notNull(),
})

/** A quién se le compra. Solo se ve en la consola. */
export const supplier = sqliteTable('supplier', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  nameKey: text('nameKey').notNull().unique(),
  phone: text('phone'),
  email: text('email'),
  notes: text('notes'),
  createdAt: integer('createdAt', { mode: 'timestamp' })
    .notNull()
    .$defaultFn(() => new Date()),
  updatedAt: integer('updatedAt', { mode: 'timestamp' })
    .notNull()
    .$defaultFn(() => new Date()),
})

/** Insumo de uso interno. No se vende ni se muestra en el sitio. */
export const supply = sqliteTable(
  'supply',
  {
    id: text('id').primaryKey(),
    name: text('name').notNull(),
    brand: text('brand'),
    supplierId: text('supplierId').references(() => supplier.id),
    // El nombre y la marca sin tildes ni mayúsculas, para impedir repetidos y buscar por ambos.
    nameKey: text('nameKey').notNull().unique(),
    unit: text('unit').notNull(),
    stock: integer('stock').notNull(),
    minStock: integer('minStock').notNull(),
    active: integer('active', { mode: 'boolean' }).notNull().default(true),
    createdAt: integer('createdAt', { mode: 'timestamp' })
      .notNull()
      .$defaultFn(() => new Date()),
    updatedAt: integer('updatedAt', { mode: 'timestamp' })
      .notNull()
      .$defaultFn(() => new Date()),
  },
  (table) => [check('supply_stock_not_negative', sql`${table.stock} >= 0`)],
)

/** Historial de existencias. Solo se agregan filas: no se editan ni se borran. */
export const supplyHistory = sqliteTable(
  // En la base conserva su primer nombre: Drizzle solo sabe renombrarla borrándola y creándola.
  'supplyMovement',
  {
    id: text('id').primaryKey(),
    supplyId: text('supplyId')
      .notNull()
      .references(() => supply.id),
    kind: text('kind', { enum: [...SUPPLY_MOVEMENT_KINDS] }).notNull(),
    // Con signo: positiva si entra, negativa si sale.
    quantity: integer('quantity').notNull(),
    note: text('note'),
    occurredOn: text('occurredOn').notNull(),
    userId: text('userId').references(() => user.id, { onDelete: 'set null' }),
    // Copia del nombre, para que el historial lo conserve si se elimina la cuenta.
    userName: text('userName').notNull(),
    createdAt: integer('createdAt', { mode: 'timestamp_ms' })
      .notNull()
      .$defaultFn(() => new Date()),
  },
  (table) => [index('supplyMovement_supply_date').on(table.supplyId, table.createdAt)],
)

/** Cuánto de cada insumo gasta un servicio. */
export const serviceSupply = sqliteTable(
  'serviceSupply',
  {
    serviceId: text('serviceId')
      .notNull()
      .references(() => service.id, { onDelete: 'cascade' }),
    supplyId: text('supplyId')
      .notNull()
      .references(() => supply.id),
    quantity: integer('quantity').notNull(),
  },
  (table) => [primaryKey({ columns: [table.serviceId, table.supplyId] })],
)

/**
 * Roles del sistema. El catálogo de recursos y acciones vive en el código
 * (`apps/api/src/permissions.ts`), porque es el contrato de la API; acá vive
 * qué acciones tiene cada rol, que es lo que la propietaria administra.
 *
 * `user.role` guarda el nombre de uno o varios roles separados por coma,
 * porque es el formato que lee el plugin de admin de Better Auth.
 */
export const role = sqliteTable('role', {
  slug: text('slug').primaryKey(),
  label: text('label').notNull(),
  description: text('description'),
  rank: integer('rank').notNull().default(0),
  isDefault: integer('isDefault', { mode: 'boolean' }).notNull().default(false),
  createdAt: integer('createdAt', { mode: 'timestamp' })
    .notNull()
    .$defaultFn(() => new Date()),
  updatedAt: integer('updatedAt', { mode: 'timestamp' })
    .notNull()
    .$defaultFn(() => new Date()),
})

/** Una acción concedida a un rol. La llave primaria evita repetidos. */
export const rolePermission = sqliteTable(
  'rolePermission',
  {
    roleSlug: text('roleSlug')
      .notNull()
      .references(() => role.slug, { onDelete: 'cascade' }),
    resource: text('resource').notNull(),
    action: text('action').notNull(),
  },
  (table) => [primaryKey({ columns: [table.roleSlug, table.resource, table.action] })],
)

/**
 * Tabla de Better Auth para el límite de peticiones cuando `rateLimit.storage`
 * es `database`. Es su forma, no la nuestra: `key`, `count` y `lastRequest` en
 * milisegundos. `id` no lo usa nadie, pero el chequeo de esquema de la librería
 * exige una columna con ese nombre en toda tabla.
 */
export const rateLimit = sqliteTable('rateLimit', {
  id: text('id')
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),
  key: text('key').notNull().unique(),
  count: integer('count').notNull(),
  lastRequest: integer('lastRequest').notNull(),
})

export const schema = {
  user,
  session,
  account,
  verification,
  service,
  serviceProfessional,
  review,
  client,
  post,
  clinic,
  supplier,
  supply,
  supplyHistory,
  serviceSupply,
  role,
  rolePermission,
  rateLimit,
}
