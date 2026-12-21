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

export const ownerSchema = z.object({
  name: z.string(),
  role: z.string(),
  bio: z.string(),
  photo: z.string().nullable(),
  yearsOfExperience: z.number().int().nonnegative().nullable(),
  credentials: z.array(z.string()),
})

export type Owner = z.infer<typeof ownerSchema>

export const heroSlideSchema = z.object({
  label: z.string(),
  image: z.string().nullable(),
})

export type HeroSlide = z.infer<typeof heroSlideSchema>

// Días como en `Date.getDay()`: 0 es domingo. Un día que no aparece está cerrado.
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
  summary: z.string(),
  about: z.string(),
  place: z.string(),
  address: z.string(),
  mapsQuery: z.string(),
  // Con código de país, sin espacios ni +.
  whatsapp: z.string().regex(/^\d+$/).nullable(),
  instagram: z.url(),
  instagramHandle: z.string(),
  hours: z.array(openingHoursSchema),
  hoursNote: z.string(),
  treatmentMinutes: z.number().int().positive(),
})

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
