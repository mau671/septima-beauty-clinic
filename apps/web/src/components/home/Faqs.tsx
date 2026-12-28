import { Reveal } from '#/components/Reveal.tsx'
import {
  Accordion,
  AccordionItem,
  AccordionPanel,
  AccordionTrigger,
} from '#/components/ui/accordion.tsx'
import type { FaqItem } from '#/lib/storefront.server.ts'
import { SectionHeading } from './SectionHeading'

export function Faqs({ faqs }: { faqs: Array<FaqItem> }) {
  if (faqs.length === 0) {
    return null
  }

  return (
    <section
      id="preguntas"
      aria-labelledby="preguntas-title"
      className="scroll-mt-20 py-16 md:py-28"
    >
      <Reveal>
        <SectionHeading id="preguntas-title" title="Preguntas frecuentes" />
        <div className="mx-auto mt-8 w-full max-w-6xl px-6">
          <FaqList faqs={faqs} />
        </div>
      </Reveal>
    </section>
  )
}

/** La misma lista en el sitio y en la vista previa del panel, que la muestra abierta. */
export function FaqList({ faqs, openId }: { faqs: Array<FaqItem>; openId?: string }) {
  return (
    <Accordion
      className="rounded-[2rem] bg-background/90 px-6 py-2 dark:bg-card"
      defaultValue={openId ? [openId] : []}
    >
      {faqs.map((faq) => (
        <AccordionItem key={faq.id} value={faq.id}>
          <AccordionTrigger className="text-base">{faq.title}</AccordionTrigger>
          <AccordionPanel className="whitespace-pre-line break-words leading-relaxed">
            {faq.body}
          </AccordionPanel>
        </AccordionItem>
      ))}
    </Accordion>
  )
}
