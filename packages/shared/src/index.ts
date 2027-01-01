import { z } from 'zod'
import { APPOINTMENT_STATUS, PAYMENT_METHODS } from './agenda.ts'
import { richTextBodySchema, richTextFits, richTextTitleSchema } from './rich-text.ts'

export * from './agenda.ts'
export * from './rich-text.ts'
export * from './slug.ts'

/**
 * Contratos entre la API y la web. Los estados viven acá y no en la base para
 * que el esquema de Drizzle y los formularios hablen del mismo vocabulario.
 */

export const CONTENT_STATUS = ['draft', 'published', 'archived'] as const
export type ContentStatus = (typeof CONTENT_STATUS)[number]

export const REVIEW_STATUS = ['pending', 'approved', 'rejected'] as const
export type ReviewStatus = (typeof REVIEW_STATUS)[number]

const slug = z
  .string()
  .min(1)
  .max(80)
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'slug must be lowercase words separated by hyphens')

export const serviceCreateSchema = z
  .object({
    slug,
    name: z.string().trim().min(1).max(120),
    category: z.string().trim().min(1).max(80).nullish(),
    professionalIds: z.array(z.string().min(1).max(128)).max(40).optional(),
    description: z.string().max(2000).nullish(),
    durationMinutes: z.number().int().positive().max(600),
    priceCents: z.number().int().nonnegative().max(100_000_000_000),
    status: z.enum(CONTENT_STATUS).default('draft'),
    sortOrder: z.number().int().nonnegative().max(1_000_000).default(0),
  })
  .strict()

export const serviceUpdateSchema = serviceCreateSchema
  .omit({ status: true, sortOrder: true })
  .partial()
  .extend({
    status: z.enum(CONTENT_STATUS).optional(),
    sortOrder: z.number().int().nonnegative().max(1_000_000).optional(),
  })

export type ServiceCreate = z.infer<typeof serviceCreateSchema>
export type ServiceUpdate = z.infer<typeof serviceUpdateSchema>

export const reviewCreateSchema = z.object({
  authorName: z.string().min(1).max(120),
  authorEmail: z.email().nullish(),
  rating: z.number().int().min(1).max(5),
  body: z.string().min(1).max(2000),
})

export const reviewModerateSchema = z.object({
  status: z.enum(REVIEW_STATUS).exclude(['pending']),
})

export type ReviewCreate = z.infer<typeof reviewCreateSchema>
export type ReviewModerate = z.infer<typeof reviewModerateSchema>

export const profileUpdateSchema = z.object({
  name: z.string().min(1).max(120).optional(),
  image: z.url().nullish(),
})

export type ProfileUpdate = z.infer<typeof profileUpdateSchema>

// Quita separadores y el código 506, para que un mismo número se guarde siempre igual.
export function normalizePhone(phone: string): string {
  return phone.replaceAll(/[\s().-]/g, '').replace(/^(?:\+|00)?506(?=\d{8}$)/, '')
}

const contactFields = {
  email: z.email().toLowerCase().nullish(),
  phone: z
    .string()
    .max(40)
    .transform((phone) => normalizePhone(phone) || null)
    .nullish(),
  notes: z.string().max(2000).nullish(),
}

export const clientCreateSchema = z.object({
  fullName: z.string().trim().min(1).max(120),
  ...contactFields,
  consent: z.literal(true),
})

export const clientUpdateSchema = clientCreateSchema.omit({ consent: true }).partial()

export type ClientCreate = z.infer<typeof clientCreateSchema>
export type ClientUpdate = z.infer<typeof clientUpdateSchema>

export const POST_KINDS = ['news', 'faq'] as const
export type PostKind = (typeof POST_KINDS)[number]

export const POST_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const
export const MAX_POST_IMAGE_BYTES = 5 * 1024 * 1024

const postFields = z.object({
  title: z.string().trim().min(1).max(160),
  body: z.string().trim().min(1).max(2000),
  startsOn: z.iso.date().nullish(),
  endsOn: z.iso.date().nullish(),
})

export const postCreateSchema = postFields.extend({
  kind: z.enum(POST_KINDS),
  status: z.enum(CONTENT_STATUS).default('draft'),
})

