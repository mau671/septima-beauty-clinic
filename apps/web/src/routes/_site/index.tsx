import { createFileRoute } from '@tanstack/react-router'
import { Contact } from '#/components/home/Contact.tsx'
import { Hero } from '#/components/home/Hero.tsx'
import { Owner } from '#/components/home/Owner.tsx'
import { Promotions } from '#/components/home/Promotions.tsx'
import { Reviews } from '#/components/home/Reviews.tsx'
import { SoftBackdrop } from '#/components/home/SoftBackdrop.tsx'
import { Visit } from '#/components/home/Visit.tsx'
import { loadLanding } from '#/lib/session'

export const Route = createFileRoute('/_site/')({
  loader: () => loadLanding(),
  // Datos públicos que cambian poco: volver a la página no los pide otra vez.
  staleTime: 5 * 60_000,
  component: LandingPage,
})

function LandingPage() {
  const storefront = Route.useLoaderData()

  return (
    <div className="relative isolate">
      <SoftBackdrop />
      <Hero categories={storefront.categories.services} slides={storefront.heroSlides} />
      <Promotions promotions={storefront.promotions} />
      <Reviews reviews={storefront.reviews} />
      <Owner owner={storefront.owner} />
      <Visit />
      <Contact />
    </div>
  )
}
