import { z } from 'zod'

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

export const serviceCreateSchema = z.object({
  slug,
  name: z.string().min(1).max(120),
  description: z.string().max(2000).nullish(),
  durationMinutes: z.number().int().positive().max(600),
  priceCents: z.number().int().nonnegative(),
  status: z.enum(CONTENT_STATUS).default('draft'),
  sortOrder: z.number().int().nonnegative().default(0),
})

export const serviceUpdateSchema = serviceCreateSchema.partial()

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

export const clientCreateSchema = z.object({
  fullName: z.string().min(1).max(120),
  email: z.email().nullish(),
  phone: z.string().max(40).nullish(),
  notes: z.string().max(2000).nullish(),
})

export const clientUpdateSchema = clientCreateSchema.partial()

export type ClientCreate = z.infer<typeof clientCreateSchema>
export type ClientUpdate = z.infer<typeof clientUpdateSchema>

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
  data: z.object({ user: sessionUserSchema }).nullable(),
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

export const serviceSchema = z.object({
  id: z.string(),
  slug: z.string(),
  name: z.string(),
  description: z.string().nullish(),
  durationMinutes: z.number().int(),
  priceCents: z.number().int(),
  sortOrder: z.number().int(),
})

export type Service = z.infer<typeof serviceSchema>

export const serviceListSchema = z.object({ data: z.array(serviceSchema) })

export const reviewSchema = z.object({
  id: z.string(),
  authorName: z.string(),
  rating: z.number().int(),
  body: z.string(),
})

export type Review = z.infer<typeof reviewSchema>

export const reviewListSchema = z.object({ data: z.array(reviewSchema) })