export const postUpdateSchema = postFields
  .extend({ status: z.enum(CONTENT_STATUS), removeImage: z.boolean() })
  .partial()

export const postOrderSchema = z.object({ ids: z.array(z.string()).min(1).max(100) })

export type PostCreate = z.input<typeof postCreateSchema>
export type PostUpdate = z.infer<typeof postUpdateSchema>

export const SUPPLY_MOVEMENT_KINDS = ['initial', 'entry', 'consumption', 'adjustment'] as const
export type SupplyMovementKind = (typeof SUPPLY_MOVEMENT_KINDS)[number]

export const SUPPLY_VIEWS = ['active', 'low', 'inactive'] as const
export type SupplyView = (typeof SUPPLY_VIEWS)[number]

/** Las unidades que se pueden elegir. La base guarda el mismo texto que se muestra. */
export const MEASURE_UNITS = [
  'ml',
  'g',
  'unidades',
  'pares',
  'cajas',
  'paquetes',
  'frascos',
  'ampollas',
  'rollos',
] as const
export type MeasureUnit = (typeof MEASURE_UNITS)[number]

export const supplierCreateSchema = z.object({
  name: z.string().trim().min(1).max(120),
  ...contactFields,
})
export const supplierUpdateSchema = supplierCreateSchema.partial()

export type SupplierCreate = z.infer<typeof supplierCreateSchema>
export type SupplierUpdate = z.infer<typeof supplierUpdateSchema>

export const MAX_SUPPLY_QUANTITY = 1_000_000
export const MAX_SERVICE_SUPPLIES = 30

const stockLevel = z.number().int().nonnegative().max(MAX_SUPPLY_QUANTITY)
const supplyQuantity = z.number().int().positive().max(MAX_SUPPLY_QUANTITY)

const supplyFields = z.object({
  name: z.string().trim().min(1).max(120),
  brand: z.string().trim().min(1).max(80).nullish(),
  supplierId: z.string().nullish(),
  unit: z.enum(MEASURE_UNITS),
  minStock: stockLevel,
})

export const supplyCreateSchema = supplyFields.extend({ initialStock: stockLevel })
export const supplyUpdateSchema = supplyFields.extend({ active: z.boolean() }).partial()

export const supplyMovementCreateSchema = z.discriminatedUnion('kind', [
  z.object({
    kind: z.literal('entry'),
    quantity: supplyQuantity,
    occurredOn: z.iso.date(),
    note: z.string().trim().max(500).nullish(),
  }),
  z.object({
    kind: z.literal('adjustment'),
    countedStock: stockLevel,
    note: z.string().trim().min(1).max(500),
  }),
])

export const serviceSupplySchema = z.object({ supplyId: z.string(), quantity: supplyQuantity })

export const serviceSuppliesSchema = z.object({
  supplies: z
    .array(serviceSupplySchema)
    .max(MAX_SERVICE_SUPPLIES)
    .refine((items) => new Set(items.map((item) => item.supplyId)).size === items.length),
})

export type SupplyCreate = z.infer<typeof supplyCreateSchema>
export type SupplyUpdate = z.infer<typeof supplyUpdateSchema>
export type SupplyMovementCreate = z.infer<typeof supplyMovementCreateSchema>
export type ServiceSupply = z.infer<typeof serviceSupplySchema>

// El servidor corre en UTC, y de noche ya sería el día siguiente en Costa Rica.
export function todayInCostaRica(): string {
  return dayInCostaRica(new Date())
}

export function dayInCostaRica(date: Date): string {
  return date.toLocaleDateString('en-CA', { timeZone: 'America/Costa_Rica' })
}

/**
 * El nombre de un rol es su identificador y también parte de la URL, así que
 * sigue la convención de rutas del repo: minúsculas, sin guiones ni puntos.
 */
const roleSlug = z
  .string()
  .min(2)
  .max(40)
  .regex(/^[a-z][a-z0-9]*$/, 'role names are lowercase letters and digits only')

/** Permisos de un rol: un recurso por llave y sus acciones como valores. */
export const permissionSetSchema = z.record(
  z.string().min(1).max(40),
  z.array(z.string().min(1).max(40)),
)

