import { storefrontSchema } from '@septima/shared'
import type {
  CatalogItem,
  Clinic,
  PublicReview,
  Review,
  Service,
  Storefront,
} from '@septima/shared'
import demo from '#/content/demo/storefront.json'
import { listReviews, listServices } from './api.server.ts'

// Se valida al arrancar con el mismo esquema que usará la API.
const DEMO: Storefront = storefrontSchema.parse(demo)

function serviceToItem(service: Service): CatalogItem {
  return {
    id: service.id,
    kind: 'service',
    name: service.name,
    // La API todavía no tiene categorías: el servicio queda sin filtrar.
    category: null,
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

export type LandingData = Omit<Storefront, 'catalog' | 'clinic'>
export type CatalogData = Pick<Storefront, 'catalog' | 'categories'>

// La API todavía no guarda estos datos: salen de la demo.
export async function readClinic(): Promise<Clinic> {
  return DEMO.clinic
}

// Las categorías del catálogo: la cabecera las usa para el menú.
export function readCategories(): Storefront['categories'] {
  return DEMO.categories
}

// Las promociones de la portada: la cabecera las lista en su panel.
export function readPromotions(): Storefront['promotions'] {
  return DEMO.promotions
}

// Lo publicado en la API manda; lo que falte sale de la demo.
export async function readLanding(): Promise<LandingData> {
  const reviews = await listReviews()
  const { catalog: _catalog, clinic: _clinic, ...landing } = DEMO

  return { ...landing, reviews: reviews.length > 0 ? reviews.map(reviewToPublic) : DEMO.reviews }
}

export async function readCatalog(): Promise<CatalogData> {
  const services = await listServices()
  const products = DEMO.catalog.filter((item) => item.kind === 'product')

  return {
    categories: DEMO.categories,
    catalog: services.length > 0 ? [...services.map(serviceToItem), ...products] : DEMO.catalog,
  }
}
