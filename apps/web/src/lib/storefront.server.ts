import {
  LOGO_PHOTO_KEY,
  clinicSchema,
  dayInCostaRica,
  richTextFromPlainText,
  richTextIsEmpty,
  ownerSchema,
  serviceCategorySlug,
} from '@septima/shared'
import type {
  CatalogItem,
  Clinic,
  HomeContent,
  Post,
  PublicReview,
  Review,
  RichTextValue,
  Service,
  Storefront,
} from '@septima/shared'
import clinicContent from '#/content/clinic.json'
import ownerContent from '#/content/owner.json'
import { heroPhotoUrl, postImageUrl } from './format.ts'
import {
  listPublicPosts,
  listReviews,
  listServiceCategories,
  listServices,
  readClinicSettings,
  readHomeContent,
  readOpeningHours,
} from './api.server.ts'

// Los datos reales del centro, por si la API no responde.
const DEFAULT_CLINIC: Clinic = clinicSchema.parse(clinicContent)

// Pendiente: la presentación de la propietaria todavía no tiene tabla.
const OWNER = ownerSchema.parse(ownerContent)

/** Lo que se ve hasta que la propietaria guarda la portada por primera vez. */
export const DEFAULT_HOME_CONTENT: HomeContent = {
  sloganDoc: richTextFromPlainText(DEFAULT_CLINIC.slogan),
  missionDoc: richTextFromPlainText(''),
  visionDoc: richTextFromPlainText(''),
  heroPhotos: [{ imageKey: LOGO_PHOTO_KEY, label: 'Logo de Séptima Beauty Clinic' }],
}

async function readHome(): Promise<HomeContent> {
  const result = await readHomeContent()

  return (result.ok && result.data) || DEFAULT_HOME_CONTENT
}

function serviceToItem(service: Service): CatalogItem {
  return {
    id: service.id,
    kind: 'service',
    name: service.name,
    category: service.category ? serviceCategorySlug(service.category) : null,
    description: service.description ?? null,
    benefit: null,
    // En cero, el dato está pendiente y no se muestra.
    price: Math.round(service.priceCents / 100) || null,
    durationMinutes: service.durationMinutes || null,
    maxQuantity: 1,
    image: service.image ?? null,
  }
}

function reviewToPublic(review: Review): PublicReview {
  return { ...review, date: null }
}

function postToNews({ id, title, body, imageKey, startsOn, publishedAt }: Post): NewsItem {
  return {
    id,
    title,
    body,
    image: imageKey ? postImageUrl(imageKey) : null,
    date: startsOn ?? (publishedAt ? dayInCostaRica(new Date(publishedAt)) : null),
  }
}

export type NewsItem = {
  id: string
  title: string
  body: string
  image: string | null
  date: string | null
}
export type FaqItem = Pick<Post, 'id' | 'title' | 'body'>
export type LandingData = Omit<Storefront, 'catalog' | 'categories' | 'clinic'> & {
  slogan: RichTextValue
  mission: RichTextValue | null
  vision: RichTextValue | null
  news: Array<NewsItem>
  faqs: Array<FaqItem>
}
export type CatalogData = Pick<Storefront, 'catalog' | 'categories'> & {
  servicesUnavailable: boolean
}

// Lo que se configura en la consola manda sobre los datos por defecto.
export async function readClinic(): Promise<Clinic> {
  const [result, hours] = await Promise.all([readClinicSettings(), readOpeningHours()])

  if (!result.ok) {
    return { ...DEFAULT_CLINIC, hours }
  }

  const { name, nameRest, about, place, address, whatsapp, email, instagram } = result.data
  const user = instagram && new URL(instagram).pathname.split('/')[1]

  return {
    ...DEFAULT_CLINIC,
    hours,
    name,
    nameRest,
    about,
    place,
    address,
    whatsapp,
    email,
    instagram,
    instagramHandle: user ? `@${user}` : null,
  }
}

// Las categorías del catálogo: la cabecera las usa para el menú.
function categoriesFor(names: Array<string>): Storefront['categories'] {
  return {
    // Pendiente: los productos todavía no tienen tabla.
    products: [],
    services: [...new Set(names)]
      .sort((a, b) => a.localeCompare(b, 'es'))
      .map((name) => ({ name, slug: serviceCategorySlug(name) })),
  }
}

export async function readCategories(): Promise<Storefront['categories']> {
  const result = await listServiceCategories({})

  return categoriesFor(result.ok ? result.data : [])
}

// Pendiente: las promociones todavía no tienen tabla.
export function readPromotions(): Storefront['promotions'] {
  return []
}

export async function readLanding(): Promise<LandingData> {
  const [reviews, news, faqs, home] = await Promise.all([
    listReviews(),
    listPublicPosts('news'),
    listPublicPosts('faq'),
    readHome(),
  ])

  return {
    promotions: readPromotions(),
    slogan: home.sloganDoc,
    mission: richTextIsEmpty(home.missionDoc) ? null : home.missionDoc,
    vision: richTextIsEmpty(home.visionDoc) ? null : home.visionDoc,
    owner: OWNER,
    heroSlides: home.heroPhotos.map(({ imageKey, label }) => ({
      label,
      image: heroPhotoUrl(imageKey),
    })),
    reviews: reviews.map(reviewToPublic),
    news: news.map(postToNews),
    faqs: faqs.map(({ id, title, body }) => ({ id, title, body })),
  }
}

export async function readCatalog(): Promise<CatalogData> {
  const result = await listServices()
  const services = result.ok ? result.data : []

  return {
    categories: categoriesFor(services.flatMap(({ category }) => category ?? [])),
    catalog: services.map(serviceToItem),
    servicesUnavailable: !result.ok,
  }
}