export type PermissionSet = z.infer<typeof permissionSetSchema>

export const roleCreateSchema = z.object({
  slug: roleSlug,
  label: z.string().min(1).max(80),
  description: z.string().max(500).nullish(),
  rank: z.number().int().min(0).max(1000).default(0),
  permissions: permissionSetSchema.default({}),
})

export const roleUpdateSchema = roleCreateSchema.omit({ slug: true }).partial()

export type RoleCreate = z.infer<typeof roleCreateSchema>
export type RoleUpdate = z.infer<typeof roleUpdateSchema>

/** Un usuario puede tener varios roles, y el orden no significa jerarquía. */
export const userUpdateSchema = z.object({
  role: z.array(roleSlug).min(1).max(10).optional(),
})

export type UserUpdate = z.infer<typeof userUpdateSchema>

/**
 * Formas de respuesta que la web consume de la API. Se validan al entrar para
 * que un cambio en el backend se note acá y no en la pantalla.
 */

export const sessionUserSchema = z.object({
  id: z.string(),
  name: z.string(),
  email: z.string(),
  role: z.string().nullish(),
})

export type SessionUser = z.infer<typeof sessionUserSchema>

export const sessionResponseSchema = z.object({
  data: z
    .object({
      user: sessionUserSchema,
      // Permisos efectivos como `recurso:acción`, resueltos por el rol. La
      // consola arma el menú con esto en vez de repetir la tabla de roles.
      permissions: z.array(z.string()).default([]),
    })
    .nullable(),
})

export const roleSchema = z.object({
  slug: z.string(),
  label: z.string(),
  description: z.string().nullish(),
  rank: z.number().int(),
  isDefault: z.boolean(),
  permissions: permissionSetSchema,
})

export type Role = z.infer<typeof roleSchema>

export const roleListSchema = z.object({ data: z.array(roleSchema) })

export const userSummarySchema = z.object({
  id: z.string(),
  name: z.string(),
  email: z.string(),
  role: z.string().nullish(),
  banned: z.boolean().nullish(),
  createdAt: z.string(),
})

export type UserSummary = z.infer<typeof userSummarySchema>

export const userListSchema = z.object({
  data: z.array(userSummarySchema),
  total: z.number().int(),
  limit: z.number().int(),
  offset: z.number().int(),
})

export type UserList = z.infer<typeof userListSchema>

/**
 * El alta la resuelve el plugin de admin de Better Auth, que pide nombre,
 * correo y contraseña. El rol es un nombre del catálogo, no una lista: quien
 * se crea desde el panel entra con uno y se ajusta después.
 */
export const userCreateSchema = z.object({
  name: z.string().min(1).max(120),
  email: z.email(),
  password: z.string().min(8).max(128),
  role: roleSlug,
})

export type UserCreate = z.infer<typeof userCreateSchema>

/** El catálogo de permisos como matriz: cada recurso con sus acciones. */
export const permissionCatalogSchema = z.array(
  z.object({
    resource: z.string(),
    actions: z.array(
      z.object({
        action: z.string(),
        requires: z.array(z.string()),
      }),
    ),
  }),
)

export type PermissionCatalog = z.infer<typeof permissionCatalogSchema>

export const permissionCatalogResponseSchema = z.object({ data: permissionCatalogSchema })

export const clientSchema = z.object({
  id: z.string(),
  fullName: z.string(),
  email: z.string().nullable(),
  phone: z.string().nullable(),
  notes: z.string().nullable(),
  consentAt: z.string().nullable(),
})

export type Client = z.infer<typeof clientSchema>

export const clientListSchema = z.object({
  data: z.array(clientSchema),
  total: z.number().int(),
})

export const clientDuplicateSchema = z.object({ data: clientSchema })

export const postSchema = z.object({
  id: z.string(),
  kind: z.enum(POST_KINDS),
  title: z.string(),
  body: z.string(),
  imageKey: z.string().nullable(),
  startsOn: z.string().nullable(),
  endsOn: z.string().nullable(),
  status: z.enum(CONTENT_STATUS),
  publishedAt: z.string().nullable(),
})

