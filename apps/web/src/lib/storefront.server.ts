import {
  dayInCostaRica,
  richTextFromPlainText,
  richTextIsEmpty,
  serviceCategorySlug,
  storefrontSchema,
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
import demo from '#/content/demo/storefront.json'
import { heroPhotoUrl, postImageUrl } from './format.ts'
import {
  listPublicPosts,
  listReviews,
  listServices,
  readClinicSettings,
  readHomeContent,
} from './api.server.ts'

// Se valida al arrancar con el mismo esquema que usará la API.
const DEMO: Storefront = storefrontSchema.parse(demo)

/** Lo que se ve hasta que la propietaria guarda la portada por primera vez. */
export const DEFAULT_HOME_CONTENT: HomeContent = {
  sloganDoc: richTextFromPlainText(DEMO.clinic.slogan),
  missionDoc: richTextFromPlainText(''),
  visionDoc: richTextFromPlainText(''),
  heroPhotos: [],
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
    price: Math.round(service.priceCents / 100),
    durationMinutes: service.durationMinutes || DEMO.clinic.treatmentMinutes,
    maxQuantity: 1,
    image: null,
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
export type LandingData = Omit<Storefront, 'catalog' | 'clinic'> & {
  slogan: RichTextValue
  mission: RichTextValue | null
  vision: RichTextValue | null
  news: Array<NewsItem>
  faqs: Array<FaqItem>
}
export type CatalogData = Pick<Storefront, 'catalog' | 'categories'> & {
  servicesUnavailable: boolean
}

// Lo que se configura en la consola manda; el resto, como el horario, sale de la demo.
export async function readClinic(): Promise<Clinic> {
  const result = await readClinicSettings()

  if (!result.ok) {
    return DEMO.clinic
  }

  const { name, nameRest, about, place, address, whatsapp, instagram } = result.data
  const user = instagram && new URL(instagram).pathname.split('/')[1]

  return {
    ...DEMO.clinic,
    name,
    nameRest,
    about,
    place,
    address,
    whatsapp,
    instagram,
    instagramHandle: user ? `@${user}` : null,
  }
}

// Las categorías del catálogo: la cabecera las usa para el menú.
function categoriesFor(services: Array<Service>): Storefront['categories'] {
  const names = [...new Set(services.flatMap((item) => (item.category ? [item.category] : [])))]
  return {
    products: DEMO.categories.products,
    services: names
      .sort((a, b) => a.localeCompare(b, 'es'))
      .map((name) => ({ name, slug: serviceCategorySlug(name) })),
  }
}

export async function readCategories(): Promise<Storefront['categories']> {
  const services = await listServices()
  return categoriesFor(services.ok ? services.data : [])
}

// Las promociones de la portada: la cabecera las lista en su panel.
export function readPromotions(): Storefront['promotions'] {
  return DEMO.promotions
}

// Lo publicado en la API manda; lo que falte sale de la demo.
export async function readLanding(): Promise<LandingData> {
  const [reviews, news, faqs, home] = await Promise.all([
    listReviews(),
    listPublicPosts('news'),
    listPublicPosts('faq'),
    readHome(),
  ])
  const { catalog: _catalog, clinic: _clinic, ...landing } = DEMO

  return {
    ...landing,
    slogan: home.sloganDoc,
    mission: richTextIsEmpty(home.missionDoc) ? null : home.missionDoc,
    vision: richTextIsEmpty(home.visionDoc) ? null : home.visionDoc,
    heroSlides:
      home.heroPhotos.length > 0
        ? home.heroPhotos.map(({ imageKey, label }) => ({ label, image: heroPhotoUrl(imageKey) }))
        : DEMO.heroSlides,
    reviews: reviews.length > 0 ? reviews.map(reviewToPublic) : DEMO.reviews,
    news: news.map(postToNews),
    faqs: faqs.map(({ id, title, body }) => ({ id, title, body })),
  }
}

export async function readCatalog(): Promise<CatalogData> {
  const services = await listServices()
  const products = DEMO.catalog.filter((item) => item.kind === 'product')

  return {
    categories: categoriesFor(services.ok ? services.data : []),
    catalog: [...(services.ok ? services.data.map(serviceToItem) : []), ...products],
    servicesUnavailable: !services.ok,
  }
}
