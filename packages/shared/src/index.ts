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