export type Post = z.infer<typeof postSchema>

export const postListSchema = z.object({ data: z.array(postSchema), total: z.number().int() })

export const supplierSchema = z.object({
  id: z.string(),
  name: z.string(),
  phone: z.string().nullable(),
  email: z.string().nullable(),
  notes: z.string().nullable(),
})

export type Supplier = z.infer<typeof supplierSchema>

export const supplierListSchema = z.object({ data: z.array(supplierSchema) })
export const supplierResponseSchema = z.object({ data: supplierSchema })

export const supplySchema = z.object({
  id: z.string(),
  name: z.string(),
  brand: z.string().nullable(),
  supplierId: z.string().nullable(),
  unit: z.string(),
  stock: z.number().int(),
  minStock: z.number().int(),
  active: z.boolean(),
})

export type Supply = z.infer<typeof supplySchema>

export const supplyListSchema = z.object({
  data: z.array(supplySchema),
  total: z.number().int(),
  lowTotal: z.number().int(),
})

export const supplyMovementSchema = z.object({
  id: z.string(),
  kind: z.enum(SUPPLY_MOVEMENT_KINDS),
  quantity: z.number().int(),
  stockAfter: z.number().int(),
  note: z.string().nullable(),
  occurredOn: z.string(),
  userName: z.string(),
})

export type SupplyMovement = z.infer<typeof supplyMovementSchema>

export const supplyMovementListSchema = z.object({
  data: z.array(supplyMovementSchema),
  total: z.number().int(),
})

export const supplyResponseSchema = z.object({ data: supplySchema })

export const serviceSupplyItemSchema = serviceSupplySchema.extend({
  name: z.string(),
  brand: z.string().nullable(),
  unit: z.string(),
})

export type ServiceSupplyItem = z.infer<typeof serviceSupplyItemSchema>

export const serviceSupplyListSchema = z.object({ data: z.array(serviceSupplyItemSchema) })

export const serviceSchema = z.object({
  category: z.string().nullable(),
  status: z.enum(CONTENT_STATUS),
  professionalIds: z.array(z.string()).optional(),
  id: z.string(),
  slug: z.string(),
  name: z.string(),
  description: z.string().nullish(),
  durationMinutes: z.number().int(),
  priceCents: z.number().int(),
  sortOrder: z.number().int(),
  image: z.string().nullish(),
})

export type Service = z.infer<typeof serviceSchema>

export const serviceListSchema = z.object({
  data: z.array(serviceSchema),
  total: z.number().int().nonnegative(),
})

export const serviceProfessionalSchema = z.object({ id: z.string(), name: z.string() })
export type ServiceProfessional = z.infer<typeof serviceProfessionalSchema>
export const serviceCategoryListSchema = z.object({ data: z.array(z.string()) })
export const serviceProfessionalListSchema = z.object({ data: z.array(serviceProfessionalSchema) })

export const SERVICE_ADMIN_PERMISSIONS = [
  'service:create',
  'service:update',
  'service:delete',
] as const

export function serviceCategorySlug(name: string): string {
  return `service-${encodeURIComponent(name)}`
}

export const reviewSchema = z.object({
  id: z.string(),
  authorName: z.string(),
  rating: z.number().int(),
  body: z.string(),
})

export type Review = z.infer<typeof reviewSchema>

export const reviewListSchema = z.object({ data: z.array(reviewSchema) })

// Vitrina: lo que muestran la landing y el catálogo.

export const CATALOG_KINDS = ['service', 'product'] as const
export type CatalogKind = (typeof CATALOG_KINDS)[number]

export const categorySchema = z.object({
  slug: z.string(),
  name: z.string(),
})

export type Category = z.infer<typeof categorySchema>

export const catalogItemSchema = z.object({
  id: z.string(),
  kind: z.enum(CATALOG_KINDS),
  name: z.string(),
  // Slug de una categoría del mismo `kind`.
  category: z.string().nullable(),
  description: z.string().nullable(),
  benefit: z.string().nullable(),
  // En colones enteros. Null cuando el precio se consulta.
  price: z.number().int().nonnegative().nullable(),
  // Solo los servicios tienen duración.
  durationMinutes: z.number().int().positive().nullable(),
  // Cuántos se pueden pedir de una vez. Un servicio es uno por cita.
  maxQuantity: z.number().int().min(1).default(1),
  image: z.string().nullable(),
})

export type CatalogItem = z.infer<typeof catalogItemSchema>

export const promotionSchema = z.object({
  id: z.string(),
  title: z.string(),
  description: z.string(),
  day: z.string(),
  image: z.string().nullable(),
})

export type Promotion = z.infer<typeof promotionSchema>

export const publicReviewSchema = reviewSchema.extend({
  // AAAA-MM-DD.
  date: z.string().nullable(),
})

export type PublicReview = z.infer<typeof publicReviewSchema>

export const heroSlideSchema = z.object({
  label: z.string(),
  image: z.string().nullable(),
})

export type HeroSlide = z.infer<typeof heroSlideSchema>

// Días como en `Date.getDay()`: 0 es domingo. Un día que no aparece está cerrado.
export const ownerSchema = z.object({
  name: z.string(),
  role: z.string(),
  bio: z.string(),
  photo: z.string().nullable(),
  yearsOfExperience: z.number().int().nonnegative().nullable(),
  credentials: z.array(z.string()),
})

export type Owner = z.infer<typeof ownerSchema>

export const openingHoursSchema = z.object({
  day: z.number().int().min(0).max(6),
  opens: z.string().regex(/^\d{2}:\d{2}$/),
  closes: z.string().regex(/^\d{2}:\d{2}$/),
})

export type OpeningHours = z.infer<typeof openingHoursSchema>

export const clinicSchema = z.object({
  name: z.string(),
  nameRest: z.string(),
  slogan: z.string(),
  about: z.string(),
  place: z.string(),
  address: z.string(),
  // Latitud y longitud: con solo el nombre, Google busca cerca de quien visita la página.
  mapsQuery: z.string(),
  // Con código de país, sin espacios ni +.
  whatsapp: z.string().regex(/^\d+$/).nullable(),
  email: z.email().nullable(),
  instagram: z.url().nullable(),
  instagramHandle: z.string().nullable(),
  hours: z.array(openingHoursSchema),
})

export const openingHoursResponseSchema = z.object({ data: z.array(openingHoursSchema) })

export type Clinic = z.infer<typeof clinicSchema>

export const storefrontSchema = z.object({
  clinic: clinicSchema,
  categories: z.object({
    services: z.array(categorySchema),
    products: z.array(categorySchema),
  }),
  catalog: z.array(catalogItemSchema),
  promotions: z.array(promotionSchema),
  reviews: z.array(publicReviewSchema),
  owner: ownerSchema,
  heroSlides: z.array(heroSlideSchema),
})

export type Storefront = z.infer<typeof storefrontSchema>

export const REPORT_TYPES = ['appointments', 'income', 'clients', 'supplies'] as const
export type ReportType = (typeof REPORT_TYPES)[number]

export const reportPeriodSchema = z
  .object({ from: z.iso.date(), to: z.iso.date() })
  .refine(({ from, to }) => from <= to)

export type ReportPeriod = z.infer<typeof reportPeriodSchema>

export const appointmentsReportSchema = z.object({
  data: z.object({
    booked: z.number().int(),
    done: z.number().int(),
    cancelled: z.number().int(),
    noShow: z.number().int(),
    /** Las atendidas del período anterior de igual duración. */
    previousDone: z.number().int(),
    rows: z.array(
      z.object({
        clientName: z.string(),
        serviceName: z.string(),
        professionalName: z.string(),
        startsAt: z.string(),
        status: z.enum(APPOINTMENT_STATUS),
      }),
    ),
  }),
})

export type AppointmentsReport = z.infer<typeof appointmentsReportSchema>['data']

export const incomeReportSchema = z.object({
  data: z.object({
    methods: z.array(z.object({ method: z.enum(PAYMENT_METHODS), amountCents: z.number().int() })),
    rows: z.array(
      z.object({
        paidAt: z.string(),
        method: z.enum(PAYMENT_METHODS),
        reference: z.string().nullable(),
        takenByName: z.string(),
        amountCents: z.number().int(),
      }),
    ),
  }),
})

export type IncomeReport = z.infer<typeof incomeReportSchema>['data']

export const clientsReportSchema = z.object({
  data: z.object({
    newClients: z.number().int(),
    withConsent: z.number().int(),
    rows: z.array(
      z.object({ fullName: z.string(), createdAt: z.string(), consentAt: z.string().nullable() }),
    ),
  }),
})

export type ClientsReport = z.infer<typeof clientsReportSchema>['data']

export const suppliesReportSchema = z.object({
  data: z.object({
    entries: z.number().int(),
    consumptions: z.number().int(),
    adjustments: z.number().int(),
    rows: z.array(
      z.object({
        name: z.string(),
        brand: z.string().nullable(),
        unit: z.string(),
        entered: z.number().int(),
        consumed: z.number().int(),
        adjusted: z.number().int(),
      }),
    ),
  }),
})

export type SuppliesReport = z.infer<typeof suppliesReportSchema>['data']

// Con código de país, sin espacios ni +.
export const WHATSAPP_PATTERN = /^\d{10,15}$/
// Admite lo que agrega el botón de compartir de Instagram después del usuario.
export const INSTAGRAM_PATTERN = /^https:\/\/(www\.)?instagram\.com\/[\w.]+\/?(\?\S*)?$/
// Un mes, para que un cero de más no deje la agenda cerrada.
export const MAX_ADVANCE_MINUTES = 43_200
export const MAX_CANCEL_HOURS = 720

export const MAX_HERO_PHOTOS = 6
export const MAX_SLOGAN_LENGTH = 120
export const MAX_PURPOSE_LENGTH = 300

// Las fotos iniciales viajan con el sitio y no están en R2: su clave empieza así.
export const SITE_PHOTO_PREFIX = '5e971a00-1060-4000-8000-00000000000'
export const LOGO_PHOTO_KEY = `${SITE_PHOTO_PREFIX}1`

export const heroPhotoSchema = z.object({
  imageKey: z.uuid(),
  label: z.string().trim().min(1).max(80),
})

export type HeroPhoto = z.infer<typeof heroPhotoSchema>

export const homeContentSchema = z.object({
  sloganDoc: richTextTitleSchema.refine((value) => richTextFits(value, MAX_SLOGAN_LENGTH, 1)),
  missionDoc: richTextBodySchema.refine((value) => richTextFits(value, MAX_PURPOSE_LENGTH)),
  visionDoc: richTextBodySchema.refine((value) => richTextFits(value, MAX_PURPOSE_LENGTH)),
  heroPhotos: z
    .array(heroPhotoSchema)
    .max(MAX_HERO_PHOTOS)
    .refine((photos) => new Set(photos.map((photo) => photo.imageKey)).size === photos.length),
})

export type HomeContent = z.infer<typeof homeContentSchema>

// Es null mientras nadie haya guardado la portada.
export const homeContentResponseSchema = z.object({ data: homeContentSchema.nullable() })

/** Lo que la propietaria configura del centro: sus datos y sus políticas de cita. */
export const clinicSettingsSchema = z.object({
  name: z.string().trim().min(1).max(60),
  nameRest: z.string().trim().max(60),
  about: z.string().trim().min(1).max(300),
  place: z.string().trim().min(1).max(80),
  address: z.string().trim().min(1).max(160),
  whatsapp: z.string().regex(WHATSAPP_PATTERN).nullable(),
  email: z.email().max(200).nullable(),
  instagram: z.string().max(200).regex(INSTAGRAM_PATTERN).nullable(),
  minAdvanceMinutes: z.number().int().min(0).max(MAX_ADVANCE_MINUTES),
  cancelHours: z.number().int().min(0).max(MAX_CANCEL_HOURS),
})

export type ClinicSettings = z.infer<typeof clinicSettingsSchema>

export const clinicSettingsResponseSchema = z.object({ data: clinicSettingsSchema })
export const imageUploadSchema = z.object({ data: z.object({ imageKey: z.uuid() }) })
